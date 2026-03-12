'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { tournamentsAPI, createWebSocket } from '@/lib/api';

export default function ManageOverviewPage() {
  const { id } = useParams();
  const router = useRouter();
  const [tournament, setTournament] = useState<any>(null);
  const [qrData, setQrData] = useState<{qr_base64: string; code: string} | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await tournamentsAPI.get(Number(id));
      setTournament(data);
    } catch {
      toast.error('Failed to load tournament');
      router.push('/dashboard');
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // WebSocket for live prize pool / player count updates
  useEffect(() => {
    if (!tournament) return;
    const ws = createWebSocket(tournament.code);
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (['player_added','player_eliminated','rebuy_added','player_removed'].includes(msg.type)) {
        setTournament((prev: any) => prev ? {
          ...prev,
          total_prize_pool: msg.total_prize_pool ?? prev.total_prize_pool,
          active_players_count: msg.active_players_count ?? prev.active_players_count,
        } : prev);
      }
    };
    return () => ws.close();
  }, [tournament?.code]);

  const handleStart = async () => {
    try {
      const { data } = await tournamentsAPI.start(Number(id));
      setTournament(data);
      toast.success('Tournament started!');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to start');
    }
  };

  const loadQR = async () => {
    try {
      const { data } = await tournamentsAPI.qr(Number(id));
      setQrData(data);
      setShowQR(true);
    } catch {
      toast.error('Failed to generate QR code');
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>;
  if (!tournament) return null;

  const currentLevel = tournament.blind_levels?.find((b: any) => b.level_number === tournament.current_level);
  const nextLevel = tournament.blind_levels?.find((b: any) => b.level_number === tournament.current_level + 1);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Tournament header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-white">{tournament.name}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span className="font-mono text-gold-400 font-bold text-lg tracking-widest">{tournament.code}</span>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
              tournament.status === 'active' ? 'bg-green-400/10 text-green-400' :
              tournament.status === 'pending' ? 'bg-yellow-400/10 text-yellow-400' : 'bg-gray-400/10 text-gray-400'
            }`}>{tournament.status.toUpperCase()}</span>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {tournament.status === 'pending' && (
            <button onClick={handleStart} className="btn-green px-5 py-2">▶ Start Tournament</button>
          )}
          <button onClick={loadQR} className="btn-ghost px-4 py-2 text-sm">📱 QR Code</button>
          <Link href={`/display/${tournament.code}`} target="_blank" className="btn-ghost px-4 py-2 text-sm">📺 Display</Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Players Remaining', value: tournament.active_players_count, color: 'text-white' },
          { label: 'Prize Pool', value: `€${tournament.total_prize_pool.toFixed(0)}`, color: 'text-green-400' },
          { label: 'Blind Level', value: currentLevel ? `Lvl ${tournament.current_level}` : '—', color: 'text-gold-400' },
          { label: 'Blinds', value: currentLevel ? `${currentLevel.small_blind}/${currentLevel.big_blind}` : '—', color: 'text-yellow-400' },
        ].map(k => (
          <div key={k.label} className="card text-center">
            <div className={`text-2xl font-black ${k.color}`}>{k.value}</div>
            <div className="text-gray-400 text-xs mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Blind levels info */}
      {currentLevel && (
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <div className="card">
            <div className="text-gray-400 text-xs mb-1">Current Level {currentLevel.is_break ? '(BREAK)' : ''}</div>
            <div className="text-2xl font-bold text-white">
              {currentLevel.is_break ? '☕ BREAK' : `${currentLevel.small_blind} / ${currentLevel.big_blind}`}
            </div>
            {currentLevel.ante > 0 && <div className="text-gray-400 text-sm">Ante: {currentLevel.ante}</div>}
          </div>
          {nextLevel && (
            <div className="card opacity-60">
              <div className="text-gray-400 text-xs mb-1">Next Level</div>
              <div className="text-xl font-bold text-gray-300">
                {nextLevel.is_break ? '☕ BREAK' : `${nextLevel.small_blind} / ${nextLevel.big_blind}`}
              </div>
              {nextLevel.ante > 0 && <div className="text-gray-400 text-sm">Ante: {nextLevel.ante}</div>}
            </div>
          )}
        </div>
      )}

      {/* Quick links */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: '👥 Manage Players', href: `players` },
          { label: '🃏 Manage Tables', href: `tables` },
          { label: '⏱ Timer & Blinds', href: `timer` },
          { label: '💰 Prize Pool', href: `prize` },
        ].map(lnk => (
          <Link key={lnk.href} href={lnk.href} className="card text-center font-semibold text-gray-300 hover:text-gold-400 hover:border-gold-500/50 transition cursor-pointer">
            {lnk.label}
          </Link>
        ))}
      </div>

      {/* QR Modal */}
      {showQR && qrData && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setShowQR(false)}>
          <div className="card max-w-xs w-full text-center" onClick={e => e.stopPropagation()}>
            <h3 className="text-gold-400 font-bold mb-3">Tournament Code</h3>
            <img src={`data:image/png;base64,${qrData.qr_base64}`} alt="QR Code" className="mx-auto rounded-lg" />
            <div className="font-mono text-3xl font-black text-gold-400 mt-3 tracking-widest">{qrData.code}</div>
            <p className="text-gray-400 text-xs mt-2">Players scan or enter this code to join</p>
            <button onClick={() => setShowQR(false)} className="btn-ghost mt-4 w-full">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
