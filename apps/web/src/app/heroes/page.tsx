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
  ArrowDown,
  BookOpen,
  Flame,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { HeroBadge } from '@/components/HeroBadge';
import { Skeleton } from '@/components/Skeleton';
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
  S: 'border-[#E5A93C]/50 bg-[#E5A93C]/15 text-[#F2C05E]',
  A: 'border-[#2E7CF6]/50 bg-[#2E7CF6]/15 text-[#7BB2FF]',
  B: 'border-white/[0.15] bg-[#1A1E27] text-[#F4F6FA]',
  C: 'border-white/[0.09] bg-[#0B0D11] text-[#B4BAC6]',
};

function StatBar({ label, value }: { label: string; value: number }) {
  const fillColor =
    value >= 8
      ? 'bg-[#E5A93C]'
      : value >= 5
        ? 'bg-[#2E7CF6]'
        : 'bg-[#525A6A]';

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs tabular-nums">
        <span className="text-[#B4BAC6]">{label}</span>
        <span className="font-mono font-semibold text-[#F4F6FA]">
          {value}/10
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-[2px] bg-[#0B0D11]">
        <div
          className={`h-full transition-all duration-300 ${fillColor}`}
          style={{ width: `${value * 10}%` }}
        />
      </div>
    </div>
  );
}

