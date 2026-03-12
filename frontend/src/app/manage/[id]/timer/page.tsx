'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { timerAPI, tournamentsAPI, createWebSocket } from '@/lib/api';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function TimerPage() {
  const { id } = useParams();
  const tId = Number(id);
  const [tournament, setTournament] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [loading, setLoading] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);

  const load = useCallback(async () => {
    const { data } = await tournamentsAPI.get(tId);
    setTournament(data);
    setTimeLeft(data.time_remaining_seconds);
    setIsRunning(data.is_running);
    setCurrentLevel(data.current_level);
    setLoading(false);
  }, [tId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!tournament) return;
    const ws = createWebSocket(tournament.code);
    wsRef.current = ws;
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'timer_tick' || msg.type === 'timer_control' || msg.type === 'level_change') {
        setTimeLeft(msg.time_remaining_seconds);
        setIsRunning(msg.is_running ?? isRunning);
        if (msg.current_level) setCurrentLevel(msg.current_level);
      }
    };
    const ping = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 30000);
    return () => { ws.close(); clearInterval(ping); };
  }, [tournament?.code]);

  const control = async (action: string, level?: number) => {
    try {
      const { data } = await timerAPI.control(tId, action, level);
      setTimeLeft(data.time_remaining_seconds);
      setIsRunning(data.is_running);
      setCurrentLevel(data.current_level);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed');
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>;
  if (!tournament) return null;

  const levels = tournament.blind_levels || [];
  const currentLevelObj = levels.find((l: any) => l.level_number === currentLevel);
  const nextLevelObj = levels.find((l: any) => l.level_number === currentLevel + 1);
  const pct = currentLevelObj ? (timeLeft / (currentLevelObj.duration_minutes * 60)) * 100 : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Timer display */}
      <div className="card text-center mb-6">
        <div className="text-gray-400 text-sm mb-2">
          {currentLevelObj?.is_break ? '☕ BREAK' : `Level ${currentLevel}`}
        </div>

        {/* Big timer */}
        <div className={`text-7xl sm:text-8xl font-black font-mono tracking-tighter mb-3 ${
          timeLeft <= 60 && isRunning ? 'text-red-400 animate-pulse' : 'text-white'
        }`}>
          {formatTime(timeLeft)}
        </div>

        {/* Progress bar */}
        <div className="h-2 bg-felt-700 rounded-full mx-auto max-w-md mb-4">
          <div
            className={`h-2 rounded-full transition-all duration-1000 ${timeLeft <= 60 ? 'bg-red-500' : 'bg-gold-500'}`}
            style={{ width: `${Math.max(0, pct)}%` }}
          />
        </div>

        {/* Current blinds */}
        {currentLevelObj && !currentLevelObj.is_break && (
          <div className="text-3xl font-bold text-gold-400 mb-1">
            {currentLevelObj.small_blind} / {currentLevelObj.big_blind}
            {currentLevelObj.ante > 0 && <span className="text-lg text-gray-400 ml-2">Ante {currentLevelObj.ante}</span>}
          </div>
        )}

        {nextLevelObj && (
          <div className="text-gray-400 text-sm">
            Next: {nextLevelObj.is_break ? '☕ Break' : `${nextLevelObj.small_blind}/${nextLevelObj.big_blind}`}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 mt-5">
          <button onClick={() => control('prev_level')} className="btn-ghost px-4 py-2 text-xl">⏮</button>
          {isRunning ? (
            <button onClick={() => control('pause')} className="btn-danger px-8 py-3 text-xl">⏸ Pause</button>
          ) : (
            <button onClick={() => control('start')} className="btn-green px-8 py-3 text-xl">▶ Start</button>
          )}
          <button onClick={() => control('next_level')} className="btn-ghost px-4 py-2 text-xl">⏭</button>
        </div>
      </div>

      {/* Blind levels list */}
      <div className="card">
        <h3 className="font-bold text-gold-400 mb-3">Blind Structure</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-felt-600">
                <th className="pb-2 text-left pr-3">Level</th>
                <th className="pb-2 text-left pr-3">SB/BB</th>
                <th className="pb-2 text-left pr-3">Ante</th>
                <th className="pb-2 text-left pr-3">Duration</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {levels.map((l: any) => (
                <tr key={l.level_number}
                  className={`border-b border-felt-700/50 ${l.level_number === currentLevel ? 'bg-gold-500/10' : ''} ${l.is_break ? 'text-yellow-400/70' : ''}`}>
                  <td className="py-2 pr-3 font-mono">
                    {l.level_number === currentLevel && <span className="text-gold-400">▶ </span>}
                    {l.is_break ? '☕' : `L${l.level_number}`}
                  </td>
                  <td className="py-2 pr-3">
                    {l.is_break ? 'Break' : `${l.small_blind}/${l.big_blind}`}
                  </td>
                  <td className="py-2 pr-3">{l.ante || '—'}</td>
                  <td className="py-2 pr-3">{l.duration_minutes}m</td>
                  <td>
                    {l.level_number !== currentLevel && (
                      <button onClick={() => control('set_level', l.level_number)}
                        className="text-gray-500 hover:text-gold-400 text-xs px-2 py-0.5 hover:bg-felt-700 rounded transition">
                        Set
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
