'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

const TABS = [
  { label: '📊 Overview', href: '' },
  { label: '👥 Players', href: '/players' },
  { label: '🃏 Tables', href: '/tables' },
  { label: '⏱ Timer', href: '/timer' },
  { label: '💰 Prize', href: '/prize' },
];

export default function ManageLayout({ children, params }: { children: React.ReactNode; params: { id: string } }) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/manage/${params.id}`;

  useEffect(() => {
    if (!localStorage.getItem('poker_token')) router.push('/login');
  }, []);

  return (
    <div className="min-h-screen bg-felt-900 flex flex-col">
      {/* Top bar */}
      <header className="border-b border-felt-600 px-4 py-3 flex items-center gap-4">
        <Link href="/dashboard" className="text-gray-400 hover:text-white text-sm">← Dashboard</Link>
        <span className="text-gold-400 font-bold text-sm">♠️ Tournament Manager</span>
      </header>

      {/* Tabs */}
      <nav className="border-b border-felt-600 flex overflow-x-auto">
        {TABS.map(tab => {
          const href = `${base}${tab.href}`;
          const isActive = pathname === href;
          return (
            <Link key={tab.href} href={href}
              className={`px-4 py-3 text-sm font-semibold whitespace-nowrap border-b-2 transition ${
                isActive ? 'border-gold-400 text-gold-400' : 'border-transparent text-gray-400 hover:text-white'
              }`}>
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
