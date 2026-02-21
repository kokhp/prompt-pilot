'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { MODEL_CATALOG } from '@/lib/ai/models';
import type { Provider } from '@/types/promptpilot';

interface ComparisonViewProps {
  availableProviders: Provider[];
  recentComparisons: { id: string; prompt: string; created_at: string }[];
}

interface ResponseState {
  content: string;
  isStreaming: boolean;
  latency?: number;
  tokens?: number;
  cost?: number;
  rating?: number;
}

function renderContent(content: string) {
  const parts = content.split('```');
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const [lang, ...codeLines] = part.split('\n');
      const code = codeLines.join('\n');
      return (
        <pre key={index} className="my-3 overflow-x-auto rounded-lg bg-gray-900 p-3 text-sm text-gray-100">
          <code>{code || lang}</code>
        </pre>
      );
    }
    return (
      <p key={index} className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
        {part}
      </p>
    );
  });
}

export function ComparisonView({ availableProviders, recentComparisons }: ComparisonViewProps) {
  const [prompt, setPrompt] = useState('');
  const [selectedModels, setSelectedModels] = useState<Set<string>>(new Set());
  const [responses, setResponses] = useState<Map<string, ResponseState>>(new Map());
  const [isComparing, setIsComparing] = useState(false);
  const [showHistory, setShowHistory] = useState(true);

  const models = useMemo(() => MODEL_CATALOG.filter((m) => availableProviders.includes(m.provider)), [availableProviders]);

  const toggleModel = (id: string) => {
    setSelectedModels((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 4) next.add(id);
      return next;
    });
  };

  const handleCompare = async () => {
    if (!prompt.trim() || selectedModels.size < 2) return;
    setIsComparing(true);
    const selected = models.filter((m) => selectedModels.has(m.id));

    const startTimes = new Map(selected.map((m) => [m.id, Date.now()]));
    setResponses(
      new Map(selected.map((m) => [m.id, { content: '', isStreaming: true }]))
    );

    const response = await fetch('/api/chat/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        models: selected.map((m) => ({ model: m.id, provider: m.provider })),
      }),
    });

    if (!response.ok || !response.body) {
      setIsComparing(false);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith('data:')) continue;
        const data = line.replace(/^data:\s*/, '');
        try {
          const parsed = JSON.parse(data) as { model: string; type: string; content?: string; usage?: { input: number; output: number } };
          if (parsed.type === 'text' && parsed.content) {
            setResponses((prev) => {
              const next = new Map(prev);
              const current = next.get(parsed.model) ?? { content: '', isStreaming: true };
              next.set(parsed.model, { ...current, content: current.content + parsed.content });
              return next;
            });
          }
          if (parsed.type === 'done') {
            setResponses((prev) => {
              const next = new Map(prev);
              const current = next.get(parsed.model) ?? { content: '', isStreaming: false };
              next.set(parsed.model, {
                ...current,
                isStreaming: false,
                latency: Date.now() - (startTimes.get(parsed.model) ?? Date.now()),
              });
              return next;
            });
          }
        } catch {
          continue;
        }
      }
    }

    setIsComparing(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Side-by-Side Comparison</h1>
        <p className="text-sm text-gray-500">Compare responses from up to 4 models at once.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Textarea
            rows={4}
            placeholder="Enter a prompt to compare..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button onClick={handleCompare} disabled={selectedModels.size < 2 || !prompt.trim()} loading={isComparing}>
              Compare
            </Button>
            <p className="text-xs text-gray-500">Select 2-4 models</p>
          </div>
        </div>
        <Card className="p-4">
          <h3 className="text-sm font-semibold">Model Selection</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {models.map((model) => {
              const disabled = selectedModels.size >= 4 && !selectedModels.has(model.id);
              return (
                <label key={model.id} className={`flex items-center gap-2 text-sm ${disabled ? 'opacity-50' : ''}`}>
                  <input
                    type="checkbox"
                    checked={selectedModels.has(model.id)}
                    disabled={disabled}
                    onChange={() => toggleModel(model.id)}
                  />
                  {model.name}
                </label>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from(responses.entries()).map(([modelId, response]) => {
          const model = models.find((m) => m.id === modelId);
          return (
            <Card key={modelId} className="flex flex-col p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{model?.name ?? modelId}</h3>
                {model?.provider && <Badge>{model.provider}</Badge>}
              </div>
              <div className="mt-3 flex-1 overflow-y-auto">
                {renderContent(response.content)}
              </div>
              <div className="mt-3 text-xs text-gray-500">
                {response.latency ? `Latency: ${response.latency}ms` : response.isStreaming ? 'Streaming...' : 'Done'}
              </div>
            </Card>
          );
        })}
      </div>

      <div>
        <button className="text-sm text-brand-600 hover:underline" onClick={() => setShowHistory((v) => !v)}>
          {showHistory ? 'Hide' : 'Show'} comparison history
        </button>
        {showHistory && (
          <div className="mt-3 space-y-2">
            {recentComparisons.map((comparison) => (
              <Card key={comparison.id} className="p-3 text-sm text-gray-600">
                <p className="line-clamp-2">{comparison.prompt}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
