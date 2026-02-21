'use client';

import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { saveApiKey, deleteApiKey } from '@/app/app/actions';
import { PROVIDER_INFO } from '@/lib/ai/models';
import type { Provider } from '@/types/promptpilot';

interface ApiKeyManagerProps {
  existingKeys: { provider: Provider; key_hint: string | null; is_valid: boolean }[];
}

const providers: Provider[] = ['openai', 'anthropic', 'google', 'mistral', 'groq'];

export function ApiKeyManager({ existingKeys }: ApiKeyManagerProps) {
  const [editing, setEditing] = useState<Provider | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const keyMap = useMemo(() => new Map(existingKeys.map((k) => [k.provider, k])), [existingKeys]);

  const handleSave = async (provider: Provider) => {
    if (!keyInput.trim()) return;
    setIsSaving(true);
    setStatus(null);
    const result = await saveApiKey(provider, keyInput.trim());
    if (result.success) {
      setStatus({ type: 'success', message: 'Key saved successfully.' });
      setEditing(null);
      setKeyInput('');
    } else {
      setStatus({ type: 'error', message: result.error ?? 'Failed to save key.' });
    }
    setIsSaving(false);
  };

  const handleDelete = async (provider: Provider) => {
    if (!window.confirm('Remove this API key?')) return;
    await deleteApiKey(provider);
    setStatus({ type: 'success', message: 'Key removed.' });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">API Keys</h2>
        <p className="text-sm text-gray-500">Connect your AI providers securely.</p>
      </div>

      {status && <Alert variant={status.type === 'success' ? 'success' : 'error'}>{status.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        {providers.map((provider) => {
          const existing = keyMap.get(provider);
          const connected = !!existing?.key_hint;
          return (
            <Card key={provider} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{PROVIDER_INFO[provider].name}</p>
                  <p className="text-xs text-gray-500">{connected ? `****${existing?.key_hint}` : 'No key added'}</p>
                </div>
                <Badge>{connected && existing?.is_valid ? 'Connected' : 'Not Connected'}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setEditing(provider)}>
                  {connected ? 'Update Key' : 'Add Key'}
                </Button>
                {connected && (
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(provider)}>
                    Remove
                  </Button>
                )}
                <a
                  className="text-xs text-brand-600 hover:underline"
                  href={PROVIDER_INFO[provider].docsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Get your API key
                </a>
              </div>

              {editing === provider && (
                <div className="mt-3 space-y-2">
                  <Input
                    type="password"
                    placeholder="sk-..."
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                  />
                  <Button size="sm" loading={isSaving} onClick={() => handleSave(provider)}>
                    Validate & Save
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
