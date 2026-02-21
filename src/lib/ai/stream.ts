import type { Provider, StreamChunk } from '@/types/promptpilot';
import { providerAdapters } from './providers';

export async function createChatStream(
  provider: Provider,
  apiKey: string,
  options: {
    model: string;
    messages: { role: string; content: string }[];
    temperature?: number;
  }
): Promise<ReadableStream<Uint8Array>> {
  const adapter = providerAdapters[provider];
  if (!adapter) {
    throw new Error(`Unsupported provider: ${provider}`);
  }
  return adapter.createStream(apiKey, options);
}

export async function* parseSSEStream(stream: ReadableStream<Uint8Array>): AsyncGenerator<StreamChunk> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const line = chunk.trim();
      if (!line.startsWith('data:')) continue;
      const data = line.replace(/^data:\s*/, '');
      try {
        const parsed = JSON.parse(data) as StreamChunk;
        yield parsed;
      } catch {
        continue;
      }
    }
  }
}
