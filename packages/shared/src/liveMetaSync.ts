import { HEROES } from './heroes';
import type {
  DamageType,
  Hero,
  HeroMeta,
  HeroRole,
  HeroStats,
  Lane,
  MetaSnapshotInfo,
  MetaTier,
} from './types';

export const RONE_RANK_URL =
  'https://arena.rone.dev/api/heroes/rank?days=7&rank=glory&size=200';
export const RONE_POSITIONS_URL =
  'https://arena.rone.dev/api/heroes/positions?size=200';
export const RONE_VERSION_URL =
  'https://arena.rone.dev/api/academy/meta/version';

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

const VALID_ROLES = new Set<HeroRole>([
  'Tank',
  'Fighter',
  'Assassin',
  'Mage',
  'Marksman',
  'Support',
]);

const ROLE_COLORS: Record<HeroRole, string> = {
  Assassin: '#38BDF8',
  Tank: '#F59E0B',
  Fighter: '#FB923C',
  Mage: '#C084FC',
  Marksman: '#34D399',
  Support: '#FB7185',
};

function normalizeId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function clampStat(val: number): number {
  return Math.max(1, Math.min(10, Math.round(val)));
}

function decodePortraitUrl(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('http')) return undefined;
  if (trimmed.startsWith('https://wsrv.nl/?')) {
    try {
      const parsed = new URL(trimmed);
      const inner = parsed.searchParams.get('url');
      if (inner && inner.startsWith('http')) {
        return inner;
      }
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

function normalizeLaneTitle(title: unknown): Lane | null {
  const lower = String(title ?? '').trim().toLowerCase();
  if (lower.includes('exp')) return 'EXP';
  if (lower.includes('jungle')) return 'Jungle';
  if (lower.includes('mid')) return 'Mid';
  if (lower.includes('gold')) return 'Gold';
  if (lower.includes('roam')) return 'Roam';
  return null;
}

function capitalizeRole(title: unknown): HeroRole | null {
  const t = String(title ?? '').trim().toLowerCase();
  if (!t) return null;
  const cap = (t.charAt(0).toUpperCase() + t.slice(1)) as HeroRole;
  return VALID_ROLES.has(cap) ? cap : null;
}

function parseNumericHeroIds(rawVal: unknown): string[] {
  if (Array.isArray(rawVal)) {
    return rawVal.map((n) => String(n).trim()).filter(Boolean);
  }
  if (typeof rawVal === 'string') {
    return rawVal.trim().split(/\s+/).filter(Boolean);
  }
  return [];
}

function uniqueCleanIds(
  candidates: (string | undefined)[],
  selfId: string,
  validIds: Set<string>,
  maxCount = 6,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const id of candidates) {
    if (!id || id === selfId || seen.has(id) || !validIds.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= maxCount) break;
  }
  return result;
}

interface RankRecordData {
  main_heroid?: number | string;
  main_hero_win_rate?: number;
  main_hero_appearance_rate?: number;
  main_hero_ban_rate?: number;
  main_hero?: {
    data?: {
      head?: string;
      name?: string;
    };
  };
}

interface PositionRecordData {
  hero_id?: number | string;
  hero?: {
    data?: {
      name?: string;
      smallmap?: string;
      roadsort?: unknown[];
      sortid?: unknown[];
    };
  };
  relation?: {
    strong?: { target_hero_id?: unknown };
    weak?: { target_hero_id?: unknown };
    assist?: { target_hero_id?: unknown };
  };
}

function computeHeroMeta(rankData?: RankRecordData): HeroMeta {
  const winRate = rankData
    ? round1(Number(rankData.main_hero_win_rate ?? 0.5) * 100)
    : 50.0;
  const pickRate = rankData
    ? round2(Number(rankData.main_hero_appearance_rate ?? 0.005) * 100)
    : 0.5;
  const banRate = rankData
    ? round1(Number(rankData.main_hero_ban_rate ?? 0) * 100)
    : 0.0;

  const winComponent = clamp((winRate - 45) * 4.2, 0, 50);
  const banComponent = Math.min(35, banRate * 0.55);
  const pickComponent = Math.min(18, pickRate * 7.5);
  const metaScore = round1(
    clamp(winComponent + banComponent + pickComponent, 10, 100),
  );

  let tier: MetaTier = 'C';
  if (banRate >= 30 || metaScore >= 72) tier = 'S+';
  else if (metaScore >= 52) tier = 'S';
  else if (metaScore >= 38) tier = 'A';
  else if (metaScore >= 26) tier = 'B';

  return {
    tier,
    winRate,
    pickRate,
    banRate,
    metaScore,
    rankSource: 'Mythical Glory (7d)',
  };
}

function defaultStatsForRole(role: HeroRole, tier: MetaTier): HeroStats {
  const boost = tier === 'S+' ? 1 : 0;
  if (role === 'Tank') {
    return {
      early: clampStat(6 + boost),
      mid: 8,
      late: 7,
      durability: 9,
      crowdControl: 8,
      mobility: 5,
      burst: 4,
    };
  }
  if (role === 'Assassin') {
    return {
      early: clampStat(8 + boost),
      mid: 9,
      late: 7,
      durability: 4,
      crowdControl: 3,
      mobility: 9,
      burst: 9,
    };
  }
  if (role === 'Mage') {
    return {
      early: 6,
      mid: clampStat(8 + boost),
      late: 9,
      durability: 4,
      crowdControl: 7,
      mobility: 6,
      burst: 9,
    };
  }
  if (role === 'Marksman') {
    return {
      early: 5,
      mid: 8,
      late: clampStat(9 + boost),
      durability: 4,
      crowdControl: 3,
      mobility: 6,
      burst: 8,
    };
  }
  if (role === 'Support') {
    return {
      early: 7,
      mid: clampStat(8 + boost),
      late: 8,
      durability: 5,
      crowdControl: 6,
      mobility: 6,
      burst: 4,
    };
  }
  return {
    early: clampStat(7 + boost),
    mid: 8,
    late: 7,
    durability: 7,
    crowdControl: 6,
    mobility: 7,
    burst: 7,
  };
}

function defaultDamageForRole(role: HeroRole): DamageType {
  return role === 'Mage' || role === 'Support' ? 'magic' : 'physical';
}

function parseRolesFromPos(pos: PositionRecordData): {
  primaryRole: HeroRole;
  secondaryRole?: HeroRole;
} {
  const roles: HeroRole[] = [];
  const sortid = pos.hero?.data?.sortid;
  if (Array.isArray(sortid)) {
    for (const entry of sortid) {
      if (entry && typeof entry === 'object' && 'data' in entry) {
        const title = (entry as { data?: { sort_title?: unknown } }).data
          ?.sort_title;
        const mapped = capitalizeRole(title);
        if (mapped && !roles.includes(mapped)) roles.push(mapped);
      }
    }
  }
  return {
    primaryRole: roles[0] ?? 'Fighter',
    secondaryRole: roles[1],
  };
}

function parseLanesFromPos(
  pos: PositionRecordData,
  primaryRole: HeroRole,
): Lane[] {
  const lanes: Lane[] = [];
  const roadsort = pos.hero?.data?.roadsort;
  if (Array.isArray(roadsort)) {
    for (const entry of roadsort) {
      if (entry && typeof entry === 'object' && 'data' in entry) {
        const title = (entry as { data?: { road_sort_title?: unknown } }).data
          ?.road_sort_title;
        const mapped = normalizeLaneTitle(title);
        if (mapped && !lanes.includes(mapped)) lanes.push(mapped);
      }
    }
  }
  if (lanes.length === 0) {
    if (primaryRole === 'Marksman') lanes.push('Gold');
    else if (primaryRole === 'Mage') lanes.push('Mid');
    else if (primaryRole === 'Assassin') lanes.push('Jungle');
    else if (primaryRole === 'Tank' || primaryRole === 'Support') lanes.push('Roam');
    else lanes.push('EXP');
  }
  return lanes;
}

async function fetchJsonWithTimeout(
  fetchFn: FetchLike,
  url: string,
  timeoutMs = 15000,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveHeroCatalog(options?: {
  existingHeroes?: Hero[];
  fetchImpl?: FetchLike;
}): Promise<{ metaSnapshot: MetaSnapshotInfo; heroes: Hero[] }> {
  const fetchFn: FetchLike =
    options?.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);

  const [rankJson, posJson, verJson] = await Promise.all([
    fetchJsonWithTimeout(fetchFn, RONE_RANK_URL),
    fetchJsonWithTimeout(fetchFn, RONE_POSITIONS_URL),
    fetchJsonWithTimeout(fetchFn, RONE_VERSION_URL).catch(() => null),
  ]);

  const existingMap = new Map<string, Hero>(
    (options?.existingHeroes ?? HEROES).map((h) => [h.id, h]),
  );

  const verPayload = verJson as {
    data?: { records?: { data?: { game_version?: string } }[] };
  } | null;
  const patchVersion =
    verPayload?.data?.records?.[0]?.data?.game_version || '2.1.18';

  const rankPayload = rankJson as {
    data?: { records?: { data?: RankRecordData }[] };
  };
  const rankByHeroNum = new Map<string, RankRecordData>();
  for (const rec of rankPayload?.data?.records ?? []) {
    if (rec?.data && rec.data.main_heroid !== undefined) {
      rankByHeroNum.set(String(rec.data.main_heroid), rec.data);
    }
  }

  const posPayload = posJson as {
    data?: { records?: { data?: PositionRecordData }[] };
  };
  const posRecords = (posPayload?.data?.records ?? [])
    .map((r) => r?.data)
    .filter(
      (d): d is PositionRecordData =>
        Boolean(d && d.hero_id !== undefined && d.hero?.data?.name),
    );

  if (posRecords.length === 0) {
    throw new Error('Upstream positions API returned 0 heroes.');
  }

  const numToSlugId = new Map<string, string>();
  const validIds = new Set<string>();
  for (const pos of posRecords) {
    const id = normalizeId(pos.hero!.data!.name!.trim());
    numToSlugId.set(String(pos.hero_id), id);
    validIds.add(id);
  }

  const heroes: Hero[] = posRecords.map((pos) => {
    const numId = String(pos.hero_id);
    const name = pos.hero!.data!.name!.trim();
    const id = normalizeId(name);
    const prev = existingMap.get(id);
    const rankData = rankByHeroNum.get(numId);

    const parsedRoles = parseRolesFromPos(pos);
    const primaryRole = prev?.primaryRole ?? parsedRoles.primaryRole;
    const secondaryRole = prev?.secondaryRole ?? parsedRoles.secondaryRole;
    const meta = computeHeroMeta(rankData);
    const lanes = prev?.lanes?.length
      ? prev.lanes
      : parseLanesFromPos(pos, primaryRole);

    const officialStrong = parseNumericHeroIds(
      pos.relation?.strong?.target_hero_id,
    ).map((n) => numToSlugId.get(n));
    const officialWeak = parseNumericHeroIds(
      pos.relation?.weak?.target_hero_id,
    ).map((n) => numToSlugId.get(n));
    const officialAssist = parseNumericHeroIds(
      pos.relation?.assist?.target_hero_id,
    ).map((n) => numToSlugId.get(n));

    const counters = uniqueCleanIds(
      [...(prev?.counters ?? []), ...officialStrong],
      id,
      validIds,
      6,
    );
    const counteredBy = uniqueCleanIds(
      [...(prev?.counteredBy ?? []), ...officialWeak],
      id,
      validIds,
      6,
    );
    const synergies = uniqueCleanIds(
      [...(prev?.synergies ?? []), ...officialAssist],
      id,
      validIds,
      6,
    );

    const imageUrl =
      decodePortraitUrl(rankData?.main_hero?.data?.head) ||
      decodePortraitUrl(pos.hero?.data?.smallmap) ||
      prev?.imageUrl;

    return {
      id,
      slug: id.replace(/_/g, '-'),
      name,
      title: prev?.title ?? `${primaryRole} Hero`,
      primaryRole,
      ...(secondaryRole ? { secondaryRole } : {}),
      lanes,
      damageType: prev?.damageType ?? defaultDamageForRole(primaryRole),
      accentColor: prev?.accentColor ?? ROLE_COLORS[primaryRole],
      ...(imageUrl ? { imageUrl } : {}),
      meta,
      stats: prev?.stats ?? defaultStatsForRole(primaryRole, meta.tier),
      counters,
      counteredBy,
      synergies,
    };
  });

  heroes.sort((a, b) => {
    if (b.meta.metaScore !== a.meta.metaScore) {
      return b.meta.metaScore - a.meta.metaScore;
    }
    return a.name.localeCompare(b.name);
  });

  return {
    metaSnapshot: {
      patchVersion,
      syncedAt: new Date().toISOString(),
      rankScope: 'Mythical Glory (7d)',
      source: 'arena.rone.dev (Official MLBB Stats)',
    },
    heroes,
  };
}
