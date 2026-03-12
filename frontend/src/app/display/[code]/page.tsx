'use client';
import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { tournamentsAPI, tablesAPI, createWebSocket } from '@/lib/api';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function DisplayPage() {
  const { code } = useParams();
  const codeStr = Array.isArray(code) ? code[0] : code;
  const [tournament, setTournament] = useState<any>(null);
  const [tables, setTables] = useState<any[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [isRunning, setIsRunning] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    Promise.all([
      tournamentsAPI.getByCode(codeStr),
      tablesAPI.listPublic(codeStr),
    ]).then(([{ data: t }, { data: tbls }]) => {
      setTournament(t);
      setTables(tbls);
      setTimeLeft(t.time_remaining_seconds);
      setCurrentLevel(t.current_level);
      setIsRunning(t.is_running);
    });
  }, [codeStr]);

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
          setTimeLeft(msg.tournament.time_remaining_seconds);
          setCurrentLevel(msg.tournament.current_level);
          setIsRunning(msg.tournament.is_running);
        }
        if (msg.type === 'timer_tick') { setTimeLeft(msg.time_remaining_seconds); setCurrentLevel(msg.current_level); setIsRunning(msg.is_running); }
        if (msg.type === 'timer_control') { setTimeLeft(msg.time_remaining_seconds); setIsRunning(msg.is_running); if (msg.current_level) setCurrentLevel(msg.current_level); }
        if (msg.type === 'level_change') { setCurrentLevel(msg.current_level); setTimeLeft(msg.time_remaining_seconds); }
        if (msg.type === 'tables_updated') setTables(msg.tables);
        if (['player_added','rebuy_added'].includes(msg.type) && msg.total_prize_pool !== undefined) {
          setTournament((prev: any) => prev ? { ...prev, total_prize_pool: msg.total_prize_pool, active_players_count: msg.active_players_count ?? prev.active_players_count } : prev);
        }
        if (msg.type === 'player_eliminated') {
          setTournament((prev: any) => prev ? { ...prev, active_players_count: msg.active_players_count } : prev);
        }
      };
      ws.onclose = () => setTimeout(connect, 3000);
    };
    connect();
    return () => wsRef.current?.close();
  }, [codeStr]);

  if (!tournament) return (
    <div className="min-h-screen bg-black flex items-center justify-center text-gray-500 text-2xl">Loading...</div>
  );

  const currentLevelObj = tournament.blind_levels?.find((l: any) => l.level_number === currentLevel);
  const nextLevelObj = tournament.blind_levels?.find((l: any) => l.level_number === currentLevel + 1);
  const pct = currentLevelObj ? (timeLeft / (currentLevelObj.duration_minutes * 60)) * 100 : 0;
  const prizePool = tournament.total_prize_pool;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col select-none overflow-hidden" style={{ fontFamily: 'system-ui, sans-serif' }}>
      {/* Title bar */}
      <div className="flex items-center justify-between px-8 pt-6 pb-3">
        <div>
          <h1 className="text-4xl font-black text-yellow-400 tracking-tight">{tournament.name}</h1>
          <p className="text-gray-500 text-lg">Code: <span className="font-mono text-yellow-400/70">{tournament.code}</span></p>
        </div>
        <div className="text-right">
          <div className="text-5xl font-black text-green-400">€{prizePool.toFixed(0)}</div>
          <div className="text-gray-400 text-xl">Prize Pool</div>
        </div>
      </div>

      {/* Main timer section */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-4">
        {/* Level label */}
        <div className="text-3xl font-bold text-gray-400 mb-2">
          {currentLevelObj?.is_break ? '☕  B R E A K' : `LEVEL  ${currentLevel}`}
        </div>

        {/* Timer */}
        <div className={`text-[12vw] font-black font-mono leading-none mb-4 ${
          timeLeft <= 60 && isRunning ? 'text-red-400 animate-pulse' :
          currentLevelObj?.is_break ? 'text-yellow-400' : 'text-white'
        }`}>
          {formatTime(timeLeft)}
        </div>

        {/* Progress bar */}
        <div className="w-full max-w-3xl h-3 bg-gray-800 rounded-full mb-6">
          <div
            className={`h-3 rounded-full transition-all duration-1000 ${timeLeft <= 60 ? 'bg-red-500' : 'bg-yellow-400'}`}
            style={{ width: `${Math.max(0, pct)}%` }}
          />
        </div>

        {/* Blinds */}
        {currentLevelObj && !currentLevelObj.is_break && (
          <div className="text-center mb-4">
            <div className="text-7xl font-black text-yellow-400">
              {currentLevelObj.small_blind.toLocaleString()} / {currentLevelObj.big_blind.toLocaleString()}
            </div>
            {currentLevelObj.ante > 0 && (
              <div className="text-3xl text-gray-400 mt-1">Ante: {currentLevelObj.ante.toLocaleString()}</div>
            )}
          </div>
        )}

        {/* Next level */}
        {nextLevelObj && (
          <div className="text-2xl text-gray-500">
            Next: {nextLevelObj.is_break ? '☕ Break' : `${nextLevelObj.small_blind.toLocaleString()} / ${nextLevelObj.big_blind.toLocaleString()}`}
            {nextLevelObj.ante > 0 && ` (Ante ${nextLevelObj.ante})`}
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-gray-800 px-8 py-4 flex items-center justify-between">
        <div className="text-3xl font-bold">
          Players: <span className="text-white">{tournament.active_players_count}</span>
        </div>

        {/* Tables */}
        <div className="flex gap-4 overflow-x-auto max-w-[60vw]">
          {tables.slice(0, 6).map(t => (
            <div key={t.id} className={`text-center px-4 py-2 rounded-xl border ${t.is_final_table ? 'border-yellow-400 bg-yellow-400/10' : 'border-gray-700 bg-gray-900'}`}>
              <div className={`font-bold text-sm ${t.is_final_table ? 'text-yellow-400' : 'text-gray-300'}`}>
                {t.is_final_table ? '⭐ FINAL' : `T${t.table_number}`}
              </div>
              <div className="text-white font-black text-xl">{t.players.length}</div>
            </div>
          ))}
        </div>

        {/* Prize top 3 */}
        <div className="flex gap-4 text-right">
          {(tournament.prize_positions || []).slice(0, 3).map((pos: any, i: number) => (
            <div key={pos.id} className="text-center">
              <div className="text-gray-500 text-xs">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</div>
              <div className={`font-black text-xl ${i === 0 ? 'text-yellow-400' : 'text-gray-300'}`}>
                €{((prizePool * pos.percentage) / 100).toFixed(0)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
