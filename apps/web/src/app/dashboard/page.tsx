'use client';

import {
  getHeroById,
  type AuthUser,
  type DraftRoomState,
  type UserDashboardStats,
} from '@draft-arena/shared';
import {
  Award,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Plus,
  Swords,
  Trash2,
  User,
} from 'lucide-react';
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
      <div className="esports-panel rounded-2xl p-12 text-center text-slate-300">
        Loading Captain Dashboard...
      </div>
    );
  }

  if (!user || !stats) return null;

  const topPickedHero = stats.favoritePickedHeroes[0]
    ? getHeroById(stats.favoritePickedHeroes[0].heroId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Captain Profile Banner */}
      <section className="esports-panel flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-blueGlow/40 bg-blueTeam/15 text-blueGlow">
            <User className="h-7 w-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
                {user.username}
              </h1>
              <span className="rounded border border-goldAccent/40 bg-goldAccent/15 px-2 py-0.5 font-mono text-xs font-semibold text-goldAccent">
                {user.rankTier}
              </span>
              <span className="rounded border border-blueGlow/40 bg-blueTeam/15 px-2 py-0.5 font-mono text-xs text-blueGlow">
                Main: {user.favoriteLane}
              </span>
            </div>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blueTeam to-sky-500 px-5 py-2.5 font-display text-base font-bold uppercase tracking-wider text-white hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          New Draft Room
        </Link>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="esports-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono uppercase">Total Drafts</span>
            <Swords className="h-4 w-4 text-blueGlow" />
          </div>
          <p className="font-display text-3xl font-bold text-white">
            {stats.totalDrafts}
          </p>
        </div>

        <div className="esports-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono uppercase">Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-display text-3xl font-bold text-emerald-300">
            {stats.completedDrafts}
          </p>
        </div>

        <div className="esports-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono uppercase">Avg Draft Edge</span>
            <BarChart3 className="h-4 w-4 text-goldAccent" />
          </div>
          <p className="font-display text-3xl font-bold text-goldAccent">
            {stats.avgBlueAdvantage >= 0 ? '+' : ''}
            {stats.avgBlueAdvantage}
          </p>
        </div>

        <div className="esports-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono uppercase">Most Picked</span>
            <Award className="h-4 w-4 text-rose-400" />
          </div>
          <p className="truncate font-display text-2xl font-bold text-white">
            {topPickedHero ? topPickedHero.name : '—'}
          </p>
        </div>
      </section>

      {/* Favorite Picked & Banned Heroes */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="esports-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-blueGlow">
            Top Picked Heroes in Your Drafts
          </h2>
          {stats.favoritePickedHeroes.length === 0 ? (
            <p className="text-xs text-slate-400">
              Complete picks inside a draft room to populate your hero pool
              stats.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {stats.favoritePickedHeroes.map((item) => {
                const hero = getHeroById(item.heroId);
                if (!hero) return null;
                return (
                  <div
                    key={item.heroId}
                    className="flex items-center gap-2 rounded-lg border border-borderline bg-obsidian/70 px-2.5 py-1.5"
                  >
                    <HeroBadge hero={hero} size="xs" priority />
                    <span className="font-display text-sm font-bold text-white">
                      {hero.name}
                    </span>
                    <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-blueGlow">
                      ×{item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="esports-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-redGlow">
            Most Banned Heroes in Your Drafts
          </h2>
          {stats.favoriteBannedHeroes.length === 0 ? (
            <p className="text-xs text-slate-400">
              No banned heroes recorded yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {stats.favoriteBannedHeroes.map((item) => {
                const hero = getHeroById(item.heroId);
                if (!hero) return null;
                return (
                  <div
                    key={item.heroId}
                    className="flex items-center gap-2 rounded-lg border border-borderline bg-obsidian/70 px-2.5 py-1.5"
                  >
                    <HeroBadge hero={hero} size="xs" banned priority />
                    <span className="font-display text-sm font-bold text-white">
                      {hero.name}
                    </span>
                    <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-redGlow">
                      ×{item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Saved Drafts History */}
      <section className="esports-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-borderline pb-3">
          <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
            Your Saved Draft History
          </h2>
          <span className="font-mono text-xs text-slate-400">
            {drafts.length} saved rooms
          </span>
        </div>

        {drafts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-borderline bg-obsidian/40 p-8 text-center text-sm text-slate-400">
            You haven&apos;t created any drafts while signed in yet. Click{' '}
            <strong>New Draft Room</strong> above to start!
          </div>
        ) : (
          <div className="space-y-3">
            {drafts.map((draft) => (
              <div
                key={draft.code}
                className="flex flex-col justify-between gap-3 rounded-xl border border-borderline bg-obsidian/70 p-4 md:flex-row md:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-elevated px-2 py-0.5 font-mono text-xs font-bold text-goldAccent">
                      #{draft.code}
                    </span>
                    <span className="font-display text-base font-bold text-blueGlow">
                      {draft.blueTeamName}
                    </span>
                    <span className="text-xs text-slate-500">vs</span>
                    <span className="font-display text-base font-bold text-redGlow">
                      {draft.redTeamName}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${
                        draft.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {draft.status}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-slate-400">
                      {draft.controlMode} •{' '}
                      {draft.mode === 'tournament_10ban' ? '10-BAN' : '6-BAN'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex -space-x-1">
                      {draft.bluePicks.map((id, i) => {
                        const hero = getHeroById(id);
                        return hero ? (
                          <HeroBadge key={`db-b-${i}`} hero={hero} size="xs" />
                        ) : null;
                      })}
                    </div>
                    <div className="flex -space-x-1">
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
                    className="inline-flex items-center gap-1 rounded-lg border border-borderline bg-elevated px-3 py-1.5 text-xs font-semibold text-white hover:border-slate-500"
                  >
                    Enter Room
                  </Link>
                  <Link
                    href={`/draft/${draft.code}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-blueGlow/40 bg-blueTeam/15 px-3 py-1.5 text-xs font-semibold text-blueGlow hover:bg-blueTeam/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Verdict
                  </Link>
                  <button
                    type="button"
                    disabled={deletingCode === draft.code}
                    onClick={() => void handleDelete(draft.code)}
                    className="inline-flex items-center gap-1 rounded-lg border border-redTeam/40 bg-redTeam/10 px-2.5 py-1.5 text-xs font-semibold text-redGlow hover:bg-redTeam/20 disabled:opacity-50"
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
