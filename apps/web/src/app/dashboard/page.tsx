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
import { deleteSavedDraft, getDashboard } from '@/lib/api';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState<UserDashboardStats | null>(null);
  const [drafts, setDrafts] = useState<DraftRoomState[]>([]);
  const [loading, setLoading] = useState(true);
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
    } finally {
      setDeletingCode(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[6px] border border-white/[0.08] bg-[#14161A] p-12 text-center text-[#A1A7B3]">
        Loading Captain Dashboard...
      </div>
    );
  }

  if (!user || !stats) return null;

  const topPickedHero = stats.favoritePickedHeroes[0]
    ? getHeroById(stats.favoritePickedHeroes[0].heroId)
    : undefined;

  return (
    <div className="space-y-5">
      {/* Unified Captain Dossier + Attached 4-Col Telemetry Rail */}
      <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A] divide-y divide-white/[0.08]">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-[4px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/12 text-[#7BB2FF]">
              <User className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#F3F4F6]">
                  {user.username}
                </h1>
                <span className="rounded-[3px] border border-[#E5A93C]/40 bg-[#E5A93C]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#E5A93C]">
                  {user.rankTier}
                </span>
                <span className="rounded-[3px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/12 px-2 py-0.5 font-mono text-xs text-[#7BB2FF]">
                  Main: {user.favoriteLane}
                </span>
              </div>
              <p className="text-xs text-[#A1A7B3]">{user.email}</p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[4px] bg-[#2E7CF6] px-5 py-2.5 font-display text-base font-bold uppercase tracking-wider text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            New Draft Room
          </Link>
        </div>

        {/* Hairline-divided Telemetry Rail */}
        <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.08] bg-[#0D0E10]/50 lg:grid-cols-4 lg:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-[#A1A7B3]">Total Drafts</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#F3F4F6] tabular-nums">
              {stats.totalDrafts}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-[#A1A7B3]">Completed</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#34C77B] tabular-nums">
              {stats.completedDrafts}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-[#A1A7B3]">Avg Draft Edge</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#E5A93C] tabular-nums">
              {stats.avgBlueAdvantage >= 0 ? '+' : ''}
              {stats.avgBlueAdvantage}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-[#A1A7B3]">Most Picked</p>
            <p className="mt-1 truncate font-display text-2xl font-bold text-[#F3F4F6]">
              {topPickedHero ? topPickedHero.name : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Unified 2-Column Hero Pool Ledger */}
      <section className="grid grid-cols-1 overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A] divide-y divide-white/[0.08] md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="space-y-3 p-5">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#7BB2FF]">
            Top Picked Heroes in Your Drafts
          </h2>
          {stats.favoritePickedHeroes.length === 0 ? (
            <p className="text-xs text-[#A1A7B3]">
              Complete picks inside a draft room to populate your hero pool stats.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {stats.favoritePickedHeroes.map((item) => {
                const hero = getHeroById(item.heroId);
                if (!hero) return null;
                return (
                  <div
                    key={item.heroId}
                    className="flex items-center gap-2 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] px-2.5 py-1.5"
                  >
                    <HeroBadge hero={hero} size="xs" priority />
                    <span className="font-display text-sm font-bold text-[#F3F4F6]">
                      {hero.name}
                    </span>
                    <span className="rounded-[2px] bg-[#1B1E24] px-1.5 py-0.5 font-mono text-[10px] text-[#7BB2FF] tabular-nums">
                      ×{item.count}
                    </span>
                  </div>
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
            <p className="text-xs text-[#A1A7B3]">
              No banned heroes recorded yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {stats.favoriteBannedHeroes.map((item) => {
                const hero = getHeroById(item.heroId);
                if (!hero) return null;
                return (
                  <div
                    key={item.heroId}
                    className="flex items-center gap-2 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] px-2.5 py-1.5"
                  >
                    <HeroBadge hero={hero} size="xs" banned priority />
                    <span className="font-display text-sm font-bold text-[#F3F4F6]">
                      {hero.name}
                    </span>
                    <span className="rounded-[2px] bg-[#1B1E24] px-1.5 py-0.5 font-mono text-[10px] text-[#FF8A8E] tabular-nums">
                      ×{item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Saved Drafts History Ledger */}
      <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F3F4F6]">
            Your Saved Draft History
          </h2>
          <span className="font-mono text-xs text-[#A1A7B3] tabular-nums">
            {drafts.length} saved rooms
          </span>
        </div>

        {drafts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A7B3]">
            You haven&apos;t created any drafts while signed in yet. Click{' '}
            <strong className="text-[#F3F4F6]">New Draft Room</strong> above to start.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {drafts.map((draft) => (
              <div
                key={draft.code}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-[#1B1E24] md:flex-row md:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[3px] border border-white/[0.1] bg-[#0D0E10] px-2 py-0.5 font-mono text-xs font-bold text-[#E5A93C] tabular-nums">
                      #{draft.code}
                    </span>
                    <span className="font-display text-base font-bold text-[#7BB2FF]">
                      {draft.blueTeamName}
                    </span>
                    <span className="text-xs text-[#6E7480]">vs</span>
                    <span className="font-display text-base font-bold text-[#FF8A8E]">
                      {draft.redTeamName}
                    </span>
                    <span
                      className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] uppercase ${
                        draft.status === 'completed'
                          ? 'bg-[#34C77B]/15 text-[#34C77B]'
                          : 'bg-[#E5A93C]/15 text-[#E5A93C]'
                      }`}
                    >
                      {draft.status}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#A1A7B3]">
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
                    className="inline-flex items-center gap-1 rounded-[4px] border border-white/[0.12] bg-[#0D0E10] px-3 py-1.5 text-xs font-semibold text-[#F3F4F6] transition-colors duration-150 hover:border-white/[0.24]"
                  >
                    Enter Room
                  </Link>
                  <Link
                    href={`/draft/${draft.code}`}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/12 px-3 py-1.5 text-xs font-semibold text-[#7BB2FF] transition-colors duration-150 hover:bg-[#2E7CF6]/20"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Verdict
                  </Link>
                  <button
                    type="button"
                    disabled={deletingCode === draft.code}
                    onClick={() => void handleDelete(draft.code)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/10 px-2.5 py-1.5 text-xs font-semibold text-[#FF8A8E] transition-colors duration-150 hover:bg-[#E5484D]/20 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
