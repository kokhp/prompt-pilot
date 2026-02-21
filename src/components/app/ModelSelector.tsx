'use client';

import { Select } from '@/components/ui/select';
import { MODEL_CATALOG } from '@/lib/ai/models';
import type { Provider } from '@/types/promptpilot';

interface ModelSelectorProps {
  availableProviders: Provider[];
  selectedModel: string | null;
  onSelect: (model: string | null, provider: Provider | null) => void;
  allowAuto?: boolean;
}

export function ModelSelector({ availableProviders, selectedModel, onSelect, allowAuto = true }: ModelSelectorProps) {
  const options = [
    ...(allowAuto ? [{ value: 'auto', label: 'Auto (Smart Router)' }] : []),
    ...MODEL_CATALOG.filter((m) => availableProviders.includes(m.provider)).map((model) => ({
      value: model.id,
      label: `${model.name} • ${model.provider.toUpperCase()}`,
    })),
  ];

  return (
    <div className="w-64">
      <Select
        options={options}
        value={selectedModel ?? 'auto'}
        onChange={(e) => {
          const value = e.target.value;
          if (value === 'auto') {
            onSelect(null, null);
            return;
          }
          const model = MODEL_CATALOG.find((m) => m.id === value);
          onSelect(model?.id ?? null, (model?.provider ?? null) as Provider | null);
        }}
      />
    </div>
  );
}
