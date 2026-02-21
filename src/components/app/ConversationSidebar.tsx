'use client';

import { useMemo, useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { formatRelativeTime, truncate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import type { AuthUser } from '@/lib/auth';
import { toggleStar, moveToFolder, renameConversation, deleteConversation } from '@/app/app/actions';

interface ConversationItem {
  id: string;
  title: string;
  model: string | null;
  is_starred: boolean;
  updated_at: string;
  folder_id?: string | null;
}

interface FolderItem {
  id: string;
  name: string;
  color: string;
  sort_order: number;
}

interface Props {
  conversations: ConversationItem[];
  folders: FolderItem[];
  user: AuthUser;
}

export function ConversationSidebar({ conversations, folders }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handler = () => setIsOpen((v) => !v);
    window.addEventListener('toggle-sidebar', handler as EventListener);
    return () => window.removeEventListener('toggle-sidebar', handler as EventListener);
  }, []);

  const filtered = useMemo(() => {
    if (!query) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()));
  }, [conversations, query]);

  const starred = filtered.filter((c) => c.is_starred);
  const recent = filtered.filter((c) => !c.is_starred && !c.folder_id);
  const folderGroups = folders.map((f) => ({
    ...f,
    conversations: filtered.filter((c) => c.folder_id === f.id),
  }));

  const handleRename = async (id: string) => {
    if (!editingTitle.trim()) return;
    await renameConversation(id, editingTitle.trim());
    setEditingId(null);
    router.refresh();
  };

  const handleMove = async (id: string) => {
    const options = folders.map((f) => `${f.name}:${f.id}`).join(', ');
    const input = window.prompt(`Move to folder. Enter folder id or leave blank to clear. Options: ${options}`);
    const folderId = input && input.trim() ? input.trim() : null;
    await moveToFolder(id, folderId);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this conversation?')) return;
    await deleteConversation(id);
    router.refresh();
  };

  const renderItem = (item: ConversationItem) => {
    const isActive = pathname?.includes(item.id);
    return (
      <div
        key={item.id}
        className={`group flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 ${
          isActive ? 'bg-gray-100 dark:bg-gray-800' : ''
        }`}
      >
        <button
          className="flex-1 text-left"
          onClick={() => router.push(`/app/chat/${item.id}`)}
        >
          <div className="flex items-center justify-between">
            {editingId === item.id ? (
              <input
                className="w-full rounded border border-gray-200 bg-white px-2 py-1 text-xs dark:border-gray-700 dark:bg-gray-900"
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                onBlur={() => handleRename(item.id)}
                onKeyDown={(e) => e.key === 'Enter' && handleRename(item.id)}
                autoFocus
              />
            ) : (
              <span className="text-gray-900 dark:text-gray-100">{truncate(item.title || 'New Chat', 30)}</span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
            {item.model && <Badge>{item.model}</Badge>}
            <span>{formatRelativeTime(item.updated_at)}</span>
          </div>
        </button>
        <Dropdown
          trigger={<span className="px-2 text-gray-400 hover:text-gray-600">⋯</span>}
          align="right"
        >
          <DropdownItem onClick={() => toggleStar(item.id).then(() => router.refresh())}>
            {item.is_starred ? 'Unstar' : 'Star'}
          </DropdownItem>
          <DropdownItem onClick={() => handleMove(item.id)}>Move to Folder</DropdownItem>
          <DropdownItem
            onClick={() => {
              setEditingId(item.id);
              setEditingTitle(item.title ?? '');
            }}
          >
            Rename
          </DropdownItem>
          <DropdownItem danger onClick={() => handleDelete(item.id)}>
            Delete
          </DropdownItem>
        </Dropdown>
      </div>
    );
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-72 border-r border-gray-200 bg-white p-4 transition-transform duration-200 dark:border-gray-800 dark:bg-gray-900 lg:static lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      <div className="mb-4 flex items-center justify-between">
        <Button size="sm" onClick={() => router.push('/app/chat')}>
          + New Chat
        </Button>
        <button className="text-gray-400 lg:hidden" onClick={() => setIsOpen(false)}>
          ✕
        </button>
      </div>

      <div className="mb-3">
        <Input placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <nav className="space-y-2">
        <Button variant="ghost" className="w-full justify-start" onClick={() => router.push('/app/compare')}>
          Compare
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => router.push('/app/templates')}>
          Templates
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => router.push('/app/personas')}>
          Personas
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => router.push('/app/usage')}>
          Usage
        </Button>
      </nav>

      <div className="mt-6 space-y-4 overflow-y-auto">
        {starred.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Starred</p>
            <div className="space-y-1">{starred.map(renderItem)}</div>
          </div>
        )}

        {folderGroups.map((folder) => (
          <div key={folder.id}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              {folder.name}
            </p>
            <div className="space-y-1">{folder.conversations.map(renderItem)}</div>
          </div>
        ))}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Recent</p>
          <div className="space-y-1">
            {recent.length === 0 && (
              <button className="text-xs text-brand-600 hover:underline" onClick={() => router.push('/app/chat')}>
                Start your first chat
              </button>
            )}
            {recent.map(renderItem)}
          </div>
        </div>
      </div>
    </aside>
  );
}
