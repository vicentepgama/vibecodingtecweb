'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { authAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import Link from 'next/link';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await authAPI.login(form);
      setAuth(data.organizer, data.access_token);
      toast.success(`Welcome back, ${data.organizer.name}!`);
      router.push('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Invalid credentials');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-felt-900 px-4">
      <div className="mb-8 text-center">
        <div className="text-5xl mb-2">♠️</div>
        <h1 className="text-3xl font-black text-gold-400">POKER MANAGER</h1>
      </div>

      <div className="card w-full max-w-sm gold-glow">
        <h2 className="text-xl font-bold text-gold-400 mb-6 text-center">Organizer Login</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-gray-400 text-sm mb-1 block">Email</label>
            <input
              type="email"
              className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500 transition"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="text-gray-400 text-sm mb-1 block">Password</label>
            <input
              type="password"
              className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500 transition"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <button className="btn-gold w-full py-3" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
        <p className="text-center text-gray-400 text-sm mt-4">
          No account?{' '}
          <Link href="/register" className="text-gold-400 hover:underline">Register here</Link>
        </p>
        <p className="text-center mt-2">
          <Link href="/" className="text-gray-500 text-sm hover:text-gray-300">← Back to join</Link>
        </p>
      </div>
    </div>
  );
}
