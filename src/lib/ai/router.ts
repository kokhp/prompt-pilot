import type { Provider, RoutingPreferences, QueryCategory } from '@/types/promptpilot';
import { MODEL_CATALOG, getModelById } from './models';

const CATEGORY_KEYWORDS: Record<QueryCategory, string[]> = {
  code: ['code', 'bug', 'debug', 'typescript', 'javascript', 'python', 'java', 'golang', 'rust', 'sql', 'api', 'stack trace'],
  creative: ['story', 'poem', 'creative', 'write', 'lyrics', 'character', 'plot', 'novel'],
  analysis: ['analyze', 'analysis', 'compare', 'evaluate', 'pros and cons', 'tradeoff', 'strategy'],
  math: ['math', 'equation', 'proof', 'calculate', 'derive', 'algebra', 'calculus'],
  research: ['research', 'summary', 'literature', 'citations', 'evidence', 'sources'],
  conversation: ['chat', 'talk', 'brainstorm', 'ideas', 'explain'],
  general: [],
};

export const CATEGORY_MODEL_RANKINGS: Record<QueryCategory, string[]> = {
  code: ['o3-mini', 'gpt-4o', 'mistral-large', 'claude-sonnet-4-6', 'gpt-4o-mini'],
  creative: ['claude-sonnet-4-6', 'gpt-4o', 'gemini-2.0-pro', 'llama-3.3-70b'],
  analysis: ['o1', 'gpt-4o', 'claude-sonnet-4-6', 'gemini-2.0-pro', 'mistral-large'],
  math: ['o1', 'o3-mini', 'gpt-4o', 'mistral-large'],
  research: ['gpt-4o', 'gemini-2.0-pro', 'claude-sonnet-4-6', 'o1'],
  conversation: ['gpt-4o-mini', 'claude-haiku-4-5', 'gemini-2.0-flash', 'mistral-small'],
  general: ['gpt-4o', 'gpt-4o-mini', 'claude-haiku-4-5', 'gemini-2.0-flash'],
};

export function classifyQuery(prompt: string): QueryCategory {
  const lower = prompt.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [QueryCategory, string[]][]) {
    if (category === 'general') continue;
    if (keywords.some((keyword) => lower.includes(keyword))) {
      return category;
    }
  }
  return 'general';
}

function filterByAvailability(modelIds: string[], availableProviders: Provider[], blockedModels: string[]): string[] {
  return modelIds.filter((id) => {
    const model = getModelById(id) ?? MODEL_CATALOG.find((m) => m.id === id);
    if (!model) return false;
    if (!availableProviders.includes(model.provider)) return false;
    if (blockedModels.includes(id)) return false;
    return true;
  });
}

function pickByCost(modelIds: string[], costPreference: RoutingPreferences['cost_preference']): string | undefined {
  const models = modelIds.map((id) => getModelById(id)).filter(Boolean) as NonNullable<ReturnType<typeof getModelById>>[];
  if (models.length === 0) return undefined;

  if (costPreference === 'quality') {
    return models[0].id;
  }

  if (costPreference === 'low') {
    const sorted = [...models].sort((a, b) => a.inputPrice + a.outputPrice - (b.inputPrice + b.outputPrice));
    return sorted[0].id;
  }

  const middle = models[Math.floor(models.length / 2)] ?? models[0];
  return middle.id;
}

export function routePrompt(
  prompt: string,
  availableProviders: Provider[],
  preferences: RoutingPreferences
): { model: string; provider: Provider; reason: string; category: QueryCategory } {
  const category = classifyQuery(prompt);
  const preferredModel = preferences.preferred_models?.[category];
  const blocked = preferences.blocked_models ?? [];

  const ranked = CATEGORY_MODEL_RANKINGS[category] ?? CATEGORY_MODEL_RANKINGS.general;
  const available = filterByAvailability(ranked, availableProviders, blocked);

  let chosenModelId = preferredModel && available.includes(preferredModel) ? preferredModel : undefined;
  if (!chosenModelId) {
    chosenModelId = pickByCost(available, preferences.cost_preference) ?? available[0];
  }
  if (!chosenModelId) {
    const fallback = MODEL_CATALOG.find((m) => availableProviders.includes(m.provider) && !blocked.includes(m.id));
    if (!fallback) {
      throw new Error('No available models');
    }
    chosenModelId = fallback.id;
  }

  const model = getModelById(chosenModelId);
  if (!model) {
    throw new Error('Selected model not found');
  }

  const reason = preferredModel && preferredModel === model.id
    ? `Using your preferred model for ${category}.`
    : `Auto-routed to ${model.name} for ${category} based on ${preferences.cost_preference} preference.`;

  return { model: model.id, provider: model.provider, reason, category };
}
