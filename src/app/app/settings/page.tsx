import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Card } from '@/components/ui/card';
import { ApiKeyManager } from '@/components/app/ApiKeyManager';
import { RoutingSettings } from '@/components/app/RoutingSettings';
import type { Provider, RoutingPreferences } from '@/types/promptpilot';

export default async function SettingsPage() {
  const user = await getSession();
  if (!user) return null;

  const sql = db();
  const existingKeys = (await sql`
    SELECT provider, key_hint, is_valid, last_validated_at
    FROM api_keys
    WHERE user_id = ${user.id}
    ORDER BY provider
  `) as { provider: Provider; key_hint: string | null; is_valid: boolean }[];
  const prefsRows = await sql`SELECT * FROM routing_preferences WHERE user_id = ${user.id}`;
  const prefs: RoutingPreferences = (prefsRows[0] as RoutingPreferences | undefined) ?? {
    id: '',
    user_id: user.id,
    cost_preference: 'balanced',
    auto_route: true,
    preferred_models: {},
    blocked_models: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Settings</h1>
      <Card className="p-6">
        <ApiKeyManager existingKeys={existingKeys} />
      </Card>
      <Card className="p-6">
        <RoutingSettings preferences={prefs} />
      </Card>
    </div>
  );
}
