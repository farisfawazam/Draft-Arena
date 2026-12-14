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
    <div className="mx-auto max-w-md py-6">
      <div className="esports-panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-borderline pb-3">
          <div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              {mode === 'login' ? 'Captain Sign In' : 'Create Captain Account'}
            </h1>
            <p className="text-xs text-slate-400">
              Save drafts, track favorite heroes, and review personal analytics.
            </p>
          </div>
          <Shield className="h-5 w-5 text-blueGlow" />
        </div>

        {/* Tab Toggle */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-borderline bg-obsidian p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-display text-sm font-bold uppercase transition ${
              mode === 'login'
                ? 'bg-blueTeam text-white'
                : 'text-slate-400 hover:text-white'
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
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-display text-sm font-bold uppercase transition ${
              mode === 'register'
                ? 'bg-goldAccent text-obsidian'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserPlus className="h-4 w-4" /> Create Account
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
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
                className="w-full rounded-lg border border-borderline bg-obsidian px-3 py-2 text-sm text-white focus:border-blueGlow focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="captain@squad.gg"
              className="w-full rounded-lg border border-borderline bg-obsidian px-3 py-2 text-sm text-white focus:border-blueGlow focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-borderline bg-obsidian px-3 py-2 text-sm text-white focus:border-blueGlow focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
                  Main Lane
                </label>
                <select
                  value={favoriteLane}
                  onChange={(e) => setFavoriteLane(e.target.value as Lane)}
                  className="w-full rounded-lg border border-borderline bg-obsidian px-2.5 py-2 text-sm text-white focus:border-blueGlow focus:outline-none"
                >
                  {ALL_LANES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
                  Current Rank
                </label>
                <select
                  value={rankTier}
                  onChange={(e) => setRankTier(e.target.value)}
                  className="w-full rounded-lg border border-borderline bg-obsidian px-2.5 py-2 text-sm text-white focus:border-blueGlow focus:outline-none"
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
            className="w-full rounded-xl bg-gradient-to-r from-blueTeam to-sky-500 py-2.5 font-display text-base font-bold uppercase tracking-wider text-white transition hover:brightness-110 disabled:opacity-60"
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
