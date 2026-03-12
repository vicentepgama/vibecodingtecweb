'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { tournamentsAPI } from '@/lib/api';

// ── Blind Presets ─────────────────────────────────────────────────────────────
const BLIND_PRESETS: Record<string, any[]> = {
  Standard: [
    { level_number:1,  small_blind:25,   big_blind:50,   ante:0,  duration_minutes:20 },
    { level_number:2,  small_blind:50,   big_blind:100,  ante:0,  duration_minutes:20 },
    { level_number:3,  small_blind:75,   big_blind:150,  ante:0,  duration_minutes:20 },
    { level_number:4,  small_blind:100,  big_blind:200,  ante:25, duration_minutes:20 },
    { level_number:5,  small_blind:150,  big_blind:300,  ante:25, duration_minutes:20 },
    { level_number:6,  small_blind:200,  big_blind:400,  ante:50, duration_minutes:20, is_break:true },
    { level_number:7,  small_blind:300,  big_blind:600,  ante:50, duration_minutes:20 },
    { level_number:8,  small_blind:400,  big_blind:800,  ante:75, duration_minutes:20 },
    { level_number:9,  small_blind:500,  big_blind:1000, ante:100,duration_minutes:20 },
    { level_number:10, small_blind:600,  big_blind:1200, ante:100,duration_minutes:20 },
  ],
  Turbo: [
    { level_number:1,  small_blind:25,   big_blind:50,   ante:0,  duration_minutes:10 },
    { level_number:2,  small_blind:50,   big_blind:100,  ante:0,  duration_minutes:10 },
    { level_number:3,  small_blind:100,  big_blind:200,  ante:25, duration_minutes:10 },
    { level_number:4,  small_blind:150,  big_blind:300,  ante:25, duration_minutes:10 },
    { level_number:5,  small_blind:200,  big_blind:400,  ante:50, duration_minutes:10 },
    { level_number:6,  small_blind:300,  big_blind:600,  ante:50, duration_minutes:10 },
    { level_number:7,  small_blind:500,  big_blind:1000, ante:100,duration_minutes:10 },
    { level_number:8,  small_blind:1000, big_blind:2000, ante:200,duration_minutes:10 },
  ],
  'Deep Stack': [
    { level_number:1,  small_blind:25,   big_blind:50,   ante:0,  duration_minutes:30 },
    { level_number:2,  small_blind:50,   big_blind:100,  ante:0,  duration_minutes:30 },
    { level_number:3,  small_blind:75,   big_blind:150,  ante:0,  duration_minutes:30 },
    { level_number:4,  small_blind:100,  big_blind:200,  ante:25, duration_minutes:30 },
    { level_number:5,  small_blind:150,  big_blind:300,  ante:25, duration_minutes:30 },
    { level_number:6,  small_blind:200,  big_blind:400,  ante:50, duration_minutes:30, is_break:true },
    { level_number:7,  small_blind:300,  big_blind:600,  ante:75, duration_minutes:30 },
    { level_number:8,  small_blind:400,  big_blind:800,  ante:100,duration_minutes:30 },
    { level_number:9,  small_blind:600,  big_blind:1200, ante:150,duration_minutes:30 },
    { level_number:10, small_blind:800,  big_blind:1600, ante:200,duration_minutes:30 },
    { level_number:11, small_blind:1000, big_blind:2000, ante:300,duration_minutes:30 },
    { level_number:12, small_blind:1500, big_blind:3000, ante:400,duration_minutes:30 },
  ],
};

// ── Prize Presets ─────────────────────────────────────────────────────────────
const PRIZE_PRESETS: Record<string, any[]> = {
  'Winner Takes All': [
    { position:1, percentage:100 },
  ],
  'Top 2': [
    { position:1, percentage:65 },
    { position:2, percentage:35 },
  ],
  'Top 3': [
    { position:1, percentage:50 },
    { position:2, percentage:30 },
    { position:3, percentage:20 },
  ],
  'Top 3 Equal': [
    { position:1, percentage:40 },
    { position:2, percentage:30 },
    { position:3, percentage:20 },
    { position:4, percentage:10 },
  ],
};

type BlindLevel = { level_number:number; small_blind:number; big_blind:number; ante:number; duration_minutes:number; is_break:boolean };
type PrizePos = { position:number; percentage:number };

