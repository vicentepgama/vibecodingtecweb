'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { tablesAPI, tournamentsAPI, createWebSocket } from '@/lib/api';

const SUIT_COLORS = ['text-red-400', 'text-blue-400', 'text-yellow-400', 'text-green-400'];

export default function TablesPage() {
  const { id } = useParams();
  const tId = Number(id);
  const [tables, setTables] = useState<any[]>([]);
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    const [{ data: tbls }, { data: t }] = await Promise.all([
      tablesAPI.list(tId),
      tournamentsAPI.get(tId),
    ]);
    setTables(tbls);
    setTournament(t);
    setLoading(false);
  }, [tId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!tournament) return;
    const ws = createWebSocket(tournament.code);
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'tables_updated') setTables(msg.tables);
      if (msg.type === 'player_eliminated') load();
    };
    return () => ws.close();
  }, [tournament?.code]);

  const handleGenerate = async () => {
    if (!confirm('Generate tables randomly? Existing seating will be replaced.')) return;
    setGenerating(true);
    try {
      const { data } = await tablesAPI.generate(tId);
      setTables(data);
      toast.success('Tables generated!');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to generate tables');
    }
    setGenerating(false);
  };

  if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>;

  const totalSeated = tables.reduce((s, t) => s + t.players.length, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Tables</h2>
          <p className="text-gray-400 text-sm">{tables.length} active table{tables.length !== 1 ? 's' : ''} · {totalSeated} seated</p>
        </div>
        <button onClick={handleGenerate} disabled={generating} className="btn-gold px-5 py-2">
          {generating ? 'Generating...' : '🎲 Generate Tables'}
        </button>
      </div>

      {tables.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <div className="text-4xl mb-3">🃏</div>
          <p>No tables yet. Add players and click "Generate Tables".</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {tables.map((table, tIdx) => (
            <div key={table.id} className={`card ${table.is_final_table ? 'border-gold-400 gold-glow' : ''}`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className={`font-bold text-lg ${table.is_final_table ? 'text-gold-400' : 'text-white'}`}>
                  {table.is_final_table ? '🏆 Final Table' : `Table ${table.table_number}`}
                </h3>
                <span className="text-gray-400 text-sm">{table.players.length}/{table.max_seats}</span>
              </div>

              {/* Oval table representation */}
              <div className="bg-felt-700 rounded-xl p-3 mb-3 min-h-[100px]">
                <div className="grid grid-cols-2 gap-1.5">
                  {Array.from({ length: table.max_seats }).map((_, seatIdx) => {
                    const player = table.players.find((p: any) => p.seat_number === seatIdx + 1);
                    return (
                      <div key={seatIdx} className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs ${
                        player ? 'bg-felt-600 text-white' : 'bg-felt-900/40 text-gray-600'
                      }`}>
                        <span className={`font-mono text-xs ${SUIT_COLORS[seatIdx % 4]}`}>
                          {['♠','♥','♦','♣'][seatIdx % 4]}{seatIdx + 1}
                        </span>
                        <span className="truncate">{player ? player.name : 'Empty'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {table.players.length > 0 && (
                <div className="space-y-0.5">
                  {table.players.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-300">{p.name}</span>
                      <span className="text-gray-500 text-xs">
                        {p.rebuys_count > 0 && <span className="text-yellow-400 mr-1">R{p.rebuys_count}</span>}
                        Seat {p.seat_number}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
