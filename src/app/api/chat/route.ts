import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { decrypt } from '@/lib/crypto';
import { createChatStream } from '@/lib/ai/stream';
import { calculateCost } from '@/lib/ai/models';
import type { ChatRequest, Provider, StreamChunk } from '@/types/promptpilot';

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await request.json()) as ChatRequest;
  const { messages, model, provider, conversation_id, persona_id, temperature } = body;

  if (!model || !provider) {
    return NextResponse.json({ error: 'Model and provider are required' }, { status: 400 });
  }

  const sql = db();
  const keyRows = await sql`
    SELECT encrypted_key FROM api_keys WHERE user_id = ${user.id} AND provider = ${provider}
  `;
  if (!keyRows.length) {
    return NextResponse.json({ error: 'No API key configured for provider' }, { status: 400 });
  }
  const apiKey = decrypt(keyRows[0].encrypted_key as string);

  let conversationId = conversation_id ?? null;
  if (!conversationId) {
    const firstUser = messages.find((m) => m.role === 'user')?.content ?? 'New Chat';
    const title = firstUser.slice(0, 50);
    const rows = await sql`
      INSERT INTO conversations (user_id, title, persona_id, model, provider)
      VALUES (${user.id}, ${title}, ${persona_id ?? null}, ${model}, ${provider})
      RETURNING id
    `;
    conversationId = rows[0]?.id as string;
  }

  const conversationRows = await sql`SELECT id, user_id FROM conversations WHERE id = ${conversationId}`;
  if (!conversationRows.length || conversationRows[0].user_id !== user.id) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  const personaRows = persona_id
    ? await sql`SELECT system_prompt FROM personas WHERE id = ${persona_id} AND user_id = ${user.id}`
    : [];
  const systemPrompt = personaRows[0]?.system_prompt as string | undefined;

  const messagesForProvider = systemPrompt
    ? [{ role: 'system', content: systemPrompt }, ...messages]
    : messages;

  const latestUser = messages.slice().reverse().find((m) => m.role === 'user');
  if (latestUser) {
    await sql`
      INSERT INTO messages (conversation_id, role, content, model, provider)
      VALUES (${conversationId}, 'user', ${latestUser.content}, ${model}, ${provider})
    `;
  }

  const providerStream = await createChatStream(provider, apiKey, {
    model,
    messages: messagesForProvider.map((m) => ({ role: m.role, content: m.content })),
    temperature,
  });

  const decoder = new TextDecoder();
  let buffer = '';
  let assistantContent = '';
  let usage = { input: 0, output: 0 };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = providerStream.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            controller.enqueue(value);
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split('\n\n');
            buffer = events.pop() ?? '';
            for (const event of events) {
              const line = event.trim();
              if (!line.startsWith('data:')) continue;
              const data = line.replace(/^data:\s*/, '');
              try {
                const parsed = JSON.parse(data) as StreamChunk;
                if (parsed.type === 'text' && parsed.content) {
                  assistantContent += parsed.content;
                }
                if (parsed.type === 'done' && parsed.usage) {
                  usage = parsed.usage;
                }
              } catch {
                continue;
              }
            }
          }
        }
      } finally {
        const tokensInput = usage.input ?? 0;
        const tokensOutput = usage.output ?? 0;
        const cost = calculateCost(model, tokensInput, tokensOutput);

        if (assistantContent.trim().length > 0) {
          await sql`
            INSERT INTO messages (conversation_id, role, content, model, provider, tokens_input, tokens_output, cost)
            VALUES (${conversationId}, 'assistant', ${assistantContent}, ${model}, ${provider}, ${tokensInput}, ${tokensOutput}, ${cost})
          `;

          await sql`
            UPDATE conversations
            SET message_count = message_count + 2,
                total_tokens = total_tokens + ${tokensInput + tokensOutput},
                total_cost = total_cost + ${cost},
                model = ${model},
                provider = ${provider},
                updated_at = NOW()
            WHERE id = ${conversationId}
          `;

          await sql`
            INSERT INTO cost_entries (user_id, provider, model, tokens_input, tokens_output, cost, request_count, date)
            VALUES (${user.id}, ${provider as Provider}, ${model}, ${tokensInput}, ${tokensOutput}, ${cost}, 1, CURRENT_DATE)
            ON CONFLICT (user_id, provider, model, date)
            DO UPDATE SET
              tokens_input = cost_entries.tokens_input + EXCLUDED.tokens_input,
              tokens_output = cost_entries.tokens_output + EXCLUDED.tokens_output,
              cost = cost_entries.cost + EXCLUDED.cost,
              request_count = cost_entries.request_count + 1
          `;
        }

        controller.close();
      }
    },
  });

  const headers = new Headers({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  if (conversation_id == null) {
    headers.set('X-Conversation-Id', conversationId ?? '');
  }

  return new NextResponse(stream, { headers });
}
