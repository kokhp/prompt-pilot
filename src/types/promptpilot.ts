export type Provider = 'openai' | 'anthropic' | 'google' | 'mistral' | 'meta' | 'groq';

export interface ApiKey {
  id: string;
  user_id: string;
  provider: Provider;
  encrypted_key: string;
  key_hint: string | null;
  is_valid: boolean;
  last_validated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  user_id: string;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface Persona {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  avatar_emoji: string;
  system_prompt: string;
  preferred_model: string | null;
  preferred_provider: Provider | null;
  temperature: number;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model: string | null;
  provider: Provider | null;
  folder_id: string | null;
  persona_id: string | null;
  tags: string[];
  is_starred: boolean;
  is_archived: boolean;
  message_count: number;
  total_tokens: number;
  total_cost: number;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model: string | null;
  provider: Provider | null;
  tokens_input: number;
  tokens_output: number;
  cost: number;
  routing_reason: string | null;
  rating: number | null;
  created_at: string;
}

export type TemplateCategory =
  | 'writing'
  | 'coding'
  | 'analysis'
  | 'research'
  | 'creative'
  | 'business'
  | 'education'
  | 'general';

export interface TemplateVariable {
  name: string;
  description?: string;
  default_value?: string;
}

export interface PromptTemplate {
  id: string;
  user_id: string | null;
  title: string;
  description: string | null;
  content: string;
  category: TemplateCategory;
  variables: TemplateVariable[];
  is_public: boolean;
  use_count: number;
  created_at: string;
  updated_at: string;
}

export interface Comparison {
  id: string;
  user_id: string;
  prompt: string;
  selected_response_id: string | null;
  created_at: string;
}

export interface ComparisonResponse {
  id: string;
  comparison_id: string;
  model: string;
  provider: Provider;
  content: string | null;
  tokens_input: number;
  tokens_output: number;
  cost: number;
  rating: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface RoutingPreferences {
  id: string;
  user_id: string;
  cost_preference: 'low' | 'balanced' | 'quality';
  auto_route: boolean;
  preferred_models: Record<string, string>;
  blocked_models: string[];
  created_at: string;
  updated_at: string;
}

export interface CostEntry {
  id: string;
  user_id: string;
  provider: Provider;
  model: string;
  tokens_input: number;
  tokens_output: number;
  cost: number;
  request_count: number;
  date: string;
  created_at: string;
}

export interface BudgetSettings {
  id: string;
  user_id: string;
  daily_limit: number | null;
  weekly_limit: number | null;
  monthly_limit: number | null;
  alert_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessagePayload {
  role: 'user' | 'assistant' | 'system';
  content: string;
  model?: string;
  provider?: Provider;
}

export interface ChatRequest {
  messages: ChatMessagePayload[];
  model?: string;
  provider?: Provider;
  conversation_id?: string;
  persona_id?: string;
  temperature?: number;
}

export interface StreamChunk {
  type: 'text' | 'done' | 'error';
  content?: string;
  model?: string;
  usage?: { input: number; output: number; cost?: number };
  error?: string;
}

export type QueryCategory =
  | 'code'
  | 'creative'
  | 'analysis'
  | 'math'
  | 'research'
  | 'conversation'
  | 'general';
