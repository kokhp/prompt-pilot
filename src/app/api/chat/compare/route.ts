import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { decrypt } from '@/lib/crypto';
import { createChatStream } from '@/lib/ai/stream';
import { calculateCost } from '@/lib/ai/models';
import type { Provider, StreamChunk } from '@/types/promptpilot';

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await request.json()) as { prompt: string; models: { model: string; provider: Provider }[] };
  const { prompt, models } = body;

  if (!prompt || !Array.isArray(models) || models.length < 2 || models.length > 4) {
    return NextResponse.json({ error: 'Select 2-4 models' }, { status: 400 });
  }

  const sql = db();
  const providers = Array.from(new Set(models.map((m) => m.provider)));
  const keyRows = await sql`
    SELECT provider, encrypted_key FROM api_keys
    WHERE user_id = ${user.id} AND provider = ANY(${providers})
  `;
  const keyMap = new Map<string, string>();
  keyRows.forEach((row) => keyMap.set(row.provider as string, decrypt(row.encrypted_key as string)));

  for (const provider of providers) {
    if (!keyMap.has(provider)) {
      return NextResponse.json({ error: `Missing API key for ${provider}` }, { status: 400 });
    }
  }

  const comparisonRows = await sql`
    INSERT INTO comparisons (user_id, prompt)
    VALUES (${user.id}, ${prompt})
    RETURNING id
  `;
  const comparisonId = comparisonRows[0]?.id as string;

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  type Entry = {
    key: string;
    model: string;
    provider: Provider;
    reader: ReadableStreamDefaultReader<Uint8Array>;
  };

  const streams = await Promise.all(
    models.map(async (m) => {
      const apiKey = keyMap.get(m.provider) as string;
      const stream = await createChatStream(m.provider, apiKey, {
        model: m.model,
        messages: [{ role: 'user', content: prompt }],
      });
      return { key: `${m.provider}:${m.model}`, model: m.model, provider: m.provider, reader: stream.getReader() } as Entry;
    })
  );

  const buffers = new Map<string, string>();
  const contents = new Map<string, string>();
  const usages = new Map<string, { input: number; output: number }>();
  const startTimes = new Map<string, number>();
  streams.forEach((entry) => {
    buffers.set(entry.key, '');
    contents.set(entry.key, '');
    usages.set(entry.key, { input: 0, output: 0 });
    startTimes.set(entry.key, Date.now());
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const active = new Set(streams);

      const readNext = async (entry: Entry) => {
        const result = await entry.reader.read();
        return { entry, result };
      };

      while (active.size > 0) {
        const race = await Promise.race(Array.from(active, (entry) => readNext(entry)));
        const { entry, result } = race;
        if (result.done) {
          active.delete(entry);
          const latency = Date.now() - (startTimes.get(entry.key) ?? Date.now());
          const content = contents.get(entry.key) ?? '';
          const usage = usages.get(entry.key) ?? { input: 0, output: 0 };
          const cost = calculateCost(entry.model, usage.input, usage.output);
          await sql`
            INSERT INTO comparison_responses (comparison_id, model, provider, content, tokens_input, tokens_output, cost, latency_ms)
            VALUES (${comparisonId}, ${entry.model}, ${entry.provider}, ${content}, ${usage.input}, ${usage.output}, ${cost}, ${latency})
          `;
          continue;
        }

        const chunk = result.value;
        if (!chunk) continue;

        const buffer = (buffers.get(entry.key) ?? '') + decoder.decode(chunk, { stream: true });
        const events = buffer.split('\n\n');
        buffers.set(entry.key, events.pop() ?? '');

        for (const event of events) {
          const line = event.trim();
          if (!line.startsWith('data:')) continue;
          const data = line.replace(/^data:\s*/, '');
          try {
            const parsed = JSON.parse(data) as StreamChunk;
            if (parsed.type === 'text' && parsed.content) {
              contents.set(entry.key, (contents.get(entry.key) ?? '') + parsed.content);
              controller.enqueue(encoder.encode(`data:${JSON.stringify({ model: entry.model, type: 'text', content: parsed.content })}\n\n`));
            }
            if (parsed.type === 'done' && parsed.usage) {
              usages.set(entry.key, parsed.usage);
              controller.enqueue(encoder.encode(`data:${JSON.stringify({ model: entry.model, type: 'done', usage: parsed.usage })}\n\n`));
            }
          } catch {
            continue;
          }
        }
      }

      controller.close();
    },
  });

  const headers = new Headers({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });

  return new NextResponse(stream, { headers });
}
