import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { PersonaCard } from '@/components/app/PersonaCard';
import { PersonaEditor } from '@/components/app/PersonaEditor';
import { EmptyState } from '@/components/ui/empty-state';
import type { Persona } from '@/types/promptpilot';

export default async function PersonasPage() {
  const user = await getSession();
  if (!user) return null;

  const sql = db();
  const personas = (await sql`SELECT * FROM personas WHERE user_id = ${user.id} ORDER BY updated_at DESC`) as Persona[];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Custom Personas</h1>
        <PersonaEditor triggerLabel="Create Persona" />
      </div>

      {personas.length === 0 ? (
        <EmptyState
          title="Create your first AI persona"
          description="Customize AI behavior with system prompts, model preferences, and temperature settings. Try: Code Reviewer, Creative Writer, Research Assistant"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {personas.map((persona) => (
            <PersonaCard key={persona.id} persona={persona} />
          ))}
        </div>
      )}
    </div>
  );
}
