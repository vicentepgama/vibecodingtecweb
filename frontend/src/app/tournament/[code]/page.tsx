'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { tournamentsAPI, tablesAPI, playersAPI, createWebSocket } from '@/lib/api';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type Tab = 'info' | 'tables' | 'prizes';

export default function TournamentViewPage() {
  const { code } = useParams();
  const searchParams = useSearchParams();
  const playerNameFromUrl = searchParams.get('name');

  const [tournament, setTournament] = useState<any>(null);
  const [tables, setTables] = useState<any[]>([]);
  const [players, setPlayers] = useState<any[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [isRunning, setIsRunning] = useState(false);
  const [tab, setTab] = useState<Tab>('info');
  const [loading, setLoading] = useState(true);
  const [playerName, setPlayerName] = useState('');
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const codeStr = Array.isArray(code) ? code[0] : code;

  const load = useCallback(async () => {
    try {
      const [{ data: t }, { data: tbls }] = await Promise.all([
        tournamentsAPI.getByCode(codeStr),
        tablesAPI.listPublic(codeStr),
      ]);
      setTournament(t);
      setTables(tbls);
      setTimeLeft(t.time_remaining_seconds);
      setCurrentLevel(t.current_level);
      setIsRunning(t.is_running);
    } catch {
      toast.error('Tournament not found');
    }
    setLoading(false);
  }, [codeStr]);

  useEffect(() => { load(); }, [load]);

  // Reconnecting WebSocket
  useEffect(() => {
    if (!codeStr) return;
    let ws: WebSocket;
    const connect = () => {
      ws = createWebSocket(codeStr);
      wsRef.current = ws;
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'initial_state') {
          setTournament(msg.tournament);
          setTables(msg.tables);
          setPlayers(msg.players);
          setTimeLeft(msg.tournament.time_remaining_seconds);
          setCurrentLevel(msg.tournament.current_level);
          setIsRunning(msg.tournament.is_running);
        }
        if (msg.type === 'timer_tick') {
          setTimeLeft(msg.time_remaining_seconds);
          setCurrentLevel(msg.current_level);
          setIsRunning(msg.is_running);
        }
        if (msg.type === 'timer_control') {
          setTimeLeft(msg.time_remaining_seconds);
          setIsRunning(msg.is_running);
          if (msg.current_level) setCurrentLevel(msg.current_level);
        }
        if (msg.type === 'level_change') {
          setCurrentLevel(msg.current_level);
          setTimeLeft(msg.time_remaining_seconds);
        }
        if (msg.type === 'tables_updated') setTables(msg.tables);
        if (msg.type === 'player_added') setPlayers(prev => [...prev.filter(p => p.id !== msg.player.id), msg.player]);
        if (msg.type === 'player_eliminated') setPlayers(prev => prev.map(p => p.id === msg.player.id ? msg.player : p));
        if (msg.type === 'rebuy_added') setPlayers(prev => prev.map(p => p.id === msg.player.id ? msg.player : p));
        if (msg.type === 'player_removed') setPlayers(prev => prev.filter(p => p.id !== msg.player_id));
        if (['player_added','rebuy_added'].includes(msg.type) && msg.total_prize_pool !== undefined) {
          setTournament((prev: any) => prev ? { ...prev, total_prize_pool: msg.total_prize_pool } : prev);
        }
        if (msg.type === 'player_eliminated' && msg.active_players_count !== undefined) {
          setTournament((prev: any) => prev ? { ...prev, active_players_count: msg.active_players_count } : prev);
        }
        if (msg.type === 'final_table_triggered') {
          toast.success('🏆 Final Table!', { duration: 10000 });
        }
      };
      ws.onclose = () => setTimeout(connect, 3000);
    };
    connect();
    return () => { wsRef.current?.close(); };
  }, [codeStr]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim() || !tournament) return;
    setJoining(true);
    try {
      await playersAPI.joinByCode(tournament.id, playerName.trim());
      setJoined(true);
      toast.success(`Welcome, ${playerName.trim()}!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to join');
    }
    setJoining(false);
  };

  if (loading) return <div className="min-h-screen bg-felt-900 flex items-center justify-center text-gray-400">Loading...</div>;
  if (!tournament) return <div className="min-h-screen bg-felt-900 flex items-center justify-center text-red-400">Tournament not found</div>;

  const currentLevelObj = tournament.blind_levels?.find((l: any) => l.level_number === currentLevel);
  const nextLevelObj = tournament.blind_levels?.find((l: any) => l.level_number === currentLevel + 1);
  const prizePool = tournament.total_prize_pool;

  // Check if player needs to enter name
  if (!joined && !playerNameFromUrl) {
    return (
      <div className="min-h-screen bg-felt-900 flex items-center justify-center px-4">
        <div className="card max-w-sm w-full gold-glow text-center">
          <div className="text-4xl mb-3">♠️</div>
          <h2 className="text-xl font-bold text-gold-400 mb-1">{tournament.name}</h2>
          <p className="text-gray-400 text-sm mb-4">Enter your name to view the tournament</p>
          <form onSubmit={handleJoin} className="space-y-3">
            <input
              className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500"
              placeholder="Your name"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              autoFocus
            />
            <button className="btn-gold w-full py-3" disabled={joining}>{joining ? 'Joining...' : 'Join'}</button>
          </form>
        </div>
      </div>
    );
  }

  const myPlayer = players.find(p => p.name.toLowerCase() === (playerNameFromUrl || playerName).toLowerCase());

  return (
    <div className="min-h-screen bg-felt-900 flex flex-col">
      {/* Header */}
      <header className="border-b border-felt-600 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-black text-gold-400 text-lg">{tournament.name}</h1>
          <span className="text-gray-500 text-xs font-mono">{tournament.code}</span>
        </div>
        {myPlayer && (
          <div className="text-right">
            <div className="text-white text-sm font-semibold">{myPlayer.name}</div>
            <div className={`text-xs ${myPlayer.status === 'active' ? 'text-green-400' : 'text-red-400'}`}>
              {myPlayer.status === 'active' ? '● Active' : '● Eliminated'}
            </div>
          </div>
        )}
      </header>

      {/* Timer strip */}
      <div className="bg-felt-800 border-b border-felt-600 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className={`text-2xl font-black font-mono ${timeLeft <= 60 && isRunning ? 'text-red-400 animate-pulse' : 'text-white'}`}>
            {formatTime(timeLeft)}
          </span>
          {currentLevelObj && (
            <span className="text-gold-400 font-semibold text-sm">
              {currentLevelObj.is_break ? '☕ BREAK' : `L${currentLevel}: ${currentLevelObj.small_blind}/${currentLevelObj.big_blind}`}
              {currentLevelObj.ante > 0 && ` (A${currentLevelObj.ante})`}
            </span>
          )}
        </div>
        <div className="text-right">
          <div className="text-green-400 font-bold text-sm">€{prizePool.toFixed(0)}</div>
          <div className="text-gray-400 text-xs">{tournament.active_players_count} players</div>
        </div>
      </div>

      {/* Tabs */}
      <nav className="flex border-b border-felt-600">
        {(['info','tables','prizes'] as Tab[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 py-3 text-sm font-semibold transition ${tab === t ? 'text-gold-400 border-b-2 border-gold-400' : 'text-gray-400'}`}>
            {t === 'info' ? '📊 Info' : t === 'tables' ? '🃏 Tables' : '💰 Prizes'}
          </button>
        ))}
      </nav>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {tab === 'info' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* My table */}
            {myPlayer?.table_id && (
              <div className="card border-gold-500/50 gold-glow">
                <div className="text-gold-400 text-xs font-semibold mb-1">YOUR TABLE</div>
                {(() => {
                  const myTable = tables.find(t => t.id === myPlayer.table_id);
                  return myTable ? (
                    <div>
                      <div className="text-white font-bold text-lg">
                        {myTable.is_final_table ? '🏆 Final Table' : `Table ${myTable.table_number}`} · Seat {myPlayer.seat_number}
                      </div>
                    </div>
                  ) : null;
                })()}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              {[
                { label:'Players Left', value: tournament.active_players_count, color:'text-white' },
                { label:'Prize Pool', value:`€${prizePool.toFixed(0)}`, color:'text-green-400' },
                { label:'Current Blinds', value: currentLevelObj ? (currentLevelObj.is_break ? 'BREAK' : `${currentLevelObj.small_blind}/${currentLevelObj.big_blind}`) : '—', color:'text-gold-400' },
                { label:'Next Blinds', value: nextLevelObj ? (nextLevelObj.is_break ? 'BREAK' : `${nextLevelObj.small_blind}/${nextLevelObj.big_blind}`) : 'Last Level', color:'text-gray-300' },
              ].map(k => (
                <div key={k.label} className="card text-center py-3">
                  <div className={`text-xl font-black ${k.color}`}>{k.value}</div>
                  <div className="text-gray-400 text-xs mt-0.5">{k.label}</div>
                </div>
              ))}
            </div>

            {/* Blind structure */}
            <div className="card">
              <h3 className="text-gold-400 font-semibold text-sm mb-3">Blind Structure</h3>
              <div className="space-y-1 text-sm">
                {(tournament.blind_levels || []).map((l: any) => (
                  <div key={l.level_number} className={`flex items-center justify-between py-1.5 px-2 rounded ${l.level_number === currentLevel ? 'bg-gold-500/10 text-gold-400' : 'text-gray-400'}`}>
                    <span>{l.is_break ? '☕ Break' : `L${l.level_number}: ${l.small_blind}/${l.big_blind}${l.ante > 0 ? ` (A${l.ante})` : ''}`}</span>
                    <span className="text-gray-500">{l.duration_minutes}m</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'tables' && (
          <div className="space-y-4 max-w-2xl mx-auto">
            {tables.length === 0 ? (
              <p className="text-center text-gray-400 py-8">Tables not yet generated</p>
            ) : tables.map(t => (
              <div key={t.id} className={`card ${myPlayer?.table_id === t.id ? 'border-gold-400 gold-glow' : ''}`}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className={`font-bold ${t.is_final_table ? 'text-gold-400' : 'text-white'}`}>
                    {t.is_final_table ? '🏆 Final Table' : `Table ${t.table_number}`}
                  </h3>
                  <span className="text-gray-400 text-sm">{t.players.length} players</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {t.players.map((p: any) => (
                    <div key={p.id} className={`text-sm px-2 py-1.5 rounded ${p.name === (playerNameFromUrl || playerName) ? 'bg-gold-500/20 text-gold-400 font-semibold' : 'bg-felt-700 text-gray-300'}`}>
                      <span className="text-gray-500 text-xs mr-1">{p.seat_number}.</span>{p.name}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'prizes' && (
          <div className="max-w-md mx-auto space-y-3">
            <div className="card text-center">
              <div className="text-gray-400 text-xs">Total Prize Pool</div>
              <div className="text-5xl font-black text-gold-400">€{prizePool.toFixed(0)}</div>
            </div>
            {(tournament.prize_positions || []).map((pos: any, i: number) => (
              <div key={pos.id} className={`card flex items-center gap-4 ${i === 0 ? 'border-gold-400/50' : ''}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-base flex-shrink-0 ${
                  i === 0 ? 'bg-gold-500 text-black' : i === 1 ? 'bg-gray-400 text-black' : i === 2 ? 'bg-amber-700 text-white' : 'bg-felt-600 text-gray-300'
                }`}>
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : pos.position}
                </div>
                <div className="flex-1">
                  <div className="text-white font-semibold">#{pos.position} Place</div>
                  <div className="text-gray-400 text-sm">{pos.percentage}%</div>
                </div>
                <div className={`text-xl font-black ${i === 0 ? 'text-gold-400' : 'text-white'}`}>
                  €{((prizePool * pos.percentage) / 100).toFixed(0)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
