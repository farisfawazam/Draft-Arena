'use client';

import { ALL_LANES, type Lane } from '@draft-arena/shared';
import { Eye, EyeOff, LogIn, Shield, UserPlus } from 'lucide-react';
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
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="mx-auto max-w-[440px] py-8">
      <div className="broadcast-panel space-y-5 rounded-[6px] p-6">
        <div className="flex items-center justify-between border-b border-white/[0.09] pb-3.5">
          <div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F4F6FA]">
              {mode === 'login' ? 'Captain Sign In' : 'Create Captain Account'}
            </h1>
            <p className="text-xs text-[#B4BAC6]">
              Save drafts, track favorite heroes, and review personal analytics.
            </p>
          </div>
          <Shield className="h-5 w-5 text-[#7BB2FF]" aria-hidden="true" />
        </div>

        {/* Unified Segmented Tab Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-[4px] border border-white/[0.08] bg-[#0B0D11] p-1">
          <button
            type="button"
            aria-pressed={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[3px] py-2 text-xs font-bold uppercase tracking-wider transition-colors duration-150 ${
              mode === 'login'
                ? 'bg-[#1A1E27] text-[#F4F6FA] ring-1 ring-[#E5A93C]/70'
                : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
            }`}
          >
            <LogIn className="h-3.5 w-3.5 text-[#7BB2FF]" aria-hidden="true" />{' '}
            Sign In
          </button>
          <button
            type="button"
            aria-pressed={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[3px] py-2 text-xs font-bold uppercase tracking-wider transition-colors duration-150 ${
              mode === 'register'
                ? 'bg-[#1A1E27] text-[#F4F6FA] ring-1 ring-[#E5A93C]/70'
                : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />{' '}
            Create Account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/12 px-3 py-2 text-xs text-[#FF8A8E]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="block text-xs font-semibold text-[#B4BAC6]"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. KairiID"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#2E7CF6] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#B4BAC6]"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="captain@squad.gg"
              className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#2E7CF6] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#B4BAC6]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] py-2 pl-3 pr-10 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#2E7CF6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[3px] p-1 text-[#8B92A0] transition-colors hover:text-[#F4F6FA]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-lane"
                  className="block text-xs font-semibold text-[#B4BAC6]"
                >
                  Main Lane
                </label>
                <select
                  id="auth-lane"
                  value={favoriteLane}
                  onChange={(e) => setFavoriteLane(e.target.value as Lane)}
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-2.5 py-2 text-sm text-[#F4F6FA] focus:border-[#2E7CF6] focus:outline-none"
                >
                  {ALL_LANES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-rank"
                  className="block text-xs font-semibold text-[#B4BAC6]"
                >
                  Current Rank
                </label>
                <select
                  id="auth-rank"
                  value={rankTier}
                  onChange={(e) => setRankTier(e.target.value)}
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-2.5 py-2 text-sm text-[#F4F6FA] focus:border-[#2E7CF6] focus:outline-none"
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
            className="min-h-[42px] w-full rounded-[4px] bg-[#2E7CF6] py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors duration-150 hover:bg-[#3B87FF] active:scale-[0.98] disabled:opacity-60"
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
