import heroesData from './heroesData.json';
import type {
  Hero,
  HeroRole,
  Lane,
  MetaSnapshotInfo,
  MetaTier,
} from './types';

interface HeroesPayload {
  metaSnapshot: MetaSnapshotInfo;
  heroes: Hero[];
}

const payload = heroesData as HeroesPayload;

export const META_SNAPSHOT_INFO: MetaSnapshotInfo = { ...payload.metaSnapshot };
export const HEROES: Hero[] = [...payload.heroes];

export const HERO_MAP: Map<string, Hero> = new Map(
  HEROES.map((hero) => [hero.id, hero]),
);

export function getMetaSnapshot(): MetaSnapshotInfo {
  return { ...META_SNAPSHOT_INFO };
}

export function updateHeroCatalog(
  nextHeroes: Hero[],
  nextMeta: MetaSnapshotInfo,
): void {
  HEROES.splice(0, HEROES.length, ...nextHeroes);
  HERO_MAP.clear();
  for (const hero of nextHeroes) {
    HERO_MAP.set(hero.id, hero);
  }
  Object.assign(META_SNAPSHOT_INFO, nextMeta);
}

export function getHeroById(heroId: string | null | undefined): Hero | undefined {
  if (!heroId) return undefined;
  return HERO_MAP.get(heroId);
}

export type HeroSortBy = 'meta' | 'winRate' | 'banRate' | 'pickRate' | 'name';

export function searchHeroes(options?: {
  q?: string;
  lane?: Lane | 'ALL';
  role?: HeroRole | 'ALL';
  tier?: MetaTier | 'ALL';
  sortBy?: HeroSortBy;
  sourceHeroes?: Hero[];
}): Hero[] {
  const q = options?.q?.trim().toLowerCase() ?? '';
  const lane = options?.lane ?? 'ALL';
  const role = options?.role ?? 'ALL';
  const tier = options?.tier ?? 'ALL';
  const sortBy = options?.sortBy ?? 'meta';
  const source = options?.sourceHeroes ?? HEROES;

  const filtered = source.filter((hero) => {
    if (q) {
      const matchesName = hero.name.toLowerCase().includes(q);
      const matchesTitle = hero.title.toLowerCase().includes(q);
      if (!matchesName && !matchesTitle) return false;
    }
    if (lane !== 'ALL' && !hero.lanes.includes(lane)) {
      return false;
    }
    if (
      role !== 'ALL' &&
      hero.primaryRole !== role &&
      hero.secondaryRole !== role
    ) {
      return false;
    }
    if (tier !== 'ALL' && hero.meta.tier !== tier) {
      return false;
    }
    return true;
  });

  if (sortBy === 'meta') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (sortBy === 'winRate') return b.meta.winRate - a.meta.winRate;
    if (sortBy === 'banRate') return b.meta.banRate - a.meta.banRate;
    if (sortBy === 'pickRate') return b.meta.pickRate - a.meta.pickRate;
    return a.name.localeCompare(b.name);
  });
}
