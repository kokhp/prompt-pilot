import type { Provider } from '@/types/promptpilot';
import { PROVIDER_INFO } from './models';

export interface ProviderAdapter {
  createStream(
    apiKey: string,
    options: {
      model: string;
      messages: { role: string; content: string }[];
      temperature?: number;
    }
  ): Promise<ReadableStream<Uint8Array>>;
}

function streamToUnifiedSSE(
  input: ReadableStream<Uint8Array>,
  parser: (json: Record<string, any>) => { text?: string; done?: boolean; usage?: { input: number; output: number } }
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  return new ReadableStream({
    async start(controller) {
      const reader = input.getReader();
      let buffer = '';

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const data = line.replace(/^data:\s*/, '');
            if (data === '[DONE]') {
              controller.enqueue(encoder.encode(`data:${JSON.stringify({ type: 'done', usage: { input: 0, output: 0 } })}\n\n`));
              continue;
            }
            let json: Record<string, any> | null = null;
            try {
              const parsed = JSON.parse(data);
              if (parsed && typeof parsed === 'object') {
                json = parsed as Record<string, any>;
              }
            } catch {
              continue;
            }
            if (!json) continue;
            const parsed = parser(json);
            if (parsed.text) {
              controller.enqueue(encoder.encode(`data:${JSON.stringify({ type: 'text', content: parsed.text })}\n\n`));
            }
            if (parsed.done) {
              controller.enqueue(
                encoder.encode(
                  `data:${JSON.stringify({ type: 'done', usage: parsed.usage ?? { input: 0, output: 0 } })}\n\n`
                )
              );
            }
          }
        }
      } catch (err) {
        controller.enqueue(
          encoder.encode(`data:${JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : 'Stream error' })}\n\n`)
        );
      } finally {
        controller.close();
      }
    },
  });
}

const createOpenAICompatible = (baseUrl: string): ProviderAdapter => ({
  async createStream(apiKey, options) {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: options.messages,
        temperature: options.temperature ?? 0.7,
        stream: true,
      }),
    });

    if (!response.body) throw new Error('No response body');

    return streamToUnifiedSSE(response.body, (json) => {
      const delta = json.choices?.[0]?.delta?.content;
      return { text: delta };
    });
  },
});

const anthropic: ProviderAdapter = {
  async createStream(apiKey, options) {
    const systemMessage = options.messages.find((m) => m.role === 'system')?.content;
    const messages = options.messages.filter((m) => m.role !== 'system');

    const response = await fetch(`${PROVIDER_INFO.anthropic.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: options.model,
        system: systemMessage,
        messages,
        temperature: options.temperature ?? 0.7,
        stream: true,
        max_tokens: 1024,
      }),
    });

    if (!response.body) throw new Error('No response body');

    return streamToUnifiedSSE(response.body, (json) => {
      if (json.type === 'content_block_delta') {
        return { text: json.delta?.text };
      }
      if (json.type === 'message_stop') {
        return { done: true, usage: json.usage ? { input: json.usage.input_tokens, output: json.usage.output_tokens } : undefined };
      }
      return {};
    });
  },
};

const google: ProviderAdapter = {
  async createStream(apiKey, options) {
    const url = `${PROVIDER_INFO.google.baseUrl}/v1beta/models/${options.model}:streamGenerateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: options.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: options.temperature ?? 0.7 },
      }),
    });

    if (!response.body) throw new Error('No response body');

    return streamToUnifiedSSE(response.body, (json) => {
      const text = json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
      return { text };
    });
  },
};

const mistral = createOpenAICompatible(PROVIDER_INFO.mistral.baseUrl);
const groq = createOpenAICompatible(PROVIDER_INFO.groq.baseUrl);
const openAICompatible = createOpenAICompatible(PROVIDER_INFO.openai.baseUrl);
const meta = createOpenAICompatible(PROVIDER_INFO.meta.baseUrl);

export const providerAdapters: Record<Provider, ProviderAdapter> = {
  openai: openAICompatible,
  anthropic,
  google,
  mistral,
  meta,
  groq,
};
