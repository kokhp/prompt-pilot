import Link from 'next/link';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Alert } from '@/components/ui/alert';
import { ChatInterface } from '@/components/app/ChatInterface';
import type { Persona, Provider, RoutingPreferences } from '@/types/promptpilot';

export default async function NewChatPage() {
  const user = await getSession();
  if (!user) {
    return null;
  }

  const sql = db();
  const keys = await sql`SELECT provider FROM api_keys WHERE user_id = ${user.id}`;
  const providers = keys.map((k) => k.provider) as Provider[];
  const personas = (await sql`SELECT * FROM personas WHERE user_id = ${user.id} ORDER BY updated_at DESC`) as Persona[];
  const prefsRows = await sql`SELECT * FROM routing_preferences WHERE user_id = ${user.id}`;
  const routingPreferences: RoutingPreferences = (prefsRows[0] as RoutingPreferences | undefined) ?? {
    id: '',
    user_id: user.id,
    cost_preference: 'balanced',
    auto_route: true,
    preferred_models: {},
    blocked_models: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (providers.length === 0) {
    return (
      <div className="p-6">
        <Alert variant="warning">
          Set up your API keys to start chatting. <Link className="underline" href="/app/settings">Go to settings</Link>
        </Alert>
      </div>
    );
  }

  return (
    <ChatInterface
      initialMessages={[]}
      availableProviders={providers}
      personas={personas}
      routingPreferences={routingPreferences}
    />
  );
}
