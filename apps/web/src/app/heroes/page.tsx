'use client';

import {
  ALL_LANES,
  getHeroById,
  HEROES,
  META_SNAPSHOT_INFO,
  searchHeroes,
  type Hero,
  type HeroRole,
  type HeroSortBy,
  type Lane,
  type MetaSnapshotInfo,
  type MetaTier,
} from '@draft-arena/shared';
import {
  BookOpen,
  Flame,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { HeroBadge } from '@/components/HeroBadge';
import { fetchHeroesSnapshot, triggerMetaSync } from '@/lib/api';

const ROLES: (HeroRole | 'ALL')[] = [
  'ALL',
  'Tank',
  'Fighter',
  'Assassin',
  'Mage',
  'Marksman',
  'Support',
];

const TIERS: (MetaTier | 'ALL')[] = ['ALL', 'S+', 'S', 'A', 'B', 'C'];

const SORT_OPTIONS: { value: HeroSortBy; label: string }[] = [
  { value: 'meta', label: 'Meta Tier' },
  { value: 'banRate', label: 'Ban Rate' },
  { value: 'winRate', label: 'Win Rate' },
  { value: 'pickRate', label: 'Pick Rate' },
  { value: 'name', label: 'A–Z' },
];

const TIER_BADGE_CLASS: Record<MetaTier, string> = {
  'S+': 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  S: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  A: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  B: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
  C: 'border-zinc-700 bg-zinc-800/70 text-zinc-400',
};

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between font-mono text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="text-white">{value}/10</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blueTeam to-blueGlow"
          style={{ width: `${value * 10}%` }}
        />
      </div>
    </div>
  );
}

