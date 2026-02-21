'use client';

import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import type { PromptTemplate, TemplateCategory, TemplateVariable } from '@/types/promptpilot';
import { createTemplate, updateTemplate } from '@/app/app/actions';

const categories: TemplateCategory[] = ['writing', 'coding', 'analysis', 'research', 'creative', 'business', 'education', 'general'];

interface TemplateEditorProps {
  template?: PromptTemplate | null;
  open: boolean;
  onSave: () => void;
  onCancel: () => void;
}

export function TemplateEditor({ template, open, onSave, onCancel }: TemplateEditorProps) {
  const [title, setTitle] = useState(template?.title ?? '');
  const [description, setDescription] = useState(template?.description ?? '');
  const [content, setContent] = useState(template?.content ?? '');
  const [category, setCategory] = useState<TemplateCategory>(template?.category ?? 'general');
  const [variables, setVariables] = useState<TemplateVariable[]>(template?.variables ?? []);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    const regex = /\{\{(\w+)\}\}/g;
    const matches = new Set<string>();
    let match;
    while ((match = regex.exec(content))) {
      matches.add(match[1]);
    }
    const next = Array.from(matches).map((name) => {
      const existing = variables.find((v) => v.name === name);
      return existing ?? { name, description: '', default_value: '' };
    });
    setVariables(next);
  }, [content]);

  const previewContent = useMemo(() => {
    let result = content;
    variables.forEach((v) => {
      const replacement = v.default_value || `[${v.name}]`;
      result = result.replaceAll(`{{${v.name}}}`, replacement);
    });
    return result;
  }, [content, variables]);

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) return;
    if (template) {
      await updateTemplate(template.id, { title, description, content, category, variables });
    } else {
      await createTemplate({ title, description, content, category, variables } as any);
    }
    onSave();
  };

  return (
    <Modal open={open} onClose={onCancel} title={template ? 'Edit Template' : 'Create Template'} className="max-w-2xl">
      <div className="space-y-4">
        <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
        <Textarea
          label="Content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={6}
          placeholder="Use {{variable_name}} for dynamic placeholders"
        />
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as TemplateCategory)}
          options={categories.map((c) => ({ value: c, label: c }))}
        />

        <div>
          <p className="text-sm font-semibold">Variables</p>
          <div className="mt-2 space-y-2">
            {variables.length === 0 && <p className="text-xs text-gray-500">No variables detected.</p>}
            {variables.map((variable, idx) => (
              <div key={variable.name} className="grid gap-2 sm:grid-cols-2">
                <Input value={variable.name} disabled label="Name" />
                <Input
                  label="Description"
                  value={variable.description ?? ''}
                  onChange={(e) => {
                    const next = [...variables];
                    next[idx] = { ...variable, description: e.target.value };
                    setVariables(next);
                  }}
                />
                <Input
                  label="Default"
                  value={variable.default_value ?? ''}
                  onChange={(e) => {
                    const next = [...variables];
                    next[idx] = { ...variable, default_value: e.target.value };
                    setVariables(next);
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant={activeTab === 'edit' ? 'primary' : 'ghost'} size="sm" onClick={() => setActiveTab('edit')}>
            Edit
          </Button>
          <Button variant={activeTab === 'preview' ? 'primary' : 'ghost'} size="sm" onClick={() => setActiveTab('preview')}>
            Preview
          </Button>
        </div>

        {activeTab === 'preview' && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
            {previewContent}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button onClick={handleSave}>{template ? 'Save Changes' : 'Create Template'}</Button>
        </div>
      </div>
    </Modal>
  );
}
