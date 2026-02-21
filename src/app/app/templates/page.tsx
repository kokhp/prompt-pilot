import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { TemplatesPageClient } from '@/components/app/TemplatesPageClient';
import type { PromptTemplate } from '@/types/promptpilot';

export default async function TemplatesPage() {
  const user = await getSession();
  if (!user) return null;
  const sql = db();
  const templates = (await sql`
    SELECT * FROM prompt_templates
    WHERE user_id = ${user.id} OR user_id IS NULL
    ORDER BY user_id NULLS LAST, updated_at DESC
  `) as PromptTemplate[];

  return (
    <div className="p-6">
      <TemplatesPageClient templates={templates} />
    </div>
  );
}
