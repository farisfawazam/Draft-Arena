'use client';

import { ALL_LANES, type Lane } from '@draft-arena/shared';
import { LogIn, Shield, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loginUser, registerUser } from '@/lib/api';

const RANK_OPTIONS = [
  'Epic',
  'Legend',
  'Mythic',
  'Mythical Honor',
  'Mythical Glory',
  'Mythical Immortal',
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [favoriteLane, setFavoriteLane] = useState<Lane>('Mid');
  const [rankTier, setRankTier] = useState('Mythical Glory');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginUser({ email, password });
      } else {
        await registerUser({
          username,
          email,
          password,
          favoriteLane,
          rankTier,
        });
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[420px] py-8">
      <div className="space-y-5 rounded-[6px] border border-white/[0.08] bg-[#14161A] p-6">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
              {mode === 'login' ? 'Captain Sign In' : 'Create Captain Account'}
            </h1>
            <p className="text-xs text-[#A1A7B3]">
              Save drafts, track favorite heroes, and review personal analytics.
            </p>
          </div>
          <Shield className="h-5 w-5 text-[#7BB2FF]" />
        </div>

        {/* Segmented Tab Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[3px] py-2 font-display text-sm font-bold uppercase transition-colors duration-150 ${
              mode === 'login'
                ? 'bg-[#2E7CF6] text-white'
                : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
            }`}
          >
            <LogIn className="h-4 w-4" /> Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[3px] py-2 font-display text-sm font-bold uppercase transition-colors duration-150 ${
              mode === 'register'
                ? 'bg-[#E5A93C] text-[#0D0E10]'
                : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
            }`}
          >
            <UserPlus className="h-4 w-4" /> Create Account
          </button>
        </div>

        {error && (
          <div className="rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/10 px-3 py-2 text-xs text-[#FF8A8E]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">
                Username
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. KairiID"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-3 py-2 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#2E7CF6] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="captain@squad.gg"
              className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-3 py-2 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#2E7CF6] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-3 py-2 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#2E7CF6] focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A1A7B3]">
                  Main Lane
                </label>
                <select
                  value={favoriteLane}
                  onChange={(e) => setFavoriteLane(e.target.value as Lane)}
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-2.5 py-2 text-sm text-[#F3F4F6] focus:border-[#2E7CF6] focus:outline-none"
                >
                  {ALL_LANES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A1A7B3]">
                  Current Rank
                </label>
                <select
                  value={rankTier}
                  onChange={(e) => setRankTier(e.target.value)}
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-2.5 py-2 text-sm text-[#F3F4F6] focus:border-[#2E7CF6] focus:outline-none"
                >
                  {RANK_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-[4px] bg-[#2E7CF6] py-2.5 font-display text-base font-bold uppercase tracking-wider text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98] disabled:opacity-60"
          >
            {submitting
              ? 'Authenticating...'
              : mode === 'login'
                ? 'Sign In to Dashboard'
                : 'Register & Open Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