export default function CreateTournamentPage() {
  const router = useRouter();

  useEffect(() => {
    if (!localStorage.getItem('poker_token')) router.push('/login');
  }, []);

  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState({
    name: '', buy_in: 20, rebuy_amount: 20,
    max_seats_per_table: 9, players_for_final_table: 9,
  });
  const [blinds, setBlinds] = useState<BlindLevel[]>(BLIND_PRESETS['Standard'].map(b => ({ ...b, is_break: b.is_break || false })));
  const [prizes, setPrizes] = useState<PrizePos[]>(PRIZE_PRESETS['Top 3']);
  const [selectedBlindPreset, setSelectedBlindPreset] = useState('Standard');
  const [selectedPrizePreset, setSelectedPrizePreset] = useState('Top 3');

  const totalPct = prizes.reduce((s, p) => s + p.percentage, 0);

  const applyBlindPreset = (name: string) => {
    setSelectedBlindPreset(name);
    setBlinds(BLIND_PRESETS[name].map(b => ({ ...b, is_break: b.is_break || false })));
  };

  const applyPrizePreset = (name: string) => {
    setSelectedPrizePreset(name);
    setPrizes(PRIZE_PRESETS[name]);
  };

  const addBlindLevel = () => {
    const last = blinds[blinds.length - 1];
    setBlinds([...blinds, {
      level_number: last ? last.level_number + 1 : 1,
      small_blind: last ? last.small_blind * 2 : 25,
      big_blind: last ? last.big_blind * 2 : 50,
      ante: last ? last.ante * 2 : 0,
      duration_minutes: last ? last.duration_minutes : 20,
      is_break: false,
    }]);
  };

  const updateBlind = (idx: number, key: keyof BlindLevel, value: any) => {
    setBlinds(prev => prev.map((b, i) => i === idx ? { ...b, [key]: value } : b));
  };

  const removeBlind = (idx: number) => setBlinds(prev => prev.filter((_, i) => i !== idx));

  const addPrize = () => {
    const last = prizes[prizes.length - 1];
    setPrizes([...prizes, { position: last ? last.position + 1 : 1, percentage: 0 }]);
  };

  const updatePrize = (idx: number, key: keyof PrizePos, value: number) => {
    setPrizes(prev => prev.map((p, i) => i === idx ? { ...p, [key]: value } : p));
  };

  const removePrize = (idx: number) => setPrizes(prev => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!info.name.trim()) { toast.error('Tournament name required'); return; }
    if (blinds.length === 0) { toast.error('Add at least one blind level'); return; }
    if (prizes.length === 0) { toast.error('Add at least one prize position'); return; }
    if (Math.abs(totalPct - 100) > 0.01) { toast.error(`Prize percentages must total 100% (currently ${totalPct.toFixed(1)}%)`); return; }
    setLoading(true);
    try {
      const { data } = await tournamentsAPI.create({ ...info, blind_levels: blinds, prize_positions: prizes });
      toast.success(`Tournament created! Code: ${data.code}`);
      router.push(`/manage/${data.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to create tournament');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-felt-900">
      <header className="border-b border-felt-600 px-6 py-4 flex items-center gap-4">
        <Link href="/dashboard" className="text-gray-400 hover:text-white">← Dashboard</Link>
        <h1 className="text-xl font-bold text-gold-400">New Tournament</h1>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Info */}
          <section className="card">
            <h2 className="text-lg font-bold text-gold-400 mb-4">Basic Info</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-gray-400 text-sm mb-1 block">Tournament Name *</label>
                <input
                  className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500 transition"
                  value={info.name}
                  onChange={e => setInfo({ ...info, name: e.target.value })}
                  placeholder="Friday Night Poker"
                  required
                />
              </div>
              {[
                { label:'Buy-in (€)', key:'buy_in', min:1 },
                { label:'Rebuy Amount (€)', key:'rebuy_amount', min:0 },
                { label:'Max Seats per Table', key:'max_seats_per_table', min:2, max:10 },
                { label:'Players for Final Table', key:'players_for_final_table', min:2, max:10 },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-gray-400 text-sm mb-1 block">{f.label}</label>
                  <input
                    type="number" min={f.min} max={f.max}
                    className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500 transition"
                    value={(info as any)[f.key]}
                    onChange={e => setInfo({ ...info, [f.key]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Blind Levels */}
          <section className="card">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-lg font-bold text-gold-400">Blind Levels</h2>
              <div className="flex gap-2 items-center flex-wrap">
                <span className="text-gray-400 text-sm">Preset:</span>
                {Object.keys(BLIND_PRESETS).map(name => (
                  <button key={name} type="button"
                    onClick={() => applyBlindPreset(name)}
                    className={`px-3 py-1 rounded text-xs font-semibold transition ${selectedBlindPreset === name ? 'bg-gold-500 text-black' : 'bg-felt-700 text-gray-300 hover:bg-felt-600'}`}>
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-400 border-b border-felt-600">
                    <th className="pb-2 text-left pr-2">Lvl</th>
                    <th className="pb-2 text-left pr-2">SB</th>
                    <th className="pb-2 text-left pr-2">BB</th>
                    <th className="pb-2 text-left pr-2">Ante</th>
                    <th className="pb-2 text-left pr-2">Min</th>
                    <th className="pb-2 text-left pr-2">Break</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody className="space-y-1">
                  {blinds.map((b, i) => (
                    <tr key={i} className={b.is_break ? 'bg-yellow-900/20' : ''}>
                      <td className="py-1 pr-2 text-gray-400">{b.level_number}</td>
                      {(['small_blind','big_blind','ante','duration_minutes'] as const).map(k => (
                        <td key={k} className="py-1 pr-2">
                          <input
                            type="number" min={0}
                            className="w-20 bg-felt-700 border border-felt-600 rounded px-2 py-1 text-white text-sm focus:outline-none focus:border-gold-500"
                            value={b[k]}
                            onChange={e => updateBlind(i, k, Number(e.target.value))}
                          />
                        </td>
                      ))}
                      <td className="py-1 pr-2">
                        <input type="checkbox" checked={b.is_break}
                          onChange={e => updateBlind(i, 'is_break', e.target.checked)}
                          className="w-4 h-4 accent-yellow-400"
                        />
                      </td>
                      <td>
                        <button type="button" onClick={() => removeBlind(i)} className="text-red-400 hover:text-red-300 px-2">✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" onClick={addBlindLevel} className="btn-ghost mt-3 text-sm px-3 py-1.5">+ Add Level</button>
          </section>

          {/* Prize Distribution */}
          <section className="card">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-lg font-bold text-gold-400">Prize Distribution</h2>
              <div className="flex gap-2 items-center flex-wrap">
                <span className="text-gray-400 text-sm">Preset:</span>
                {Object.keys(PRIZE_PRESETS).map(name => (
                  <button key={name} type="button"
                    onClick={() => applyPrizePreset(name)}
                    className={`px-3 py-1 rounded text-xs font-semibold transition ${selectedPrizePreset === name ? 'bg-gold-500 text-black' : 'bg-felt-700 text-gray-300 hover:bg-felt-600'}`}>
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {prizes.map((p, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-gray-400 w-16 text-sm">#{p.position}</span>
                  <input
                    type="number" min={0} max={100} step={0.1}
                    className="w-28 bg-felt-700 border border-felt-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-gold-500"
                    value={p.percentage}
                    onChange={e => updatePrize(i, 'percentage', Number(e.target.value))}
                  />
                  <span className="text-gray-400 text-sm">%</span>
                  <button type="button" onClick={() => removePrize(i)} className="text-red-400 hover:text-red-300">✕</button>
                </div>
              ))}
            </div>

            <div className={`mt-3 text-sm font-semibold ${Math.abs(totalPct - 100) < 0.01 ? 'text-green-400' : 'text-red-400'}`}>
              Total: {totalPct.toFixed(1)}% {Math.abs(totalPct - 100) < 0.01 ? '✓' : '(must be 100%)'}
            </div>
            <button type="button" onClick={addPrize} className="btn-ghost mt-3 text-sm px-3 py-1.5">+ Add Position</button>
          </section>

          <div className="flex gap-4">
            <button type="submit" className="btn-gold px-8 py-3 text-base" disabled={loading}>
              {loading ? 'Creating...' : 'Create Tournament'}
            </button>
            <Link href="/dashboard" className="btn-ghost px-6 py-3">Cancel</Link>
          </div>
        </form>
      </main>
    </div>
  );
}
