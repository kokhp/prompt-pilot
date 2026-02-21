import type { Provider } from '@/types/promptpilot';

export interface ModelInfo {
  id: string;
  name: string;
  provider: Provider;
  contextWindow: number;
  inputPrice: number; // per 1M tokens
  outputPrice: number; // per 1M tokens
  strengths: string[];
  categories: string[];
}

export const MODEL_CATALOG: ModelInfo[] = [
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    contextWindow: 128000,
    inputPrice: 5,
    outputPrice: 15,
    strengths: ['general', 'analysis', 'vision'],
    categories: ['analysis', 'research', 'conversation', 'general'],
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'openai',
    contextWindow: 128000,
    inputPrice: 0.15,
    outputPrice: 0.6,
    strengths: ['fast', 'cost'],
    categories: ['general', 'conversation'],
  },
  {
    id: 'o1',
    name: 'o1',
    provider: 'openai',
    contextWindow: 200000,
    inputPrice: 15,
    outputPrice: 60,
    strengths: ['reasoning', 'math'],
    categories: ['analysis', 'math', 'research'],
  },
  {
    id: 'o3-mini',
    name: 'o3-mini',
    provider: 'openai',
    contextWindow: 128000,
    inputPrice: 1.5,
    outputPrice: 6,
    strengths: ['reasoning', 'cost'],
    categories: ['analysis', 'math', 'coding'],
  },
  {
    id: 'claude-sonnet-4-6',
    name: 'Claude Sonnet 4.6',
    provider: 'anthropic',
    contextWindow: 200000,
    inputPrice: 3,
    outputPrice: 15,
    strengths: ['writing', 'analysis'],
    categories: ['creative', 'analysis', 'research'],
  },
  {
    id: 'claude-haiku-4-5',
    name: 'Claude Haiku 4.5',
    provider: 'anthropic',
    contextWindow: 200000,
    inputPrice: 0.25,
    outputPrice: 1.25,
    strengths: ['fast', 'cost'],
    categories: ['general', 'conversation'],
  },
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    provider: 'google',
    contextWindow: 1000000,
    inputPrice: 0.35,
    outputPrice: 0.53,
    strengths: ['speed', 'multimodal'],
    categories: ['general', 'creative'],
  },
  {
    id: 'gemini-2.0-pro',
    name: 'Gemini 2.0 Pro',
    provider: 'google',
    contextWindow: 2000000,
    inputPrice: 2.5,
    outputPrice: 5,
    strengths: ['analysis', 'long-context'],
    categories: ['analysis', 'research'],
  },
  {
    id: 'mistral-large',
    name: 'Mistral Large',
    provider: 'mistral',
    contextWindow: 128000,
    inputPrice: 2,
    outputPrice: 6,
    strengths: ['reasoning', 'coding'],
    categories: ['coding', 'analysis'],
  },
  {
    id: 'mistral-small',
    name: 'Mistral Small',
    provider: 'mistral',
    contextWindow: 32000,
    inputPrice: 0.2,
    outputPrice: 0.6,
    strengths: ['cost', 'speed'],
    categories: ['general', 'conversation'],
  },
  {
    id: 'llama-3.3-70b',
    name: 'Llama 3.3 70B',
    provider: 'meta',
    contextWindow: 128000,
    inputPrice: 0.9,
    outputPrice: 1.8,
    strengths: ['open', 'general'],
    categories: ['general', 'creative'],
  },
  {
    id: 'groq-llama-3.3-70b',
    name: 'Groq Llama 3.3 70B',
    provider: 'groq',
    contextWindow: 128000,
    inputPrice: 0.8,
    outputPrice: 1.6,
    strengths: ['speed', 'general'],
    categories: ['general', 'conversation'],
  },
];

export const PROVIDER_INFO: Record<Provider, { name: string; baseUrl: string; docsUrl: string }> = {
  openai: {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    docsUrl: 'https://platform.openai.com/docs/overview',
  },
  anthropic: {
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    docsUrl: 'https://docs.anthropic.com/',
  },
  google: {
    name: 'Google',
    baseUrl: 'https://generativelanguage.googleapis.com',
    docsUrl: 'https://ai.google.dev/docs',
  },
  mistral: {
    name: 'Mistral',
    baseUrl: 'https://api.mistral.ai/v1',
    docsUrl: 'https://docs.mistral.ai/',
  },
  meta: {
    name: 'Meta',
    baseUrl: 'https://api.meta.ai/v1',
    docsUrl: 'https://llama.meta.com/',
  },
  groq: {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    docsUrl: 'https://console.groq.com/docs',
  },
};

export function getModelsByProvider(provider: Provider): ModelInfo[] {
  return MODEL_CATALOG.filter((model) => model.provider === provider);
}

export function getModelById(id: string): ModelInfo | undefined {
  return MODEL_CATALOG.find((model) => model.id === id);
}

export function calculateCost(modelId: string, inputTokens: number, outputTokens: number): number {
  const model = getModelById(modelId);
  if (!model) return 0;
  const inputCost = (inputTokens / 1_000_000) * model.inputPrice;
  const outputCost = (outputTokens / 1_000_000) * model.outputPrice;
  return Number((inputCost + outputCost).toFixed(6));
}
