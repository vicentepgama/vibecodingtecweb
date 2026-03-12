'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { playersAPI, tournamentsAPI, createWebSocket } from '@/lib/api';

export default function PlayersPage() {
  const { id } = useParams();
  const tId = Number(id);
  const [players, setPlayers] = useState<any[]>([]);
  const [tournament, setTournament] = useState<any>(null);
  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<{ type: string; player: any } | null>(null);

  const load = useCallback(async () => {
    const [{ data: ps }, { data: t }] = await Promise.all([
      playersAPI.list(tId),
      tournamentsAPI.get(tId),
    ]);
    setPlayers(ps);
    setTournament(t);
    setLoading(false);
  }, [tId]);

  useEffect(() => { load(); }, [load]);

  // WebSocket updates
  useEffect(() => {
    if (!tournament) return;
    const ws = createWebSocket(tournament.code);
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'player_added') {
        setPlayers(prev => {
          if (prev.find(p => p.id === msg.player.id)) return prev.map(p => p.id === msg.player.id ? msg.player : p);
          return [...prev, msg.player];
        });
        setTournament((prev: any) => prev ? { ...prev, total_prize_pool: msg.total_prize_pool } : prev);
      }
      if (msg.type === 'player_eliminated') {
        setPlayers(prev => prev.map(p => p.id === msg.player.id ? msg.player : p));
      }
      if (msg.type === 'rebuy_added') {
        setPlayers(prev => prev.map(p => p.id === msg.player.id ? msg.player : p));
        setTournament((prev: any) => prev ? { ...prev, total_prize_pool: msg.total_prize_pool } : prev);
      }
      if (msg.type === 'player_removed') {
        setPlayers(prev => prev.filter(p => p.id !== msg.player_id));
      }
    };
    return () => ws.close();
  }, [tournament?.code]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await playersAPI.add(tId, newName.trim());
      setNewName('');
      toast.success(`${newName.trim()} added`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to add player');
    }
  };

  const handleEliminate = async (player: any) => {
    try {
      const { data } = await playersAPI.eliminate(tId, player.id);
      toast.success(`${player.name} eliminated (Position #${data.player.final_position})`);
      if (data.final_table_triggered) toast.success('🏆 FINAL TABLE triggered!', { duration: 5000 });
      setConfirm(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed');
    }
  };

  const handleRebuy = async (player: any) => {
    try {
      await playersAPI.rebuy(tId, player.id);
      toast.success(`Rebuy added for ${player.name}`);
      setConfirm(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed');
    }
  };

  const handleRemove = async (player: any) => {
    try {
      await playersAPI.remove(tId, player.id);
      toast.success(`${player.name} removed`);
      setConfirm(null);
    } catch {
      toast.error('Failed');
    }
  };

  const active = players.filter(p => p.status === 'active');
  const eliminated = players.filter(p => p.status === 'eliminated').sort((a, b) => (b.final_position || 0) - (a.final_position || 0));

  if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Stats bar */}
      <div className="flex flex-wrap gap-4 mb-6 text-sm">
        <span className="text-gray-400">Active: <strong className="text-green-400">{active.length}</strong></span>
        <span className="text-gray-400">Eliminated: <strong className="text-red-400">{eliminated.length}</strong></span>
        <span className="text-gray-400">Prize Pool: <strong className="text-gold-400">€{tournament?.total_prize_pool?.toFixed(2)}</strong></span>
      </div>

      {/* Add player */}
      <form onSubmit={handleAdd} className="flex gap-3 mb-6">
        <input
          className="flex-1 bg-felt-700 border border-felt-600 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-gold-500 transition"
          placeholder="Player name..."
          value={newName}
          onChange={e => setNewName(e.target.value)}
        />
        <button className="btn-gold px-5 py-2.5">+ Add Player</button>
      </form>

      {/* Active players */}
      <div className="mb-6">
        <h2 className="text-base font-bold text-gold-400 mb-3">Active Players ({active.length})</h2>
        {active.length === 0 ? (
          <p className="text-gray-500 text-sm">No active players yet.</p>
        ) : (
          <div className="grid gap-2">
            {active.map(p => (
              <div key={p.id} className="card flex items-center justify-between py-3 px-4">
                <div>
                  <span className="font-semibold text-white">{p.name}</span>
                  <span className="text-gray-400 text-sm ml-3">
                    Buy-in #{p.buy_ins_count}
                    {p.rebuys_count > 0 && <span className="text-yellow-400 ml-2">+{p.rebuys_count} rebuy{p.rebuys_count > 1 ? 's' : ''}</span>}
                  </span>
                  {p.table_id && <span className="text-gray-500 text-xs ml-2">Table {p.table_id} · Seat {p.seat_number}</span>}
                </div>
                <div className="flex gap-2">
                  {tournament?.rebuy_amount > 0 && (
                    <button onClick={() => setConfirm({ type: 'rebuy', player: p })} className="btn-ghost text-xs px-2 py-1 text-yellow-400 border-yellow-600/40">
                      Rebuy
                    </button>
                  )}
                  <button onClick={() => setConfirm({ type: 'eliminate', player: p })} className="btn-danger text-xs px-2 py-1">
                    Eliminate
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Eliminated players */}
      {eliminated.length > 0 && (
        <div>
          <h2 className="text-base font-bold text-gray-500 mb-3">Eliminated ({eliminated.length})</h2>
          <div className="grid gap-2">
            {eliminated.map(p => (
              <div key={p.id} className="card opacity-50 flex items-center justify-between py-2 px-4">
                <div>
                  <span className="text-gray-400">#{p.final_position} </span>
                  <span className="text-gray-300">{p.name}</span>
                  <span className="text-gray-500 text-xs ml-2">
                    {p.buy_ins_count} buy-in{p.buy_ins_count > 1 ? 's' : ''}
                    {p.rebuys_count > 0 && ` · ${p.rebuys_count} rebuy`}
                  </span>
                </div>
                <button onClick={() => setConfirm({ type: 'remove', player: p })} className="text-gray-500 hover:text-red-400 text-xs">✕ Remove</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card max-w-sm w-full">
            {confirm.type === 'eliminate' && (
              <>
                <h3 className="text-red-400 font-bold text-lg mb-2">Eliminate Player?</h3>
                <p className="text-gray-300 mb-4">Are you sure you want to eliminate <strong>{confirm.player.name}</strong>?</p>
                <div className="flex gap-3">
                  <button onClick={() => handleEliminate(confirm.player)} className="btn-danger flex-1">Eliminate</button>
                  <button onClick={() => setConfirm(null)} className="btn-ghost flex-1">Cancel</button>
                </div>
              </>
            )}
            {confirm.type === 'rebuy' && (
              <>
                <h3 className="text-yellow-400 font-bold text-lg mb-2">Add Rebuy?</h3>
                <p className="text-gray-300 mb-1"><strong>{confirm.player.name}</strong></p>
                <p className="text-gray-400 text-sm mb-4">+€{tournament?.rebuy_amount} added to prize pool</p>
                <div className="flex gap-3">
                  <button onClick={() => handleRebuy(confirm.player)} className="btn-gold flex-1">Confirm Rebuy</button>
                  <button onClick={() => setConfirm(null)} className="btn-ghost flex-1">Cancel</button>
                </div>
              </>
            )}
            {confirm.type === 'remove' && (
              <>
                <h3 className="text-gray-400 font-bold text-lg mb-2">Remove Player?</h3>
                <p className="text-gray-300 mb-4">Remove <strong>{confirm.player.name}</strong> from the tournament records?</p>
                <div className="flex gap-3">
                  <button onClick={() => handleRemove(confirm.player)} className="btn-danger flex-1">Remove</button>
                  <button onClick={() => setConfirm(null)} className="btn-ghost flex-1">Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
