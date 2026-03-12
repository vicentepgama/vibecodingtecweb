'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { tournamentsAPI } from '@/lib/api';
import Link from 'next/link';

export default function HomePage() {
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'code' | 'name'>('code');
  const [name, setName] = useState('');
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    try {
      const { data } = await tournamentsAPI.getByCode(code.trim().toUpperCase());
      setTournament(data);
      setStep('name');
    } catch {
      toast.error('Tournament not found. Check the code.');
    }
    setLoading(false);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    // Store player name and tournament code, navigate to tournament view
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('player_name', name.trim());
      sessionStorage.setItem('tournament_code', tournament.code);
    }
    router.push(`/tournament/${tournament.code}?name=${encodeURIComponent(name.trim())}`);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-felt-900 px-4">
      {/* Logo / Hero */}
      <div className="mb-8 text-center">
        <div className="text-6xl mb-3">♠️</div>
        <h1 className="text-4xl font-black tracking-tight text-gold-400">POKER MANAGER</h1>
        <p className="text-gray-400 mt-1 text-sm">Tournament Management Platform</p>
      </div>

      <div className="w-full max-w-sm">
        {step === 'code' ? (
          <div className="card gold-glow">
            <h2 className="text-lg font-bold text-gold-400 mb-4 text-center">Enter Tournament Code</h2>
            <form onSubmit={handleCode} className="space-y-4">
              <input
                className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-center text-2xl font-mono tracking-widest text-white uppercase focus:outline-none focus:border-gold-500 transition"
                placeholder="ABC123"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={8}
              />
              <button className="btn-gold w-full py-3 text-base" disabled={loading}>
                {loading ? 'Searching...' : 'Enter Tournament'}
              </button>
            </form>
          </div>
        ) : (
          <div className="card gold-glow">
            <div className="text-center mb-4">
              <div className="text-gold-400 font-bold text-lg">{tournament?.name}</div>
              <div className="text-gray-400 text-sm">Buy-in: €{tournament?.buy_in}</div>
            </div>
            <h2 className="text-base font-bold text-gold-400 mb-4 text-center">What is your name?</h2>
            <form onSubmit={handleJoin} className="space-y-4">
              <input
                className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500 transition"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
              <button className="btn-gold w-full py-3 text-base">Join Tournament</button>
              <button type="button" onClick={() => setStep('code')} className="btn-ghost w-full py-2 text-sm">
                ← Back
              </button>
            </form>
          </div>
        )}

        <div className="mt-6 text-center space-y-2">
          <div className="text-gray-500 text-sm">Are you an organizer?</div>
          <div className="flex gap-3 justify-center">
            <Link href="/login" className="btn-ghost px-5 py-2 text-sm">Login</Link>
            <Link href="/register" className="btn-gold px-5 py-2 text-sm">Register</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
