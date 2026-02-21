'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { PromptTemplate, TemplateCategory } from '@/types/promptpilot';
import { PromptTemplateCard } from './PromptTemplateCard';
import { TemplateEditor } from './TemplateEditor';
import { deleteTemplate, incrementTemplateUsage } from '@/app/app/actions';

const categories: { label: string; value: TemplateCategory | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Writing', value: 'writing' },
  { label: 'Coding', value: 'coding' },
  { label: 'Analysis', value: 'analysis' },
  { label: 'Research', value: 'research' },
  { label: 'Creative', value: 'creative' },
  { label: 'Business', value: 'business' },
  { label: 'Education', value: 'education' },
  { label: 'General', value: 'general' },
];

export function TemplatesPageClient({ templates }: { templates: PromptTemplate[] }) {
  const router = useRouter();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PromptTemplate | null>(null);

  const myTemplates = templates.filter((t) => t.user_id);
  const builtIn = templates.filter((t) => !t.user_id);

  const handleUse = async (template: PromptTemplate) => {
    await incrementTemplateUsage(template.id);
    router.push(`/app/chat?template=${template.id}`);
  };

  const handleDelete = async (template: PromptTemplate) => {
    if (!window.confirm('Delete this template?')) return;
    await deleteTemplate(template.id);
    router.refresh();
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Prompt Templates</h1>
          <p className="text-sm text-gray-500">Create reusable prompts for common workflows.</p>
        </div>
        <Button onClick={() => { setEditing(null); setEditorOpen(true); }}>Create Template</Button>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          {categories.map((cat) => (
            <TabsTrigger key={cat.value} value={cat.value}>{cat.label}</TabsTrigger>
          ))}
        </TabsList>

        {categories.map((cat) => {
          const filter = (t: PromptTemplate) => cat.value === 'all' || t.category === cat.value;
          return (
            <TabsContent key={cat.value} value={cat.value}>
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold">My Templates</h2>
                  {myTemplates.filter(filter).length === 0 ? (
                    <EmptyState
                      title="Create your first prompt template"
                      description="Save prompts you use often."
                      action={{ label: 'Create Template', onClick: () => { setEditing(null); setEditorOpen(true); } }}
                    />
                  ) : (
                    <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {myTemplates.filter(filter).map((template) => (
                        <PromptTemplateCard
                          key={template.id}
                          template={template}
                          onUse={() => handleUse(template)}
                          onEdit={() => { setEditing(template); setEditorOpen(true); }}
                          onDelete={() => handleDelete(template)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="text-lg font-semibold">Built-in Templates</h2>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {builtIn.filter(filter).map((template) => (
                      <PromptTemplateCard
                        key={template.id}
                        template={template}
                        onUse={() => handleUse(template)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>
          );
        })}
      </Tabs>

      <TemplateEditor
        open={editorOpen}
        template={editing}
        onSave={() => { setEditorOpen(false); router.refresh(); }}
        onCancel={() => setEditorOpen(false)}
      />
    </div>
  );
}
