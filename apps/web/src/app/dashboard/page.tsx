'use client';

import {
  getHeroById,
  type AuthUser,
  type DraftRoomState,
  type UserDashboardStats,
} from '@draft-arena/shared';
import { ExternalLink, Plus, Trash2, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HeroBadge } from '@/components/HeroBadge';
import { DashboardSkeleton } from '@/components/Skeleton';
import { deleteSavedDraft, getDashboard } from '@/lib/api';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState<UserDashboardStats | null>(null);
  const [drafts, setDrafts] = useState<DraftRoomState[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(
    null,
  );
  const [deletingCode, setDeletingCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDashboard()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setStats(res.stats);
        setDrafts(res.drafts);
      })
      .catch(() => {
        if (active) router.push('/login');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleDelete(code: string) {
    setDeletingCode(code);
    try {
      await deleteSavedDraft(code);
      const fresh = await getDashboard();
      setStats(fresh.stats);
      setDrafts(fresh.drafts);
      setConfirmDeleteCode(null);
    } finally {
      setDeletingCode(null);
    }
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!user || !stats) return null;

  const topPickedHero = stats.favoritePickedHeroes[0]
    ? getHeroById(stats.favoritePickedHeroes[0].heroId)
    : undefined;

  return (
    <div className="space-y-5">
      {/* Unified Captain Dossier + Attached 4-Col Telemetry Rail */}
      <section className="broadcast-panel overflow-hidden rounded-[6px] divide-y divide-white/[0.09]">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-[4px] border border-[#2E7CF6]/45 bg-[#2E7CF6]/12 text-[#7BB2FF]">
              <User className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#F4F6FA]">
                  {user.username}
                </h1>
                <span className="rounded-[3px] border border-[#E5A93C]/45 bg-[#E5A93C]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#F2C05E]">
                  {user.rankTier}
                </span>
                <span className="rounded-[3px] border border-[#2E7CF6]/45 bg-[#2E7CF6]/12 px-2 py-0.5 font-mono text-xs text-[#7BB2FF]">
                  Main: {user.favoriteLane}
                </span>
              </div>
              <p className="text-xs text-[#B4BAC6]">{user.email}</p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-[4px] bg-[#2E7CF6] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Draft Room
          </Link>
        </div>

        {/* Hairline-divided Telemetry Rail */}
        <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.09] bg-[#0B0D11]/60 lg:grid-cols-4 lg:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-[#B4BAC6]">Total Drafts</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#F4F6FA] tabular-nums">
              {stats.totalDrafts}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-[#B4BAC6]">Completed</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#2ECC71] tabular-nums">
              {stats.completedDrafts}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-[#B4BAC6]">Avg Draft Edge</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#F2C05E] tabular-nums">
              {stats.avgBlueAdvantage >= 0 ? '+' : ''}
              {stats.avgBlueAdvantage}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-[#B4BAC6]">Most Picked</p>
            <p className="mt-1 truncate font-display text-2xl font-bold text-[#F4F6FA]">
              {topPickedHero ? topPickedHero.name : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Unified 2-Column Hero Pool Ledger */}
      <section className="broadcast-panel grid grid-cols-1 overflow-hidden rounded-[6px] divide-y divide-white/[0.09] md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="space-y-3 p-5">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#7BB2FF]">
            Top Picked Heroes in Your Drafts
          </h2>
          {stats.favoritePickedHeroes.length === 0 ? (
            <p className="text-xs text-[#B4BAC6]">
              Complete picks inside a draft room to populate your hero pool stats.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {stats.favoritePickedHeroes.map((item) => {
                const hero = getHeroById(item.heroId);
                if (!hero) return null;
                return (
                  <Link
                    key={item.heroId}
                    href={`/heroes?hero=${hero.id}`}
                    className="flex items-center gap-2 rounded-[4px] border border-white/[0.09] bg-[#0B0D11] px-2.5 py-1.5 transition-colors duration-150 hover:border-white/[0.22] hover:bg-[#1A1E27]"
                  >
                    <HeroBadge hero={hero} size="xs" priority />
                    <span className="text-xs font-bold text-[#F4F6FA]">
                      {hero.name}
                    </span>
                    <span className="rounded-[2px] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[10px] text-[#7BB2FF] tabular-nums">
                      ×{item.count}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3 p-5">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#FF8A8E]">
            Most Banned Heroes in Your Drafts
          </h2>
          {stats.favoriteBannedHeroes.length === 0 ? (
            <p className="text-xs text-[#B4BAC6]">
              No banned heroes recorded yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {stats.favoriteBannedHeroes.map((item) => {
                const hero = getHeroById(item.heroId);
                if (!hero) return null;
                return (
                  <Link
                    key={item.heroId}
                    href={`/heroes?hero=${hero.id}`}
                    className="flex items-center gap-2 rounded-[4px] border border-white/[0.09] bg-[#0B0D11] px-2.5 py-1.5 transition-colors duration-150 hover:border-white/[0.22] hover:bg-[#1A1E27]"
                  >
                    <HeroBadge hero={hero} size="xs" banned priority />
                    <span className="text-xs font-bold text-[#F4F6FA]">
                      {hero.name}
                    </span>
                    <span className="rounded-[2px] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[10px] text-[#FF8A8E] tabular-nums">
                      ×{item.count}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Saved Drafts History Ledger */}
      <section className="broadcast-panel overflow-hidden rounded-[6px]">
        <div className="flex items-center justify-between border-b border-white/[0.09] px-5 py-3.5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F4F6FA]">
            Your Saved Draft History
          </h2>
          <span className="font-mono text-xs text-[#B4BAC6] tabular-nums">
            {drafts.length} saved rooms
          </span>
        </div>

        {drafts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#B4BAC6]">
            You haven&apos;t created any drafts while signed in yet. Click{' '}
            <strong className="text-[#F4F6FA]">New Draft Room</strong> above to start.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {drafts.map((draft) => {
              const isConfirming = confirmDeleteCode === draft.code;
              return (
                <div
                  key={draft.code}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-[#1A1E27] md:flex-row md:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[3px] border border-white/[0.1] bg-[#0B0D11] px-2 py-0.5 font-mono text-xs font-bold text-[#E5A93C] tabular-nums">
                        #{draft.code}
                      </span>
                      <span className="font-display text-base font-bold text-[#7BB2FF]">
                        {draft.blueTeamName}
                      </span>
                      <span className="text-xs text-[#8B92A0]">vs</span>
                      <span className="font-display text-base font-bold text-[#FF8A8E]">
                        {draft.redTeamName}
                      </span>
                      <span
                        className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] uppercase ${
                          draft.status === 'completed'
                            ? 'bg-[#2ECC71]/15 text-[#2ECC71]'
                            : 'bg-[#E5A93C]/15 text-[#F2C05E]'
                        }`}
                      >
                        {draft.status}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-[#B4BAC6]">
                        {draft.controlMode}{' '}
                        {draft.mode === 'tournament_10ban' ? '10-BAN' : '6-BAN'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1">
                        {draft.bluePicks.map((id, i) => {
                          const hero = getHeroById(id);
                          return hero ? (
                            <HeroBadge key={`db-b-${i}`} hero={hero} size="xs" />
                          ) : null;
                        })}
                      </div>
                      <div className="flex items-center gap-1">
                        {draft.redPicks.map((id, i) => {
                          const hero = getHeroById(id);
                          return hero ? (
                            <HeroBadge key={`db-r-${i}`} hero={hero} size="xs" />
                          ) : null;
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/room/${draft.code}`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-[4px] border border-white/[0.12] bg-[#0B0D11] px-3 py-1.5 text-xs font-semibold text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.24]"
                    >
                      Enter Room
                    </Link>
                    <Link
                      href={`/draft/${draft.code}`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-[4px] border border-[#2E7CF6]/45 bg-[#2E7CF6]/12 px-3 py-1.5 text-xs font-semibold text-[#7BB2FF] transition-colors duration-150 hover:bg-[#2E7CF6]/20"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Verdict
                    </Link>
                    {isConfirming ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingCode === draft.code}
                          onClick={() => void handleDelete(draft.code)}
                          className="inline-flex min-h-[34px] items-center rounded-[4px] border border-[#E5484D] bg-[#E5484D] px-2.5 py-1.5 text-xs font-bold text-white transition-colors duration-150 hover:bg-[#EE565B] disabled:opacity-50"
                        >
                          {deletingCode === draft.code
                            ? 'Deleting...'
                            : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingCode === draft.code}
                          onClick={() => setConfirmDeleteCode(null)}
                          className="inline-flex min-h-[34px] items-center rounded-[4px] border border-white/[0.12] bg-[#0B0D11] px-2.5 py-1.5 text-xs font-medium text-[#B4BAC6] hover:text-[#F4F6FA]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCode(draft.code)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/10 px-2.5 py-1.5 text-xs font-semibold text-[#FF8A8E] transition-colors duration-150 hover:bg-[#E5484D]/20 active:scale-[0.98]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
