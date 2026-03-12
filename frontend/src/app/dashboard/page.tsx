'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { tournamentsAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

const STATUS_COLORS: Record<string, string> = {
  pending: 'text-yellow-400 bg-yellow-400/10',
  active:  'text-green-400 bg-green-400/10',
  paused:  'text-orange-400 bg-orange-400/10',
  finished: 'text-gray-400 bg-gray-400/10',
};

export default function DashboardPage() {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { organizer, loadFromStorage, logout } = useAuthStore();

  useEffect(() => {
    loadFromStorage();
    const t = localStorage.getItem('poker_token');
    if (!t) { router.push('/login'); return; }
    tournamentsAPI.list()
      .then(({ data }) => setTournaments(data))
      .catch(() => { toast.error('Session expired'); router.push('/login'); })
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete tournament "${name}"? This cannot be undone.`)) return;
    try {
      await tournamentsAPI.delete(id);
      setTournaments((prev) => prev.filter((t) => t.id !== id));
      toast.success('Tournament deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-felt-900">
      {/* Header */}
      <header className="border-b border-felt-600 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">♠️</span>
          <h1 className="text-xl font-black text-gold-400">POKER MANAGER</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-gray-400 text-sm hidden sm:block">
            {useAuthStore.getState().organizer?.name || organizer?.name}
          </span>
          <button onClick={handleLogout} className="btn-ghost text-sm px-3 py-1.5">Logout</button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">My Tournaments</h2>
          <Link href="/create" className="btn-gold px-5 py-2">+ New Tournament</Link>
        </div>

        {loading ? (
          <div className="text-center py-20 text-gray-400">Loading...</div>
        ) : tournaments.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🃏</div>
            <p className="text-gray-400 mb-4">No tournaments yet.</p>
            <Link href="/create" className="btn-gold px-6 py-3">Create your first tournament</Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {tournaments.map((t) => (
              <div key={t.id} className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="font-bold text-white text-lg">{t.name}</h3>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[t.status] || ''}`}>
                      {t.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-400">
                    <span>Code: <span className="font-mono text-gold-400 font-bold">{t.code}</span></span>
                    <span>Players: <strong className="text-white">{t.active_players_count}</strong></span>
                    <span>Prize Pool: <strong className="text-green-400">€{t.total_prize_pool.toFixed(2)}</strong></span>
                    <span>Buy-in: €{t.buy_in}</span>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Link href={`/manage/${t.id}`} className="btn-gold px-4 py-2 text-sm">Manage</Link>
                  <Link href={`/display/${t.code}`} target="_blank" className="btn-ghost px-3 py-2 text-sm">Display</Link>
                  <button onClick={() => handleDelete(t.id, t.name)} className="btn-danger px-3 py-2 text-sm">✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
