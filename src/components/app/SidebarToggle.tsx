'use client';

export function SidebarToggle() {
  return (
    <button
      className="mr-2 rounded-md border border-gray-200 px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 lg:hidden"
      onClick={() => window.dispatchEvent(new CustomEvent('toggle-sidebar'))}
    >
      ☰
    </button>
  );
}
