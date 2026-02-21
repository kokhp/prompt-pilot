'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { MODEL_CATALOG } from '@/lib/ai/models';
import type { RoutingPreferences, QueryCategory } from '@/types/promptpilot';
import { updateRoutingPreferences } from '@/app/app/actions';

const categories: QueryCategory[] = ['code', 'creative', 'analysis', 'math', 'research', 'conversation', 'general'];

export function RoutingSettings({ preferences }: { preferences: RoutingPreferences }) {
  const [prefs, setPrefs] = useState<RoutingPreferences>(preferences);
  const [isSaving, setIsSaving] = useState(false);
  const [showOverrides, setShowOverrides] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    await updateRoutingPreferences({
      cost_preference: prefs.cost_preference,
      auto_route: prefs.auto_route,
      preferred_models: prefs.preferred_models,
      blocked_models: prefs.blocked_models,
    });
    setIsSaving(false);
  };

  const modelOptions = [{ value: 'auto', label: 'Auto' }].concat(
    MODEL_CATALOG.map((m) => ({ value: m.id, label: `${m.name} (${m.provider})` }))
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Routing Settings</h2>
        <p className="text-sm text-gray-500">Control how PromptPilot chooses models.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {(['low', 'balanced', 'quality'] as const).map((mode) => (
          <Card
            key={mode}
            className={`cursor-pointer p-4 ${prefs.cost_preference === mode ? 'border-brand-500' : ''}`}
            onClick={() => setPrefs((prev) => ({ ...prev, cost_preference: mode }))}
          >
            <p className="text-sm font-semibold capitalize">{mode === 'quality' ? 'High Quality' : mode}</p>
            <p className="text-xs text-gray-500">
              {mode === 'low'
                ? 'Prefer cheaper models'
                : mode === 'balanced'
                ? 'Balance cost and quality'
                : 'Prefer top-quality models'}
            </p>
          </Card>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          checked={prefs.auto_route}
          onChange={(e) => setPrefs((prev) => ({ ...prev, auto_route: e.target.checked }))}
        />
        Automatically select the best model for each query
      </label>

      <div>
        <button className="text-sm text-brand-600 hover:underline" onClick={() => setShowOverrides((v) => !v)}>
          {showOverrides ? 'Hide' : 'Show'} category overrides
        </button>
        {showOverrides && (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {categories.map((category) => (
              <Select
                key={category}
                label={`${category} model`}
                options={modelOptions}
                value={prefs.preferred_models?.[category] ?? 'auto'}
                onChange={(e) => {
                  const value = e.target.value === 'auto' ? '' : e.target.value;
                  setPrefs((prev) => ({
                    ...prev,
                    preferred_models: { ...prev.preferred_models, [category]: value },
                  }));
                }}
              />
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold">Blocked Models</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {MODEL_CATALOG.map((model) => (
            <label key={model.id} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={prefs.blocked_models?.includes(model.id) ?? false}
                onChange={(e) => {
                  setPrefs((prev) => {
                    const blocked = new Set(prev.blocked_models ?? []);
                    if (e.target.checked) blocked.add(model.id);
                    else blocked.delete(model.id);
                    return { ...prev, blocked_models: Array.from(blocked) };
                  });
                }}
              />
              {model.name}
            </label>
          ))}
        </div>
      </div>

      <Button onClick={handleSave} loading={isSaving}>
        Save Settings
      </Button>
    </div>
  );
}