export default function HeroesPage() {
  const [catalogHeroes, setCatalogHeroes] = useState<Hero[]>(HEROES);
  const [metaSnapshot, setMetaSnapshot] =
    useState<MetaSnapshotInfo>(META_SNAPSHOT_INFO);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [lane, setLane] = useState<Lane | 'ALL'>('ALL');
  const [role, setRole] = useState<HeroRole | 'ALL'>('ALL');
  const [tier, setTier] = useState<MetaTier | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<HeroSortBy>('meta');
  const [selectedHero, setSelectedHero] = useState<Hero>(HEROES[0]!);

  useEffect(() => {
    let active = true;
    fetchHeroesSnapshot()
      .then((res) => {
        if (!active) return;
        setCatalogHeroes(res.heroes);
        setMetaSnapshot(res.metaSnapshot);
        if (res.heroes[0]) {
          setSelectedHero((prev) => {
            const matched = res.heroes.find((h) => h.id === prev.id);
            return matched ?? res.heroes[0]!;
          });
        }
      })
      .catch(() => {
        // Fallback silently to bundled HEROES snapshot if server is offline
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSyncLiveMeta() {
    setSyncing(true);
    setSyncNotice(null);
    try {
      const result = await triggerMetaSync();
      if (result.synced) {
        const fresh = await fetchHeroesSnapshot();
        setCatalogHeroes(fresh.heroes);
        setMetaSnapshot(fresh.metaSnapshot);
        setSelectedHero((prev) => {
          const matched = fresh.heroes.find((h) => h.id === prev.id);
          return matched ?? fresh.heroes[0] ?? prev;
        });
        setSyncNotice(
          `Synced Patch ${fresh.metaSnapshot.patchVersion} (${fresh.heroes.length} heroes)`,
        );
      } else {
        setSyncNotice(
          result.status.lastError
            ? `Sync failed: ${result.status.lastError}`
            : 'Sync already in progress.',
        );
      }
    } catch (err) {
      setSyncNotice(
        err instanceof Error ? err.message : 'Unable to reach meta sync API.',
      );
    } finally {
      setSyncing(false);
    }
  }

  const filteredHeroes = useMemo(
    () =>
      searchHeroes({
        q: query,
        lane,
        role,
        tier,
        sortBy,
        sourceHeroes: catalogHeroes,
      }),
    [query, lane, role, tier, sortBy, catalogHeroes],
  );

  return (
    <div className="space-y-6">
      <div className="esports-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider text-blueGlow">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4" />
                Live Meta Roster ({catalogHeroes.length} Heroes)
              </span>
              <span className="rounded border border-goldAccent/30 bg-goldAccent/10 px-2 py-0.5 text-[11px] text-goldAccent">
                Patch {metaSnapshot.patchVersion} • {metaSnapshot.rankScope}
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
              MLBB Tier List & Counter Encyclopedia
            </h1>
            {syncNotice && (
              <p className="font-mono text-xs text-emerald-300">{syncNotice}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncLiveMeta()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blueGlow/40 bg-blueTeam/15 px-3 py-2 font-mono text-xs font-semibold text-blueGlow transition hover:bg-blueTeam/25 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              {syncing ? 'Syncing...' : 'Sync Live Meta'}
            </button>

            <div className="relative w-full md:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search hero name or title..."
                className="w-full rounded-lg border border-borderline bg-obsidian py-2 pl-9 pr-3 text-sm text-white focus:border-blueGlow focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Lane + Role Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLane('ALL')}
            className={`rounded-md px-2.5 py-1 font-mono text-xs transition ${
              lane === 'ALL'
                ? 'bg-blueTeam text-white'
                : 'bg-obsidian text-slate-400 hover:text-white'
            }`}
          >
            All Lanes
          </button>
          {ALL_LANES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLane(l)}
              className={`rounded-md px-2.5 py-1 font-mono text-xs transition ${
                lane === l
                  ? 'bg-blueTeam text-white'
                  : 'bg-obsidian text-slate-400 hover:text-white'
              }`}
            >
              {l}
            </button>
          ))}

          <span className="mx-1 text-slate-700">|</span>

          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`rounded-md px-2.5 py-1 font-mono text-xs transition ${
                role === r
                  ? 'bg-goldAccent/20 text-goldAccent border border-goldAccent/40'
                  : 'bg-obsidian text-slate-400 hover:text-white'
              }`}
            >
              {r === 'ALL' ? 'All Roles' : r}
            </button>
          ))}
        </div>

        {/* Tier Filters & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borderline pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 font-mono text-[11px] uppercase text-slate-400">
              <Flame className="h-3.5 w-3.5 text-rose-400" /> Tier:
            </span>
            {TIERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                  tier === t
                    ? 'border-rose-500/60 bg-rose-500/20 text-white'
                    : 'border-borderline bg-obsidian text-slate-400 hover:text-white'
                }`}
              >
                {t === 'ALL' ? 'All Tiers' : t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[11px] uppercase text-slate-400">
              Sort:
            </span>
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSortBy(opt.value)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs transition ${
                  sortBy === opt.value
                    ? 'bg-elevated text-blueGlow border border-blueGlow/40'
                    : 'bg-obsidian text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Grid + Detail Drawer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="esports-panel rounded-2xl p-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
            {filteredHeroes.map((hero) => {
              const isSelected = selectedHero.id === hero.id;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => setSelectedHero(hero)}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition ${
                    isSelected
                      ? 'border-goldAccent bg-goldAccent/10'
                      : 'border-borderline bg-obsidian/60 hover:border-slate-600'
                  }`}
                >
                  <HeroBadge
                    hero={hero}
                    size="md"
                    selected={isSelected}
                    showTier
                  />
                  <div className="w-full space-y-0.5">
                    <p className="truncate font-display text-sm font-bold text-white">
                      {hero.name}
                    </p>
                    <p className="truncate font-mono text-[10px] text-slate-400">
                      {hero.lanes[0]} • {hero.primaryRole}
                    </p>
                    <p className="truncate font-mono text-[10px] text-slate-300">
                      WR {hero.meta.winRate}% • BR {hero.meta.banRate}%
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {filteredHeroes.length === 0 && (
            <p className="py-12 text-center text-sm text-slate-400">
              No heroes match your current filters.
            </p>
          )}
        </div>

        {/* Hero Detail Card */}
        <aside className="esports-panel h-fit sticky top-20 rounded-2xl p-5 lg:col-span-4 space-y-5">
          <div className="flex items-center gap-4 border-b border-borderline pb-4">
            <HeroBadge hero={selectedHero} size="lg" selected showTier priority />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-bold text-white">
                  {selectedHero.name}
                </h2>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold ${TIER_BADGE_CLASS[selectedHero.meta.tier]}`}
                >
                  {selectedHero.meta.tier}
                </span>
              </div>
              <p className="text-xs text-slate-400">{selectedHero.title}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="rounded bg-elevated px-2 py-0.5 font-mono text-[10px] text-blueGlow">
                  {selectedHero.primaryRole}
                  {selectedHero.secondaryRole
                    ? ` / ${selectedHero.secondaryRole}`
                    : ''}
                </span>
                <span className="rounded bg-elevated px-2 py-0.5 font-mono text-[10px] capitalize text-amber-300">
                  {selectedHero.damageType}
                </span>
              </div>
            </div>
          </div>

          {/* Live Mythical Glory Meta Strip */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-borderline bg-obsidian/70 p-2.5 text-center">
              <p className="font-mono text-[10px] uppercase text-slate-400">
                Win Rate
              </p>
              <p className="font-mono text-sm font-bold text-emerald-300">
                {selectedHero.meta.winRate}%
              </p>
            </div>
            <div className="rounded-lg border border-borderline bg-obsidian/70 p-2.5 text-center">
              <p className="font-mono text-[10px] uppercase text-slate-400">
                Pick Rate
              </p>
              <p className="font-mono text-sm font-bold text-blueGlow">
                {selectedHero.meta.pickRate}%
              </p>
            </div>
            <div className="rounded-lg border border-borderline bg-obsidian/70 p-2.5 text-center">
              <p className="font-mono text-[10px] uppercase text-slate-400">
                Ban Rate
              </p>
              <p className="font-mono text-sm font-bold text-rose-300">
                {selectedHero.meta.banRate}%
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="space-y-2.5">
            <StatBar label="Early Game" value={selectedHero.stats.early} />
            <StatBar label="Mid Game" value={selectedHero.stats.mid} />
            <StatBar label="Late Scaling" value={selectedHero.stats.late} />
            <StatBar
              label="Durability"
              value={selectedHero.stats.durability}
            />
            <StatBar
              label="Crowd Control"
              value={selectedHero.stats.crowdControl}
            />
            <StatBar label="Mobility" value={selectedHero.stats.mobility} />
            <StatBar label="Burst" value={selectedHero.stats.burst} />
          </div>

          {/* Matchups */}
          <div className="space-y-3 border-t border-borderline pt-4">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase text-emerald-300">
                <Swords className="h-3.5 w-3.5" /> Strong Against (Counters)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedHero.counters.map((id) => {
                  const h = getHeroById(id);
                  if (!h) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedHero(h)}
                      className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-200 hover:bg-emerald-500/20"
                    >
                      {h.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase text-redGlow">
                <ShieldAlert className="h-3.5 w-3.5" /> Countered By
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedHero.counteredBy.map((id) => {
                  const h = getHeroById(id);
                  if (!h) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedHero(h)}
                      className="rounded border border-redTeam/40 bg-redTeam/10 px-2 py-0.5 text-xs text-red-200 hover:bg-redTeam/20"
                    >
                      {h.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase text-goldAccent">
                <Sparkles className="h-3.5 w-3.5" /> Best Synergies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedHero.synergies.map((id) => {
                  const h = getHeroById(id);
                  if (!h) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedHero(h)}
                      className="rounded border border-goldAccent/30 bg-goldAccent/10 px-2 py-0.5 text-xs text-amber-200 hover:bg-goldAccent/20"
                    >
                      {h.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
