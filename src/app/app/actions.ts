'use server';

import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { encrypt } from '@/lib/crypto';
import type {
  Provider,
  TemplateCategory,
  PromptTemplate,
  RoutingPreferences,
  ChatMessagePayload,
} from '@/types/promptpilot';
import { calculateCost } from '@/lib/ai/models';

async function requireUser() {
  const user = await getSession();
  if (!user) throw new Error('Unauthorized');
  return user;
}

function resolveBaseUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

export async function saveApiKey(provider: Provider, key: string) {
  const user = await requireUser();
  const baseUrl = resolveBaseUrl();
  const res = await fetch(`${baseUrl}/api/keys/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, key }),
  });
  const validation = (await res.json()) as { valid: boolean; error?: string };
  if (!validation.valid) {
    return { success: false, error: validation.error ?? 'Invalid key' };
  }

  const sql = db();
  const encrypted = encrypt(key);
  const hint = key.slice(-4);
  await sql`
    INSERT INTO api_keys (user_id, provider, encrypted_key, key_hint, is_valid, last_validated_at)
    VALUES (${user.id}, ${provider}, ${encrypted}, ${hint}, true, NOW())
    ON CONFLICT (user_id, provider)
    DO UPDATE SET encrypted_key = EXCLUDED.encrypted_key, key_hint = EXCLUDED.key_hint, is_valid = true, last_validated_at = NOW()
  `;
  return { success: true };
}

export async function deleteApiKey(provider: Provider) {
  const user = await requireUser();
  const sql = db();
  await sql`DELETE FROM api_keys WHERE user_id = ${user.id} AND provider = ${provider}`;
  return { success: true };
}

export async function getApiKeys() {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    SELECT provider, key_hint, is_valid, last_validated_at
    FROM api_keys
    WHERE user_id = ${user.id}
    ORDER BY provider
  `;
  return rows as { provider: Provider; key_hint: string | null; is_valid: boolean; last_validated_at: string | null }[];
}

export async function createConversation(title?: string, persona_id?: string | null) {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    INSERT INTO conversations (user_id, title, persona_id)
    VALUES (${user.id}, ${title ?? 'New Chat'}, ${persona_id ?? null})
    RETURNING id
  `;
  return { id: rows[0]?.id as string };
}

export async function getConversation(id: string) {
  const user = await requireUser();
  const sql = db();
  const conversations = await sql`
    SELECT * FROM conversations WHERE id = ${id} AND user_id = ${user.id}
  `;
  if (conversations.length === 0) return null;
  const messages = await sql`
    SELECT * FROM messages WHERE conversation_id = ${id} ORDER BY created_at ASC
  `;
  return { conversation: conversations[0], messages };
}

export async function deleteConversation(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`DELETE FROM conversations WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function renameConversation(id: string, title: string) {
  const user = await requireUser();
  const sql = db();
  await sql`UPDATE conversations SET title = ${title} WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function toggleStar(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE conversations
    SET is_starred = NOT is_starred
    WHERE id = ${id} AND user_id = ${user.id}
  `;
  return { success: true };
}

export async function moveToFolder(conversationId: string, folderId: string | null) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE conversations
    SET folder_id = ${folderId}
    WHERE id = ${conversationId} AND user_id = ${user.id}
  `;
  return { success: true };
}

export async function searchConversations(query: string) {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    SELECT DISTINCT c.*
    FROM conversations c
    LEFT JOIN messages m ON c.id = m.conversation_id
    WHERE c.user_id = ${user.id}
      AND (
        c.search_vector @@ plainto_tsquery('english', ${query})
        OR m.content ILIKE ${'%' + query + '%'}
      )
    ORDER BY c.updated_at DESC
    LIMIT 50
  `;
  return rows;
}

export async function archiveConversation(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`UPDATE conversations SET is_archived = true WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function saveMessage(
  conversationId: string,
  message: {
    role: ChatMessagePayload['role'];
    content: string;
    model?: string;
    provider?: Provider;
    tokens_input?: number;
    tokens_output?: number;
    cost?: number;
    routing_reason?: string;
  }
) {
  const user = await requireUser();
  const sql = db();
  const conversations = await sql`SELECT id, user_id FROM conversations WHERE id = ${conversationId}`;
  if (!conversations.length || conversations[0].user_id !== user.id) throw new Error('Unauthorized');

  const tokensInput = message.tokens_input ?? 0;
  const tokensOutput = message.tokens_output ?? 0;
  const cost = message.cost ?? (message.model ? calculateCost(message.model, tokensInput, tokensOutput) : 0);

  const rows = await sql`
    INSERT INTO messages (conversation_id, role, content, model, provider, tokens_input, tokens_output, cost, routing_reason)
    VALUES (${conversationId}, ${message.role}, ${message.content}, ${message.model ?? null}, ${message.provider ?? null}, ${tokensInput}, ${tokensOutput}, ${cost}, ${message.routing_reason ?? null})
    RETURNING id
  `;

  await sql`
    UPDATE conversations
    SET message_count = message_count + 1,
        total_tokens = total_tokens + ${tokensInput + tokensOutput},
        total_cost = total_cost + ${cost},
        updated_at = NOW()
    WHERE id = ${conversationId} AND user_id = ${user.id}
  `;

  if (message.provider && message.model) {
    await sql`
      INSERT INTO cost_entries (user_id, provider, model, tokens_input, tokens_output, cost, request_count, date)
      VALUES (${user.id}, ${message.provider}, ${message.model}, ${tokensInput}, ${tokensOutput}, ${cost}, 1, CURRENT_DATE)
      ON CONFLICT (user_id, provider, model, date)
      DO UPDATE SET
        tokens_input = cost_entries.tokens_input + EXCLUDED.tokens_input,
        tokens_output = cost_entries.tokens_output + EXCLUDED.tokens_output,
        cost = cost_entries.cost + EXCLUDED.cost,
        request_count = cost_entries.request_count + 1
    `;
  }

  return { id: rows[0]?.id as string };
}

export async function rateMessage(messageId: string, rating: number) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE messages
    SET rating = ${rating}
    WHERE id = ${messageId}
    AND conversation_id IN (SELECT id FROM conversations WHERE user_id = ${user.id})
  `;
  return { success: true };
}

export async function createFolder(name: string, color?: string) {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    INSERT INTO folders (user_id, name, color)
    VALUES (${user.id}, ${name}, ${color ?? '#7C3AED'})
    RETURNING id
  `;
  return { id: rows[0]?.id as string };
}

export async function renameFolder(id: string, name: string) {
  const user = await requireUser();
  const sql = db();
  await sql`UPDATE folders SET name = ${name} WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function deleteFolder(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`DELETE FROM folders WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function getTemplates(category?: TemplateCategory) {
  const user = await requireUser();
  const sql = db();
  if (category) {
    return sql`
      SELECT * FROM prompt_templates
      WHERE (user_id = ${user.id} OR user_id IS NULL)
      AND category = ${category}
      ORDER BY user_id NULLS LAST, updated_at DESC
    ` as Promise<PromptTemplate[]>;
  }
  return sql`
    SELECT * FROM prompt_templates
    WHERE (user_id = ${user.id} OR user_id IS NULL)
    ORDER BY user_id NULLS LAST, updated_at DESC
  ` as Promise<PromptTemplate[]>;
}

export async function createTemplate(data: Omit<PromptTemplate, 'id' | 'user_id' | 'is_public' | 'use_count' | 'created_at' | 'updated_at'>) {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    INSERT INTO prompt_templates (user_id, title, description, content, category, variables, is_public)
    VALUES (${user.id}, ${data.title}, ${data.description ?? null}, ${data.content}, ${data.category}, ${JSON.stringify(data.variables ?? [])}, false)
    RETURNING id
  `;
  return { id: rows[0]?.id as string };
}

export async function updateTemplate(id: string, data: Partial<PromptTemplate>) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE prompt_templates
    SET title = COALESCE(${data.title ?? null}, title),
        description = COALESCE(${data.description ?? null}, description),
        content = COALESCE(${data.content ?? null}, content),
        category = COALESCE(${data.category ?? null}, category),
        variables = COALESCE(${data.variables ? JSON.stringify(data.variables) : null}, variables)
    WHERE id = ${id} AND user_id = ${user.id}
  `;
  return { success: true };
}

export async function deleteTemplate(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`DELETE FROM prompt_templates WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function incrementTemplateUsage(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`UPDATE prompt_templates SET use_count = use_count + 1 WHERE id = ${id} AND (user_id = ${user.id} OR user_id IS NULL)`;
  return { success: true };
}

export async function getPersonas() {
  const user = await requireUser();
  const sql = db();
  return sql`SELECT * FROM personas WHERE user_id = ${user.id} ORDER BY updated_at DESC`;
}

export async function createPersona(data: {
  name: string;
  description?: string | null;
  avatar_emoji: string;
  system_prompt: string;
  preferred_model?: string | null;
  preferred_provider?: Provider | null;
  temperature: number;
}) {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    INSERT INTO personas (user_id, name, description, avatar_emoji, system_prompt, preferred_model, preferred_provider, temperature)
    VALUES (${user.id}, ${data.name}, ${data.description ?? null}, ${data.avatar_emoji}, ${data.system_prompt}, ${data.preferred_model ?? null}, ${data.preferred_provider ?? null}, ${data.temperature})
    RETURNING id
  `;
  return { id: rows[0]?.id as string };
}

export async function updatePersona(
  id: string,
  data: Partial<{
    name: string;
    description: string | null;
    avatar_emoji: string;
    system_prompt: string;
    preferred_model: string | null;
    preferred_provider: Provider | null;
    temperature: number;
  }>
) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE personas
    SET name = COALESCE(${data.name ?? null}, name),
        description = COALESCE(${data.description ?? null}, description),
        avatar_emoji = COALESCE(${data.avatar_emoji ?? null}, avatar_emoji),
        system_prompt = COALESCE(${data.system_prompt ?? null}, system_prompt),
        preferred_model = COALESCE(${data.preferred_model ?? null}, preferred_model),
        preferred_provider = COALESCE(${data.preferred_provider ?? null}, preferred_provider),
        temperature = COALESCE(${data.temperature ?? null}, temperature)
    WHERE id = ${id} AND user_id = ${user.id}
  `;
  return { success: true };
}

export async function deletePersona(id: string) {
  const user = await requireUser();
  const sql = db();
  await sql`DELETE FROM personas WHERE id = ${id} AND user_id = ${user.id}`;
  return { success: true };
}

export async function createComparison(prompt: string, models: { model: string; provider: Provider }[]) {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`
    INSERT INTO comparisons (user_id, prompt)
    VALUES (${user.id}, ${prompt})
    RETURNING id
  `;
  return { id: rows[0]?.id as string, models };
}

export async function saveComparisonResponse(data: {
  comparison_id: string;
  model: string;
  provider: Provider;
  content: string;
  tokens_input?: number;
  tokens_output?: number;
  cost?: number;
  latency_ms?: number;
}) {
  const user = await requireUser();
  const sql = db();
  const comps = await sql`SELECT id FROM comparisons WHERE id = ${data.comparison_id} AND user_id = ${user.id}`;
  if (!comps.length) throw new Error('Unauthorized');
  const tokensInput = data.tokens_input ?? 0;
  const tokensOutput = data.tokens_output ?? 0;
  const cost = data.cost ?? calculateCost(data.model, tokensInput, tokensOutput);
  const rows = await sql`
    INSERT INTO comparison_responses (comparison_id, model, provider, content, tokens_input, tokens_output, cost, latency_ms)
    VALUES (${data.comparison_id}, ${data.model}, ${data.provider}, ${data.content}, ${tokensInput}, ${tokensOutput}, ${cost}, ${data.latency_ms ?? null})
    RETURNING id
  `;
  return { id: rows[0]?.id as string };
}

export async function rateComparisonResponse(id: string, rating: number) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE comparison_responses
    SET rating = ${rating}
    WHERE id = ${id}
    AND comparison_id IN (SELECT id FROM comparisons WHERE user_id = ${user.id})
  `;
  return { success: true };
}

export async function selectBestResponse(comparisonId: string, responseId: string) {
  const user = await requireUser();
  const sql = db();
  await sql`
    UPDATE comparisons
    SET selected_response_id = ${responseId}
    WHERE id = ${comparisonId} AND user_id = ${user.id}
  `;
  return { success: true };
}

export async function getComparisons() {
  const user = await requireUser();
  const sql = db();
  const comparisons = await sql`
    SELECT * FROM comparisons WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 10
  `;
  const ids = comparisons.map((c) => c.id) as string[];
  if (!ids.length) return [];
  const responses = await sql`
    SELECT * FROM comparison_responses WHERE comparison_id = ANY(${ids}) ORDER BY created_at ASC
  `;
  const grouped = new Map<string, any[]>();
  responses.forEach((r) => {
    const list = grouped.get(r.comparison_id as string) ?? [];
    list.push(r);
    grouped.set(r.comparison_id as string, list);
  });
  return comparisons.map((c) => ({ ...c, responses: grouped.get(c.id as string) ?? [] }));
}

export async function getRoutingPreferences(): Promise<RoutingPreferences> {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`SELECT * FROM routing_preferences WHERE user_id = ${user.id}`;
  if (!rows.length) {
    return {
      id: '',
      user_id: user.id,
      cost_preference: 'balanced',
      auto_route: true,
      preferred_models: {},
      blocked_models: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
  return rows[0] as RoutingPreferences;
}

export async function updateRoutingPreferences(data: Partial<RoutingPreferences>) {
  const user = await requireUser();
  const sql = db();
  await sql`
    INSERT INTO routing_preferences (user_id, cost_preference, auto_route, preferred_models, blocked_models)
    VALUES (
      ${user.id},
      ${data.cost_preference ?? 'balanced'},
      ${data.auto_route ?? true},
      ${JSON.stringify(data.preferred_models ?? {})},
      ${data.blocked_models ?? []}
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
      cost_preference = EXCLUDED.cost_preference,
      auto_route = EXCLUDED.auto_route,
      preferred_models = EXCLUDED.preferred_models,
      blocked_models = EXCLUDED.blocked_models
  `;
  return { success: true };
}

export async function getCostSummary(period: 'day' | 'week' | 'month') {
  const user = await requireUser();
  const sql = db();
  const interval = period === 'day' ? '1 day' : period === 'week' ? '7 days' : '30 days';

  const total = await sql`
    SELECT
      COALESCE(SUM(cost), 0) AS total_cost,
      COALESCE(SUM(tokens_input + tokens_output), 0) AS total_tokens,
      COALESCE(SUM(request_count), 0) AS total_requests
    FROM cost_entries
    WHERE user_id = ${user.id}
      AND date >= CURRENT_DATE - INTERVAL ${interval}
  `;

  const byProvider = await sql`
    SELECT provider, SUM(cost) AS cost, SUM(request_count) AS request_count
    FROM cost_entries
    WHERE user_id = ${user.id}
      AND date >= CURRENT_DATE - INTERVAL ${interval}
    GROUP BY provider
    ORDER BY cost DESC
  `;

  const byModel = await sql`
    SELECT model, SUM(cost) AS cost, SUM(request_count) AS request_count
    FROM cost_entries
    WHERE user_id = ${user.id}
      AND date >= CURRENT_DATE - INTERVAL ${interval}
    GROUP BY model
    ORDER BY cost DESC
  `;

  const daily = await sql`
    SELECT date, SUM(cost) AS cost, SUM(request_count) AS request_count
    FROM cost_entries
    WHERE user_id = ${user.id}
      AND date >= CURRENT_DATE - INTERVAL ${interval}
    GROUP BY date
    ORDER BY date ASC
  `;

  return {
    total_cost: Number(total[0]?.total_cost ?? 0),
    total_tokens: Number(total[0]?.total_tokens ?? 0),
    total_requests: Number(total[0]?.total_requests ?? 0),
    by_provider: byProvider,
    by_model: byModel,
    daily_breakdown: daily,
  };
}

export async function getBudgetSettings() {
  const user = await requireUser();
  const sql = db();
  const rows = await sql`SELECT * FROM budget_settings WHERE user_id = ${user.id}`;
  return rows[0] ?? null;
}

export async function updateBudgetSettings(data: { daily_limit?: number | null; weekly_limit?: number | null; monthly_limit?: number | null; alert_enabled?: boolean }) {
  const user = await requireUser();
  const sql = db();
  await sql`
    INSERT INTO budget_settings (user_id, daily_limit, weekly_limit, monthly_limit, alert_enabled)
    VALUES (${user.id}, ${data.daily_limit ?? null}, ${data.weekly_limit ?? null}, ${data.monthly_limit ?? null}, ${data.alert_enabled ?? true})
    ON CONFLICT (user_id)
    DO UPDATE SET
      daily_limit = EXCLUDED.daily_limit,
      weekly_limit = EXCLUDED.weekly_limit,
      monthly_limit = EXCLUDED.monthly_limit,
      alert_enabled = EXCLUDED.alert_enabled
  `;
  return { success: true };
}

export async function checkBudget() {
  const user = await requireUser();
  const sql = db();
  const settings = await getBudgetSettings();

  const daily = await sql`
    SELECT COALESCE(SUM(cost), 0) AS cost
    FROM cost_entries
    WHERE user_id = ${user.id} AND date = CURRENT_DATE
  `;
  const weekly = await sql`
    SELECT COALESCE(SUM(cost), 0) AS cost
    FROM cost_entries
    WHERE user_id = ${user.id} AND date >= CURRENT_DATE - INTERVAL '7 days'
  `;
  const monthly = await sql`
    SELECT COALESCE(SUM(cost), 0) AS cost
    FROM cost_entries
    WHERE user_id = ${user.id} AND date >= CURRENT_DATE - INTERVAL '30 days'
  `;

  const dailySpent = Number(daily[0]?.cost ?? 0);
  const weeklySpent = Number(weekly[0]?.cost ?? 0);
  const monthlySpent = Number(monthly[0]?.cost ?? 0);

  const alerts: string[] = [];
  if (settings?.daily_limit && dailySpent > settings.daily_limit) alerts.push('Daily budget exceeded');
  if (settings?.weekly_limit && weeklySpent > settings.weekly_limit) alerts.push('Weekly budget exceeded');
  if (settings?.monthly_limit && monthlySpent > settings.monthly_limit) alerts.push('Monthly budget exceeded');

  const within_budget = alerts.length === 0;

  return {
    within_budget,
    daily_spent: dailySpent,
    weekly_spent: weeklySpent,
    monthly_spent: monthlySpent,
    alerts,
  };
}
