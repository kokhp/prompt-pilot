import { NextResponse } from 'next/server';
import type { Provider } from '@/types/promptpilot';
import { PROVIDER_INFO } from '@/lib/ai/models';

export async function POST(request: Request) {
  const { provider, key } = (await request.json()) as { provider: Provider; key: string };
  if (!provider || !key) {
    return NextResponse.json({ valid: false, error: 'Provider and key are required' }, { status: 400 });
  }

  try {
    if (provider === 'openai' || provider === 'mistral' || provider === 'groq' || provider === 'meta') {
      const baseUrl = PROVIDER_INFO[provider].baseUrl;
      const res = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) throw new Error(`Key validation failed: ${res.status}`);
      return NextResponse.json({ valid: true });
    }

    if (provider === 'anthropic') {
      const res = await fetch(`${PROVIDER_INFO.anthropic.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'ping' }],
        }),
      });
      if (!res.ok) throw new Error(`Key validation failed: ${res.status}`);
      return NextResponse.json({ valid: true });
    }

    if (provider === 'google') {
      const res = await fetch(`${PROVIDER_INFO.google.baseUrl}/v1beta/models?key=${key}`);
      if (!res.ok) throw new Error(`Key validation failed: ${res.status}`);
      return NextResponse.json({ valid: true });
    }

    return NextResponse.json({ valid: false, error: 'Unsupported provider' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ valid: false, error: err instanceof Error ? err.message : 'Validation error' }, { status: 400 });
  }
}
