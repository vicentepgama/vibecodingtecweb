'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { authAPI } from '@/lib/api';
import Link from 'next/link';

export default function RegisterPage() {
  const [form, setForm] = useState({ email: '', name: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await authAPI.register({ email: form.email, name: form.name, password: form.password });
      toast.success('Account created! Please login.');
      router.push('/login');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Registration failed');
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
        <h2 className="text-xl font-bold text-gold-400 mb-6 text-center">Create Organizer Account</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { label: 'Full Name', key: 'name', type: 'text' },
            { label: 'Email', key: 'email', type: 'email' },
            { label: 'Password', key: 'password', type: 'password' },
            { label: 'Confirm Password', key: 'confirm', type: 'password' },
          ].map((f) => (
            <div key={f.key}>
              <label className="text-gray-400 text-sm mb-1 block">{f.label}</label>
              <input
                type={f.type}
                className="w-full bg-felt-700 border border-felt-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-gold-500 transition"
                value={(form as any)[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                required
              />
            </div>
          ))}
          <button className="btn-gold w-full py-3" disabled={loading}>
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>
        <p className="text-center text-gray-400 text-sm mt-4">
          Already have an account?{' '}
          <Link href="/login" className="text-gold-400 hover:underline">Login</Link>
        </p>
      </div>
    </div>
  );
}
