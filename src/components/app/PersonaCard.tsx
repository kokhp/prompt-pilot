'use client';

import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Persona } from '@/types/promptpilot';
import { deletePersona } from '@/app/app/actions';

export function PersonaCard({ persona }: { persona: Persona }) {
  const router = useRouter();

  const handleDelete = async () => {
    if (!window.confirm('Delete this persona?')) return;
    await deletePersona(persona.id);
    router.refresh();
  };

  return (
    <Card className="p-4 transition-transform hover:scale-[1.02]">
      <div className="flex items-center gap-3">
        <div className="text-4xl">{persona.avatar_emoji}</div>
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{persona.name}</h3>
          <p className="text-xs text-gray-500 line-clamp-2">{persona.description}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Badge>{persona.preferred_model ?? 'Any model'}</Badge>
        <span className="text-xs text-gray-500">Temp: {persona.temperature}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => router.push(`/app/chat?persona=${persona.id}`)}>Chat</Button>
        <Button size="sm" variant="ghost" onClick={() => router.push(`/app/personas?edit=${persona.id}`)}>
          Edit
        </Button>
        <Button size="sm" variant="ghost" onClick={handleDelete}>
          Delete
        </Button>
      </div>
    </Card>
  );
}