function HeroesPageInner() {
  const searchParams = useSearchParams();
  const requestedHeroId = searchParams.get('hero');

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
  const [selectedHero, setSelectedHero] = useState<Hero>(() => {
    if (requestedHeroId) {
      return getHeroById(requestedHeroId) ?? HEROES[0]!;
    }
    return HEROES[0]!;
  });

  useEffect(() => {
    if (!requestedHeroId) return;
    const matched = catalogHeroes.find((h) => h.id === requestedHeroId);
    if (matched) setSelectedHero(matched);
  }, [requestedHeroId, catalogHeroes]);

  useEffect(() => {
    let active = true;
    fetchHeroesSnapshot()
      .then((res) => {
        if (!active) return;
        setCatalogHeroes(res.heroes);
        setMetaSnapshot(res.metaSnapshot);
        if (res.heroes[0]) {
          setSelectedHero((prev) => {
            const targetId = requestedHeroId ?? prev.id;
            const matched = res.heroes.find((h) => h.id === targetId);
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
  }, [requestedHeroId]);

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

  const hasActiveFilters =
    query.trim().length > 0 ||
    lane !== 'ALL' ||
    role !== 'ALL' ||
    tier !== 'ALL';

  function resetFilters() {
    setQuery('');
    setLane('ALL');
    setRole('ALL');
    setTier('ALL');
  }

  function jumpToScoutingSheet() {
    const el = document.getElementById('hero-scouting-sheet');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="space-y-5">
      {/* Unified Command Header */}
      <div className="broadcast-panel overflow-hidden rounded-[6px] divide-y divide-white/[0.09]">
        <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#F4F6FA]">
              MLBB Tier List & Counter Encyclopedia
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B4BAC6]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#7BB2FF]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Live Meta Roster ({catalogHeroes.length} Heroes)
              </span>
              <span className="rounded-[3px] border border-[#E5A93C]/35 bg-[#E5A93C]/12 px-2 py-0.5 font-mono text-[11px] text-[#F2C05E] tabular-nums">
                Patch {metaSnapshot.patchVersion} · {metaSnapshot.rankScope}
              </span>
              {syncNotice && (
                <span className="font-mono text-xs text-[#2ECC71]">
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#2E7CF6]/45 bg-[#2E7CF6]/12 px-3 py-2 font-mono text-xs font-semibold text-[#7BB2FF] transition-colors duration-150 hover:bg-[#2E7CF6]/20 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {syncing ? 'Syncing...' : 'Sync Live Meta'}
            </button>

            <div className="relative w-full md:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B92A0]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && query) setQuery('');
                }}
                aria-label="Search hero name or title"
                placeholder="Search hero name or title..."
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] py-2 pl-9 pr-8 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#2E7CF6] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear hero search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[3px] p-1 text-[#8B92A0] hover:text-[#F4F6FA]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Lane + Role Filters */}
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-1.5 sm:px-5">
          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              aria-pressed={lane === 'ALL'}
              onClick={() => setLane('ALL')}
              className={`min-h-[32px] shrink-0 rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                lane === 'ALL'
                  ? 'bg-[#2E7CF6] text-white'
                  : 'bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
              }`}
            >
              All Lanes
            </button>
            {ALL_LANES.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={lane === l}
                onClick={() => setLane(l)}
                className={`min-h-[32px] shrink-0 rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  lane === l
                    ? 'bg-[#2E7CF6] text-white'
                    : 'bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <span className="mx-1.5 hidden h-4 w-px bg-white/[0.09] sm:inline-block" />

          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={`min-h-[32px] shrink-0 rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  role === r
                    ? 'border border-[#E5A93C]/55 bg-[#E5A93C]/15 text-[#F2C05E]'
                    : 'bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
                }`}
              >
                {r === 'ALL' ? 'All Roles' : r}
              </button>
            ))}
          </div>
        </div>

        {/* Tier Filters & Sort Controls */}
        <div className="flex flex-col gap-2.5 bg-[#0B0D11]/55 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-5">
          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="mr-1 inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#B4BAC6]">
              <Flame className="h-3.5 w-3.5 text-[#E5484D]" aria-hidden="true" />{' '}
              Tier
            </span>
            {TIERS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tier === t}
                onClick={() => setTier(t)}
                className={`min-h-[32px] shrink-0 rounded-[3px] border px-2.5 py-1 font-mono text-xs font-semibold transition-colors duration-150 ${
                  tier === t
                    ? 'border-[#E5484D]/75 bg-[#E5484D]/20 text-white'
                    : 'border-white/[0.09] bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
                }`}
              >
                {t === 'ALL' ? 'All Tiers' : t}
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="mr-1 shrink-0 font-mono text-[11px] text-[#8B92A0] tabular-nums">
              {filteredHeroes.length}/{catalogHeroes.length}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mr-1 shrink-0 rounded-[3px] border border-white/[0.1] bg-[#12141A] px-2 py-1 text-xs font-medium text-[#7BB2FF] hover:border-white/[0.2]"
              >
                Reset
              </button>
            )}
            <span className="mr-1 shrink-0 text-xs font-medium text-[#B4BAC6]">
              Sort
            </span>
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={sortBy === opt.value}
                onClick={() => setSortBy(opt.value)}
                className={`min-h-[32px] shrink-0 rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  sortBy === opt.value
                    ? 'border border-[#2E7CF6]/55 bg-[#1A1E27] text-[#7BB2FF]'
                    : 'bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Selected Hero Bar */}
      <div className="broadcast-panel sticky top-[56px] z-20 flex items-center justify-between gap-3 rounded-[6px] bg-[#12141A]/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <HeroBadge hero={selectedHero} size="sm" selected showTier priority />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#F4F6FA]">
              {selectedHero.name}
            </p>
            <p className="truncate font-mono text-[11px] text-[#B4BAC6] tabular-nums">
              WR {selectedHero.meta.winRate}% · BR {selectedHero.meta.banRate}%
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={jumpToScoutingSheet}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-[4px] border border-[#E5A93C]/50 bg-[#E5A93C]/12 px-3 text-xs font-semibold text-[#F2C05E]"
        >
          Scouting Sheet
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Split: Grid + Scouting Sheet */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="broadcast-panel rounded-[6px] p-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {filteredHeroes.map((hero) => {
              const isSelected = selectedHero.id === hero.id;
              return (
                <button
                  key={hero.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedHero(hero)}
                  className={`flex flex-col items-center gap-2 rounded-[4px] border p-2.5 text-center transition-colors duration-150 active:scale-[0.98] ${
                    isSelected
                      ? 'border-[#E5A93C] bg-[#E5A93C]/10 ring-1 ring-[#E5A93C]/45'
                      : 'border-white/[0.08] bg-[#0B0D11] hover:border-white/[0.22] hover:bg-[#1A1E27]/55'
                  }`}
                >
                  <HeroBadge
                    hero={hero}
                    size="md"
                    selected={isSelected}
                    showTier
                  />
                  <div className="w-full space-y-0.5">
                    <p className="truncate text-sm font-bold text-[#F4F6FA]">
                      {hero.name}
                    </p>
                    <p className="truncate text-[11px] text-[#B4BAC6]">
                      {hero.lanes[0]} · {hero.primaryRole}
                    </p>
                    <p className="truncate font-mono text-[10px] text-[#8B92A0] tabular-nums">
                      WR {hero.meta.winRate}% · BR {hero.meta.banRate}%
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {filteredHeroes.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="text-sm text-[#B4BAC6]">
                No heroes match your current filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-[4px] border border-white/[0.12] bg-[#1A1E27] px-3.5 py-1.5 text-xs font-semibold text-[#F4F6FA] hover:border-white/[0.24]"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>

        {/* Sticky Hero Scouting Sheet */}
        <aside
          id="hero-scouting-sheet"
          className="broadcast-panel h-fit overflow-hidden rounded-[6px] divide-y divide-white/[0.09] lg:sticky lg:top-[70px] lg:col-span-4"
        >
          <div className="flex items-center gap-4 p-5">
            <HeroBadge hero={selectedHero} size="lg" selected showTier priority />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-2xl font-bold text-[#F4F6FA]">
                  {selectedHero.name}
                </h2>
                <span
                  className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[11px] font-bold ${TIER_BADGE_CLASS[selectedHero.meta.tier]}`}
                >
                  {selectedHero.meta.tier}
                </span>
              </div>
              <p className="text-xs text-[#B4BAC6]">{selectedHero.title}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-[2px] bg-[#1A1E27] px-2 py-0.5 text-[11px] font-medium text-[#7BB2FF]">
                  {selectedHero.primaryRole}
                  {selectedHero.secondaryRole
                    ? ` / ${selectedHero.secondaryRole}`
                    : ''}
                </span>
                <span
                  className={`rounded-[2px] bg-[#1A1E27] px-2 py-0.5 text-[11px] font-medium capitalize ${
                    selectedHero.damageType === 'magic'
                      ? 'text-[#67E8F9]'
                      : selectedHero.damageType === 'hybrid'
                        ? 'text-[#34D399]'
                        : 'text-[#F2C05E]'
                  }`}
                >
                  {selectedHero.damageType}
                </span>
                {selectedHero.lanes.map((l) => (
                  <span
                    key={l}
                    className="rounded-[2px] border border-white/[0.08] bg-[#0B0D11] px-2 py-0.5 font-mono text-[10px] text-[#B4BAC6]"
                  >
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Flush 3-Column Glory Meta Strip */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.09] bg-[#0B0D11]/60">
            <div className="p-3 text-center">
              <p className="text-[11px] font-medium text-[#B4BAC6]">Win Rate</p>
              <p className="font-mono text-sm font-bold text-[#2ECC71] tabular-nums">
                {selectedHero.meta.winRate}%
              </p>
            </div>
            <div className="p-3 text-center">
              <p className="text-[11px] font-medium text-[#B4BAC6]">
                Pick Rate
              </p>
              <p className="font-mono text-sm font-bold text-[#7BB2FF] tabular-nums">
                {selectedHero.meta.pickRate}%
              </p>
            </div>
            <div className="p-3 text-center">
              <p className="text-[11px] font-medium text-[#B4BAC6]">Ban Rate</p>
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
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#2ECC71]">
                <Swords className="h-3.5 w-3.5" aria-hidden="true" /> Strong Against (Counters)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedHero.counters.length === 0 ? (
                  <span className="text-xs text-[#8B92A0]">None listed</span>
                ) : (
                  selectedHero.counters.map((id) => {
                    const h = getHeroById(id);
                    if (!h) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedHero(h)}
                        className="rounded-[3px] border border-[#2ECC71]/35 bg-[#2ECC71]/10 px-2 py-0.5 text-xs text-[#2ECC71] transition-colors duration-150 hover:bg-[#2ECC71]/20"
                      >
                        {h.name}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#FF8A8E]">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Countered By
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedHero.counteredBy.length === 0 ? (
                  <span className="text-xs text-[#8B92A0]">None listed</span>
                ) : (
                  selectedHero.counteredBy.map((id) => {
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
                  })
                )}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#F2C05E]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Best Synergies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedHero.synergies.length === 0 ? (
                  <span className="text-xs text-[#8B92A0]">None listed</span>
                ) : (
                  selectedHero.synergies.map((id) => {
                    const h = getHeroById(id);
                    if (!h) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedHero(h)}
                        className="rounded-[3px] border border-[#E5A93C]/35 bg-[#E5A93C]/10 px-2 py-0.5 text-xs text-[#F2C05E] transition-colors duration-150 hover:bg-[#E5A93C]/20"
                      >
                        {h.name}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function HeroesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-44 w-full" />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Skeleton className="h-96 lg:col-span-8" />
            <Skeleton className="h-96 lg:col-span-4" />
          </div>
        </div>
      }
    >
      <HeroesPageInner />
    </Suspense>
  );
}
