import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { Avatar } from '@/components/ui/avatar';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { ConversationSidebar } from '@/components/app/ConversationSidebar';
import { SidebarToggle } from '@/components/app/SidebarToggle';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect('/login');

  const sql = db();
  const conversations = (await sql`
    SELECT id, title, model, is_starred, updated_at, folder_id
    FROM conversations
    WHERE user_id = ${user.id} AND is_archived = false
    ORDER BY updated_at DESC
    LIMIT 50
  `) as { id: string; title: string; model: string | null; is_starred: boolean; updated_at: string; folder_id?: string | null }[];

  const folders = (await sql`
    SELECT id, name, color, sort_order
    FROM folders
    WHERE user_id = ${user.id}
    ORDER BY sort_order ASC, name ASC
  `) as { id: string; name: string; color: string; sort_order: number }[];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="flex min-h-screen">
        <ConversationSidebar conversations={conversations} folders={folders} user={user} />
        <div className="flex min-h-screen w-full flex-col">
          <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center gap-3">
              <SidebarToggle />
              <span className="text-lg font-semibold text-gray-900 dark:text-gray-100">PromptPilot</span>
            </div>
            <Dropdown
              trigger={<Avatar name={user.name ?? user.email} src={user.avatar_url} size="sm" />}
            >
              <DropdownItem onClick={() => (window.location.href = '/app/settings')}>Settings</DropdownItem>
              <DropdownItem onClick={() => (window.location.href = '/app/usage')}>Billing</DropdownItem>
              <DropdownItem danger onClick={() => (window.location.href = '/api/auth/signout')}>Sign Out</DropdownItem>
            </Dropdown>
          </header>
          <main className="flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}
