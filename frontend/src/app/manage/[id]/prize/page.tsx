'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { tournamentsAPI, createWebSocket } from '@/lib/api';

export default function PrizePage() {
  const { id } = useParams();
  const tId = Number(id);
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await tournamentsAPI.get(tId);
    setTournament(data);
    setLoading(false);
  }, [tId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!tournament) return;
    const ws = createWebSocket(tournament.code);
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (['player_added','rebuy_added','player_eliminated'].includes(msg.type)) {
        setTournament((prev: any) => prev ? { ...prev, total_prize_pool: msg.total_prize_pool ?? prev.total_prize_pool } : prev);
      }
    };
    return () => ws.close();
  }, [tournament?.code]);

  if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>;
  if (!tournament) return null;

  const pool = tournament.total_prize_pool;
  const positions = tournament.prize_positions || [];

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* Total prize pool */}
      <div className="card text-center mb-6 gold-glow">
        <div className="text-gray-400 text-sm mb-1">Total Prize Pool</div>
        <div className="text-6xl font-black text-gold-400">€{pool.toFixed(0)}</div>
        <div className="text-gray-400 text-sm mt-2">
          {tournament.active_players_count + (tournament.blind_levels?.length || 0)} entries ·
          Buy-in €{tournament.buy_in}
          {tournament.rebuy_amount > 0 && ` · Rebuy €${tournament.rebuy_amount}`}
        </div>
      </div>

      {/* Prize distribution */}
      <div className="card">
        <h3 className="font-bold text-gold-400 mb-4">Prize Distribution</h3>
        {positions.length === 0 ? (
          <p className="text-gray-400 text-sm">No prize positions configured.</p>
        ) : (
          <div className="space-y-3">
            {positions.map((pos: any, i: number) => {
              const amount = (pool * pos.percentage) / 100;
              const isFirst = i === 0;
              return (
                <div key={pos.id} className={`flex items-center gap-4 p-3 rounded-lg ${isFirst ? 'bg-gold-500/10 border border-gold-500/30' : 'bg-felt-700'}`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg flex-shrink-0 ${
                    i === 0 ? 'bg-gold-500 text-black' :
                    i === 1 ? 'bg-gray-400 text-black' :
                    i === 2 ? 'bg-amber-700 text-white' : 'bg-felt-600 text-gray-300'
                  }`}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : pos.position}
                  </div>
                  <div className="flex-1">
                    <div className="text-white font-semibold">Position #{pos.position}</div>
                    <div className="text-gray-400 text-sm">{pos.percentage}% of prize pool</div>
                  </div>
                  <div className={`text-2xl font-black ${isFirst ? 'text-gold-400' : 'text-white'}`}>
                    €{amount.toFixed(0)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Players in the money */}
      {positions.length > 0 && (
        <div className="card mt-4">
          <h3 className="text-gray-400 text-sm font-semibold mb-2">ITM Threshold</h3>
          <p className="text-white text-sm">
            Top <strong className="text-gold-400">{positions.length}</strong> players get paid.
            Currently <strong className="text-green-400">{tournament.active_players_count}</strong> players remaining.
          </p>
          {tournament.active_players_count <= positions.length && (
            <div className="mt-2 text-green-400 font-semibold text-sm">✓ All remaining players are in the money!</div>
          )}
        </div>
      )}
    </div>
  );
}
