import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { ChatInterface } from '@/components/app/ChatInterface';
import type { Message, Persona, Provider, RoutingPreferences } from '@/types/promptpilot';

interface PageProps {
  params: { id: string };
}

export default async function ChatPage({ params }: PageProps) {
  const user = await getSession();
  if (!user) return null;

  const sql = db();
  const conversations = await sql`SELECT * FROM conversations WHERE id = ${params.id} AND user_id = ${user.id}`;
  if (!conversations.length) {
    redirect('/app/chat');
  }

  const messages = (await sql`SELECT * FROM messages WHERE conversation_id = ${params.id} ORDER BY created_at ASC`) as Message[];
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

  return (
    <ChatInterface
      initialMessages={messages}
      conversationId={params.id}
      availableProviders={providers}
      personas={personas}
      routingPreferences={routingPreferences}
    />
  );
}
