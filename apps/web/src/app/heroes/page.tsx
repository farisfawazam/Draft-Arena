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
  'S+': 'border-[#E5484D]/50 bg-[#E5484D]/15 text-[#FF8A8E]',
  S: 'border-[#E5A93C]/50 bg-[#E5A93C]/15 text-[#E5A93C]',
  A: 'border-[#2E7CF6]/50 bg-[#2E7CF6]/15 text-[#7BB2FF]',
  B: 'border-white/[0.15] bg-[#1B1E24] text-[#F3F4F6]',
  C: 'border-white/[0.08] bg-[#0D0E10] text-[#A1A7B3]',
};

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs tabular-nums">
        <span className="text-[#A1A7B3]">{label}</span>
        <span className="font-mono font-semibold text-[#F3F4F6]">
          {value}/10
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-[2px] bg-[#0D0E10]">
        <div
          className="h-full bg-[#2E7CF6] transition-all duration-300"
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
    <div className="space-y-5">
      {/* Unified Command Header */}
      <div className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A] divide-y divide-white/[0.08]">
        <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#F3F4F6]">
              MLBB Tier List & Counter Encyclopedia
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A7B3]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#7BB2FF]">
                <BookOpen className="h-3.5 w-3.5" />
                Live Meta Roster ({catalogHeroes.length} Heroes)
              </span>
              <span className="rounded-[3px] border border-[#E5A93C]/35 bg-[#E5A93C]/10 px-2 py-0.5 font-mono text-[11px] text-[#E5A93C] tabular-nums">
                Patch {metaSnapshot.patchVersion} · {metaSnapshot.rankScope}
              </span>
              {syncNotice && (
                <span className="font-mono text-xs text-[#34C77B]">
                  {syncNotice}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncLiveMeta()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/12 px-3 py-2 font-mono text-xs font-semibold text-[#7BB2FF] transition-colors duration-150 hover:bg-[#2E7CF6]/20 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              {syncing ? 'Syncing...' : 'Sync Live Meta'}
            </button>

            <div className="relative w-full md:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7480]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search hero name or title..."
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] py-2 pl-9 pr-3 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#2E7CF6] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Lane + Role Filters */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-3">
          <button
            type="button"
            onClick={() => setLane('ALL')}
            className={`rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              lane === 'ALL'
                ? 'bg-[#2E7CF6] text-white'
                : 'bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
            }`}
          >
            All Lanes
          </button>
          {ALL_LANES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLane(l)}
              className={`rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                lane === l
                  ? 'bg-[#2E7CF6] text-white'
                  : 'bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
              }`}
            >
              {l}
            </button>
          ))}

          <span className="mx-1.5 h-4 w-px bg-white/[0.08]" />

          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                role === r
                  ? 'border border-[#E5A93C]/50 bg-[#E5A93C]/15 text-[#E5A93C]'
                  : 'bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
              }`}
            >
              {r === 'ALL' ? 'All Roles' : r}
            </button>
          ))}
        </div>

        {/* Tier Filters & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D0E10]/40 px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-[#A1A7B3]">
              <Flame className="h-3.5 w-3.5 text-[#E5484D]" /> Tier
            </span>
            {TIERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`rounded-[3px] border px-2.5 py-1 font-mono text-xs font-semibold transition-colors duration-150 ${
                  tier === t
                    ? 'border-[#E5484D]/70 bg-[#E5484D]/20 text-white'
                    : 'border-white/[0.08] bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
                }`}
              >
                {t === 'ALL' ? 'All Tiers' : t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-[#A1A7B3]">Sort</span>
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSortBy(opt.value)}
                className={`rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  sortBy === opt.value
                    ? 'border border-[#2E7CF6]/50 bg-[#1B1E24] text-[#7BB2FF]'
                    : 'bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Grid + Scouting Sheet */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-[6px] border border-white/[0.08] bg-[#14161A] p-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {filteredHeroes.map((hero) => {
              const isSelected = selectedHero.id === hero.id;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => setSelectedHero(hero)}
                  className={`flex flex-col items-center gap-2 rounded-[4px] border p-2.5 text-center transition-colors duration-150 active:scale-[0.98] ${
                    isSelected
                      ? 'border-[#E5A93C] bg-[#E5A93C]/10'
                      : 'border-white/[0.08] bg-[#0D0E10] hover:border-white/[0.2]'
                  }`}
                >
                  <HeroBadge
                    hero={hero}
                    size="md"
                    selected={isSelected}
                    showTier
                  />
                  <div className="w-full space-y-0.5">
                    <p className="truncate font-display text-sm font-bold text-[#F3F4F6]">
                      {hero.name}
                    </p>
                    <p className="truncate text-[11px] text-[#A1A7B3]">
                      {hero.lanes[0]} · {hero.primaryRole}
                    </p>
                    <p className="truncate font-mono text-[10px] text-[#A1A7B3] tabular-nums">
                      WR {hero.meta.winRate}% · BR {hero.meta.banRate}%
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {filteredHeroes.length === 0 && (
            <p className="py-12 text-center text-sm text-[#A1A7B3]">
              No heroes match your current filters.
            </p>
          )}
        </div>

        {/* Sticky Hero Scouting Sheet */}
        <aside className="sticky top-[68px] h-fit overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A] lg:col-span-4 divide-y divide-white/[0.08]">
          <div className="flex items-center gap-4 p-5">
            <HeroBadge hero={selectedHero} size="lg" selected showTier priority />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-bold text-[#F3F4F6]">
                  {selectedHero.name}
                </h2>
                <span
                  className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[11px] font-bold ${TIER_BADGE_CLASS[selectedHero.meta.tier]}`}
                >
                  {selectedHero.meta.tier}
                </span>
              </div>
              <p className="text-xs text-[#A1A7B3]">{selectedHero.title}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="rounded-[2px] bg-[#1B1E24] px-2 py-0.5 text-[11px] font-medium text-[#7BB2FF]">
                  {selectedHero.primaryRole}
                  {selectedHero.secondaryRole
                    ? ` / ${selectedHero.secondaryRole}`
                    : ''}
                </span>
                <span className="rounded-[2px] bg-[#1B1E24] px-2 py-0.5 text-[11px] font-medium capitalize text-[#E5A93C]">
                  {selectedHero.damageType}
                </span>
              </div>
            </div>
          </div>

          {/* Flush 3-Column Glory Meta Strip */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.08] bg-[#0D0E10]/50">
            <div className="p-3 text-center">
              <p className="text-[11px] font-medium text-[#A1A7B3]">Win Rate</p>
              <p className="font-mono text-sm font-bold text-[#34C77B] tabular-nums">
                {selectedHero.meta.winRate}%
              </p>
            </div>
            <div className="p-3 text-center">
              <p className="text-[11px] font-medium text-[#A1A7B3]">
                Pick Rate
              </p>
              <p className="font-mono text-sm font-bold text-[#7BB2FF] tabular-nums">
                {selectedHero.meta.pickRate}%
              </p>
            </div>
            <div className="p-3 text-center">
              <p className="text-[11px] font-medium text-[#A1A7B3]">Ban Rate</p>
              <p className="font-mono text-sm font-bold text-[#FF8A8E] tabular-nums">
                {selectedHero.meta.banRate}%
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="space-y-2.5 p-5">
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
          <div className="space-y-3 p-5">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#34C77B]">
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
                      className="rounded-[3px] border border-[#34C77B]/35 bg-[#34C77B]/10 px-2 py-0.5 text-xs text-[#34C77B] transition-colors duration-150 hover:bg-[#34C77B]/20"
                    >
                      {h.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#FF8A8E]">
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
                      className="rounded-[3px] border border-[#E5484D]/35 bg-[#E5484D]/10 px-2 py-0.5 text-xs text-[#FF8A8E] transition-colors duration-150 hover:bg-[#E5484D]/20"
                    >
                      {h.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E5A93C]">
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
                      className="rounded-[3px] border border-[#E5A93C]/35 bg-[#E5A93C]/10 px-2 py-0.5 text-xs text-[#E5A93C] transition-colors duration-150 hover:bg-[#E5A93C]/20"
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
