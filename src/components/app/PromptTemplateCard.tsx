'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { PromptTemplate } from '@/types/promptpilot';

interface PromptTemplateCardProps {
  template: PromptTemplate;
  onUse: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function PromptTemplateCard({ template, onUse, onEdit, onDelete }: PromptTemplateCardProps) {
  const highlight = (text: string) => text.replace(/\{\{(\w+)\}\}/g, '{{$1}}');

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{template.title}</h3>
        <Badge>{template.category}</Badge>
      </div>
      {template.description && (
        <p className="mt-2 line-clamp-2 text-xs text-gray-500">{template.description}</p>
      )}
      <p className="mt-3 line-clamp-3 text-xs text-gray-600 dark:text-gray-300">{highlight(template.content)}</p>
      <p className="mt-2 text-xs text-gray-400">🔄 Used {template.use_count} times</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={onUse}>Use</Button>
        {onEdit && <Button size="sm" variant="ghost" onClick={onEdit}>Edit</Button>}
        {onDelete && <Button size="sm" variant="ghost" onClick={onDelete}>Delete</Button>}
      </div>
    </Card>
  );
}
