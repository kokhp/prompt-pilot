'use client';

import { useMemo, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { MODEL_CATALOG } from '@/lib/ai/models';
import type { Persona, Provider } from '@/types/promptpilot';
import { createPersona, updatePersona } from '@/app/app/actions';

const emojiOptions = ['🤖', '🧠', '💻', '✍️', '🔬', '📊', '🎨', '🎯', '🛡️', '📚', '🎭', '🔍', '💡', '🌟', '👨‍💻', '👩‍🔬', '🧑‍🏫', '🤔', '📝', '🚀'];

interface PersonaEditorProps {
  persona?: Persona | null;
  triggerLabel?: string;
  onSaved?: () => void;
}

export function PersonaEditor({ persona, triggerLabel = 'Create Persona', onSaved }: PersonaEditorProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(persona?.name ?? '');
  const [description, setDescription] = useState(persona?.description ?? '');
  const [avatar, setAvatar] = useState(persona?.avatar_emoji ?? '🤖');
  const [systemPrompt, setSystemPrompt] = useState(persona?.system_prompt ?? '');
  const [preferredModel, setPreferredModel] = useState(persona?.preferred_model ?? '');
  const [preferredProvider, setPreferredProvider] = useState<Provider | null>(persona?.preferred_provider ?? null);
  const [temperature, setTemperature] = useState(persona?.temperature ?? 0.7);

  const modelOptions = useMemo(
    () => [{ value: '', label: 'Any' }].concat(MODEL_CATALOG.map((m) => ({ value: m.id, label: m.name }))),
    []
  );

  const handleSave = async () => {
    if (!name.trim() || !systemPrompt.trim()) return;
    const data = {
      name: name.trim(),
      description,
      avatar_emoji: avatar,
      system_prompt: systemPrompt,
      preferred_model: preferredModel || null,
      preferred_provider: preferredProvider,
      temperature: Number(temperature),
    };
    if (persona) {
      await updatePersona(persona.id, data as any);
    } else {
      await createPersona(data);
    }
    setOpen(false);
    onSaved?.();
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>{triggerLabel}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={persona ? 'Edit Persona' : 'Create Persona'} className="max-w-2xl">
        <div className="space-y-4">
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />

          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Avatar</p>
            <div className="mt-2 grid grid-cols-10 gap-2">
              {emojiOptions.map((emoji) => (
                <button
                  key={emoji}
                  className={`rounded-md border p-1 text-xl ${emoji === avatar ? 'border-brand-500' : 'border-gray-200'}`}
                  onClick={() => setAvatar(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            label="System Prompt"
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            rows={5}
            placeholder="You are a helpful assistant that specializes in..."
          />

          <Select
            label="Preferred Model"
            options={modelOptions}
            value={preferredModel}
            onChange={(e) => {
              const modelId = e.target.value;
              setPreferredModel(modelId);
              const model = MODEL_CATALOG.find((m) => m.id === modelId);
              setPreferredProvider((model?.provider ?? null) as Provider | null);
            }}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Temperature: {temperature.toFixed(1)}</label>
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-500">
              <span>0 = Precise</span>
              <span>1 = Balanced</span>
              <span>2 = Creative</span>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>{persona ? 'Save' : 'Create'}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
