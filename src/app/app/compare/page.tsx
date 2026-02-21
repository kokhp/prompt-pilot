import Link from 'next/link';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Alert } from '@/components/ui/alert';
import { ComparisonView } from '@/components/app/ComparisonView';
import type { Provider } from '@/types/promptpilot';

export default async function ComparePage() {
  const user = await getSession();
  if (!user) return null;

  const sql = db();
  const keys = await sql`SELECT provider FROM api_keys WHERE user_id = ${user.id}`;
  const providers = keys.map((k) => k.provider) as Provider[];
  const comparisons = (await sql`
    SELECT * FROM comparisons WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 10
  `) as { id: string; prompt: string; created_at: string }[];

  if (providers.length < 2) {
    return (
      <div className="p-6">
        <Alert variant="warning">
          Add API keys for at least 2 providers to use comparison. <Link className="underline" href="/app/settings">Go to settings</Link>
        </Alert>
      </div>
    );
  }

  return (
    <div className="p-6">
      <ComparisonView availableProviders={providers} recentComparisons={comparisons} />
    </div>
  );
}
