import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RONE_RANK_URL =
  'https://arena.rone.dev/api/heroes/rank?days=7&rank=glory&size=200';
const RONE_POSITIONS_URL =
  'https://arena.rone.dev/api/heroes/positions?size=200';
const RONE_VERSION_URL =
  'https://arena.rone.dev/api/academy/meta/version';
const P3HNDRX_URL =
  'https://raw.githubusercontent.com/p3hndrx/MLBB-API/main/v1/hero-meta-final.json';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(
  __dirname,
  '../packages/shared/src/heroesData.json',
);

const VALID_ROLES = new Set([
  'Tank',
  'Fighter',
  'Assassin',
  'Mage',
  'Marksman',
  'Support',
]);

const ROLE_COLORS = {
  Assassin: '#38BDF8',
  Tank: '#F59E0B',
  Fighter: '#FB923C',
  Mage: '#C084FC',
  Marksman: '#34D399',
  Support: '#FB7185',
};

const MAGIC_OVERRIDE_IDS = new Set([
  'harith',
  'joy',
  'gusion',
  'aamon',
  'karina',
  'selena',
  'julian',
  'silvanna',
  'guinevere',
  'edith',
  'esmeralda',
  'alice',
  'mathilda',
  'angela',
  'diggie',
  'estes',
  'rafaela',
  'floryn',
  'carmilla',
  'faramis',
  'uranus',
  'belerick',
  'gatotkaca',
  'hylos',
  'baxia',
  'johnson',
  'kaja',
  'atlas',
  'chip',
  'zhuxin',
  'zetian',
]);

const HYBRID_OVERRIDE_IDS = new Set([
  'karrie',
  'natan',
  'kimmy',
  'bane',
  'yin',
  'valentina',
  'kalea',
]);

// Curated competitive anchor overrides preserve iconic MLBB counter & synergy relationships
const CURATED_META = {
  ling: {
    title: 'Cyan Finch',
    lanes: ['Jungle'],
    damageType: 'physical',
    accentColor: '#38BDF8',
    stats: { early: 5, mid: 8, late: 9, durability: 4, crowdControl: 4, mobility: 10, burst: 9 },
    counters: ['pharsa', 'novaria', 'cecilion', 'melissa', 'beatrix'],
    counteredBy: ['khufra', 'franco', 'minotaur', 'fanny'],
    synergies: ['angela', 'mathilda', 'tigreal'],
  },
  fanny: {
    title: 'Blade Dancer',
    lanes: ['Jungle'],
    damageType: 'physical',
    accentColor: '#60A5FA',
    stats: { early: 10, mid: 9, late: 6, durability: 4, crowdControl: 3, mobility: 10, burst: 9 },
    counters: ['ling', 'pharsa', 'cecilion', 'novaria', 'moskov'],
    counteredBy: ['khufra', 'franco', 'chou', 'arlott'],
    synergies: ['angela', 'tigreal', 'mathilda'],
  },
  hayabusa: {
    title: 'Crimson Shadow',
    lanes: ['Jungle'],
    damageType: 'physical',
    accentColor: '#818CF8',
    stats: { early: 6, mid: 9, late: 8, durability: 4, crowdControl: 2, mobility: 9, burst: 9 },
    counters: ['claude', 'moskov', 'pharsa', 'novaria'],
    counteredBy: ['franco', 'khufra', 'lunox', 'kagura'],
    synergies: ['angela', 'mathilda', 'chou'],
  },
  nolan: {
    title: 'Cosmic Wayfinder',
    lanes: ['Jungle'],
    damageType: 'physical',
    accentColor: '#A78BFA',
    stats: { early: 9, mid: 9, late: 6, durability: 4, crowdControl: 3, mobility: 9, burst: 9 },
    counters: ['pharsa', 'estes', 'cecilion', 'melissa'],
    counteredBy: ['khufra', 'franco', 'fredrinn', 'minotaur'],
    synergies: ['angela', 'mathilda', 'novaria'],
  },
  fredrinn: {
    title: 'Rogue Appraiser',
    lanes: ['Jungle', 'EXP'],
    damageType: 'physical',
    accentColor: '#94A3B8',
    stats: { early: 7, mid: 9, late: 7, durability: 10, crowdControl: 8, mobility: 5, burst: 6 },
    counters: ['nolan', 'lancelot', 'paquito', 'ling'],
    counteredBy: ['karrie', 'lunox', 'diggie', 'valentina'],
    synergies: ['angela', 'estes', 'mathilda', 'pharsa'],
  },
  joy: {
    title: 'Flash of Miracle',
    lanes: ['Jungle', 'EXP'],
    damageType: 'magic',
    accentColor: '#FACC15',
    stats: { early: 7, mid: 9, late: 8, durability: 5, crowdControl: 3, mobility: 10, burst: 8 },
    counters: ['pharsa', 'cecilion', 'novaria', 'brody'],
    counteredBy: ['khufra', 'franco', 'minotaur', 'kagura'],
    synergies: ['angela', 'mathilda', 'fredrinn'],
  },
  lancelot: {
    title: 'Blade of Roses',
    lanes: ['Jungle'],
    damageType: 'physical',
    accentColor: '#F472B6',
    stats: { early: 7, mid: 9, late: 7, durability: 4, crowdControl: 2, mobility: 9, burst: 8 },
    counters: ['tigreal', 'pharsa', 'brody', 'cecilion'],
    counteredBy: ['khufra', 'fredrinn', 'franco', 'minotaur'],
    synergies: ['angela', 'mathilda', 'luo_yi'],
  },
  paquito: {
    title: 'Heavenly Fist',
    lanes: ['Jungle', 'EXP'],
    damageType: 'physical',
    accentColor: '#FB923C',
    stats: { early: 8, mid: 9, late: 6, durability: 6, crowdControl: 7, mobility: 8, burst: 8 },
    counters: ['benedetta', 'granger', 'beatrix', 'chou'],
    counteredBy: ['fredrinn', 'khufra', 'terizla', 'lunox'],
    synergies: ['mathilda', 'angela', 'luo_yi'],
  },
  tigreal: {
    title: 'Warrior of Dawn',
    lanes: ['Roam'],
    damageType: 'physical',
    accentColor: '#3B82F6',
    stats: { early: 6, mid: 8, late: 9, durability: 9, crowdControl: 10, mobility: 4, burst: 3 },
    counters: ['claude', 'moskov', 'melissa', 'estes'],
    counteredBy: ['diggie', 'valentina', 'karrie', 'wanwan'],
    synergies: ['pharsa', 'luo_yi', 'claude', 'vexana'],
  },
  khufra: {
    title: 'Desert Tyrant',
    lanes: ['Roam'],
    damageType: 'physical',
    accentColor: '#D97706',
    stats: { early: 7, mid: 9, late: 8, durability: 9, crowdControl: 9, mobility: 6, burst: 4 },
    counters: ['fanny', 'ling', 'lancelot', 'joy', 'wanwan', 'benedetta'],
    counteredBy: ['diggie', 'karrie', 'valentina', 'lunox'],
    synergies: ['pharsa', 'claude', 'granger', 'luo_yi'],
  },
  minotaur: {
    title: 'Son of Minos',
    lanes: ['Roam'],
    damageType: 'physical',
    accentColor: '#B45309',
    stats: { early: 6, mid: 8, late: 9, durability: 9, crowdControl: 9, mobility: 4, burst: 3 },
    counters: ['ling', 'joy', 'lancelot', 'nolan'],
    counteredBy: ['diggie', 'karrie', 'valentina', 'lunox'],
    synergies: ['claude', 'moskov', 'pharsa', 'cecilion'],
  },
  mathilda: {
    title: 'Swift Plume',
    lanes: ['Roam'],
    damageType: 'magic',
    accentColor: '#2DD4BF',
    stats: { early: 8, mid: 9, late: 7, durability: 6, crowdControl: 6, mobility: 9, burst: 6 },
    counters: ['tigreal', 'grock', 'terizla', 'estes'],
    counteredBy: ['khufra', 'franco', 'diggie', 'kagura'],
    synergies: ['fredrinn', 'nolan', 'paquito', 'brody'],
  },
  angela: {
    title: 'Bunnylove',
    lanes: ['Roam'],
    damageType: 'magic',
    accentColor: '#FB7185',
    stats: { early: 7, mid: 9, late: 8, durability: 4, crowdControl: 5, mobility: 7, burst: 4 },
    counters: ['hayabusa', 'nolan', 'brody'],
    counteredBy: ['franco', 'khufra', 'yu_zhong', 'pharsa'],
    synergies: ['ling', 'fanny', 'fredrinn', 'joy', 'arlott'],
  },
  diggie: {
    title: 'Timekeeper',
    lanes: ['Roam'],
    damageType: 'magic',
    accentColor: '#FDE047',
    stats: { early: 8, mid: 8, late: 8, durability: 4, crowdControl: 6, mobility: 4, burst: 5 },
    counters: ['tigreal', 'khufra', 'minotaur', 'arlott', 'fredrinn'],
    counteredBy: ['ling', 'fanny', 'nolan', 'hayabusa'],
    synergies: ['claude', 'karrie', 'brody', 'harith'],
  },
  estes: {
    title: 'Moon Elf King',
    lanes: ['Roam'],
    damageType: 'magic',
    accentColor: '#34D399',
    stats: { early: 6, mid: 9, late: 9, durability: 5, crowdControl: 4, mobility: 3, burst: 2 },
    counters: ['franco', 'chou', 'harith'],
    counteredBy: ['luo_yi', 'pharsa', 'tigreal', 'nolan'],
    synergies: ['fredrinn', 'terizla', 'brody', 'karrie'],
  },
  franco: {
    title: 'Frozen Warrior',
    lanes: ['Roam'],
    damageType: 'physical',
    accentColor: '#38BDF8',
    stats: { early: 8, mid: 7, late: 7, durability: 7, crowdControl: 10, mobility: 4, burst: 4 },
    counters: ['fanny', 'ling', 'hayabusa', 'joy', 'nolan', 'angela'],
    counteredBy: ['diggie', 'estes', 'grock', 'minotaur'],
    synergies: ['kagura', 'beatrix', 'novaria', 'granger'],
  },
  grock: {
    title: 'Fortress Titan',
    lanes: ['Roam', 'EXP'],
    damageType: 'physical',
    accentColor: '#84CC16',
    stats: { early: 9, mid: 8, late: 6, durability: 9, crowdControl: 7, mobility: 5, burst: 6 },
    counters: ['franco', 'tigreal', 'pharsa', 'novaria'],
    counteredBy: ['karrie', 'lunox', 'mathilda', 'diggie'],
    synergies: ['luo_yi', 'granger', 'vexana', 'claude'],
  },
  chou: {
    title: 'Kung Fu Boy',
    lanes: ['EXP', 'Roam'],
    damageType: 'physical',
    accentColor: '#F59E0B',
    stats: { early: 7, mid: 8, late: 7, durability: 6, crowdControl: 9, mobility: 8, burst: 7 },
    counters: ['fanny', 'ling', 'pharsa', 'claude'],
    counteredBy: ['diggie', 'paquito', 'yu_zhong', 'terizla'],
    synergies: ['hayabusa', 'granger', 'beatrix', 'kagura'],
  },
  arlott: {
    title: 'Lone Lancer',
    lanes: ['EXP', 'Roam'],
    damageType: 'physical',
    accentColor: '#EC4899',
    stats: { early: 8, mid: 9, late: 7, durability: 7, crowdControl: 8, mobility: 8, burst: 7 },
    counters: ['fanny', 'wanwan', 'claude', 'novaria'],
    counteredBy: ['diggie', 'khufra', 'minotaur', 'terizla'],
    synergies: ['angela', 'minotaur', 'tigreal', 'vexana'],
  },
  yu_zhong: {
    title: 'Black Dragon',
    lanes: ['EXP'],
    damageType: 'physical',
    accentColor: '#A855F7',
    stats: { early: 9, mid: 9, late: 6, durability: 8, crowdControl: 7, mobility: 6, burst: 6 },
    counters: ['pharsa', 'novaria', 'angela', 'chou'],
    counteredBy: ['karrie', 'lunox', 'terizla', 'wanwan'],
    synergies: ['mathilda', 'luo_yi', 'brody'],
  },
  terizla: {
    title: 'Executioner',
    lanes: ['EXP'],
    damageType: 'physical',
    accentColor: '#EF4444',
    stats: { early: 8, mid: 9, late: 7, durability: 9, crowdControl: 9, mobility: 3, burst: 6 },
    counters: ['paquito', 'arlott', 'chou', 'yu_zhong'],
    counteredBy: ['karrie', 'lunox', 'diggie', 'mathilda'],
    synergies: ['estes', 'pharsa', 'luo_yi', 'novaria'],
  },
  lapu_lapu: {
    title: 'Courageous Blade',
    lanes: ['EXP'],
    damageType: 'physical',
    accentColor: '#F97316',
    stats: { early: 7, mid: 9, late: 7, durability: 8, crowdControl: 7, mobility: 7, burst: 7 },
    counters: ['pharsa', 'melissa', 'cecilion', 'novaria'],
    counteredBy: ['karrie', 'diggie', 'terizla', 'yu_zhong'],
    synergies: ['mathilda', 'estes', 'angela', 'luo_yi'],
  },
  benedetta: {
    title: 'Shadow Ranger',
    lanes: ['EXP', 'Jungle'],
    damageType: 'physical',
    accentColor: '#6366F1',
    stats: { early: 8, mid: 9, late: 7, durability: 5, crowdControl: 5, mobility: 10, burst: 8 },
    counters: ['novaria', 'pharsa', 'brody', 'tigreal'],
    counteredBy: ['khufra', 'paquito', 'franco', 'minotaur'],
    synergies: ['mathilda', 'angela', 'luo_yi'],
  },
  valentina: {
    title: 'Prophetess of the Night',
    lanes: ['Mid'],
    damageType: 'magic',
    accentColor: '#C084FC',
    stats: { early: 8, mid: 9, late: 8, durability: 5, crowdControl: 7, mobility: 7, burst: 8 },
    counters: ['tigreal', 'minotaur', 'pharsa', 'fredrinn', 'khufra'],
    counteredBy: ['kagura', 'novaria', 'cecilion', 'lunox'],
    synergies: ['fredrinn', 'mathilda', 'claude', 'brody'],
  },
  lunox: {
    title: 'Twilight Goddess',
    lanes: ['Mid', 'Jungle', 'Gold'],
    damageType: 'magic',
    accentColor: '#E879F9',
    stats: { early: 6, mid: 8, late: 10, durability: 4, crowdControl: 3, mobility: 5, burst: 10 },
    counters: ['fredrinn', 'terizla', 'yu_zhong', 'grock', 'khufra'],
    counteredBy: ['novaria', 'pharsa', 'kagura', 'franco'],
    synergies: ['tigreal', 'minotaur', 'mathilda', 'diggie'],
  },
  kagura: {
    title: 'Onmyouji Master',
    lanes: ['Mid'],
    damageType: 'magic',
    accentColor: '#38BDF8',
    stats: { early: 6, mid: 8, late: 9, durability: 4, crowdControl: 7, mobility: 7, burst: 9 },
    counters: ['valentina', 'lunox', 'hayabusa', 'joy', 'mathilda'],
    counteredBy: ['ling', 'fanny', 'fredrinn', 'novaria'],
    synergies: ['franco', 'tigreal', 'chou', 'khufra'],
  },
  pharsa: {
    title: 'Wings of Vengeance',
    lanes: ['Mid'],
    damageType: 'magic',
    accentColor: '#7C3AED',
    stats: { early: 6, mid: 9, late: 9, durability: 3, crowdControl: 6, mobility: 7, burst: 9 },
    counters: ['estes', 'lunox', 'melissa', 'angela'],
    counteredBy: ['ling', 'fanny', 'yu_zhong', 'valentina', 'lapu_lapu'],
    synergies: ['tigreal', 'khufra', 'minotaur', 'terizla'],
  },
  luo_yi: {
    title: 'Yin-yang Geomancer',
    lanes: ['Mid'],
    damageType: 'magic',
    accentColor: '#F43F5E',
    stats: { early: 7, mid: 9, late: 8, durability: 4, crowdControl: 8, mobility: 5, burst: 8 },
    counters: ['estes', 'brody', 'melissa', 'fredrinn'],
    counteredBy: ['diggie', 'ling', 'fanny', 'benedetta'],
    synergies: ['tigreal', 'terizla', 'yu_zhong', 'grock'],
  },
  vexana: {
    title: 'Shimmer of Hope',
    lanes: ['Mid'],
    damageType: 'magic',
    accentColor: '#10B981',
    stats: { early: 7, mid: 8, late: 8, durability: 4, crowdControl: 9, mobility: 3, burst: 8 },
    counters: ['fredrinn', 'tigreal', 'claude', 'moskov'],
    counteredBy: ['ling', 'fanny', 'hayabusa', 'novaria'],
    synergies: ['tigreal', 'arlott', 'grock', 'brody'],
  },
  novaria: {
    title: 'Star Rebel',
    lanes: ['Mid', 'Roam'],
    damageType: 'magic',
    accentColor: '#60A5FA',
    stats: { early: 7, mid: 8, late: 9, durability: 3, crowdControl: 4, mobility: 7, burst: 8 },
    counters: ['lunox', 'valentina', 'kagura', 'vexana'],
    counteredBy: ['ling', 'fanny', 'yu_zhong', 'benedetta'],
    synergies: ['franco', 'nolan', 'terizla', 'brody'],
  },
  cecilion: {
    title: 'Embrace of Night',
    lanes: ['Mid'],
    damageType: 'magic',
    accentColor: '#6366F1',
    stats: { early: 4, mid: 7, late: 10, durability: 4, crowdControl: 6, mobility: 3, burst: 9 },
    counters: ['valentina', 'estes', 'fredrinn', 'terizla'],
    counteredBy: ['fanny', 'ling', 'nolan', 'lapu_lapu'],
    synergies: ['minotaur', 'tigreal', 'fredrinn', 'estes'],
  },
  claude: {
    title: 'Master Thief',
    lanes: ['Gold'],
    damageType: 'physical',
    accentColor: '#F59E0B',
    stats: { early: 4, mid: 8, late: 10, durability: 4, crowdControl: 2, mobility: 9, burst: 8 },
    counters: ['brody', 'granger', 'beatrix', 'grock'],
    counteredBy: ['hayabusa', 'tigreal', 'chou', 'vexana'],
    synergies: ['diggie', 'minotaur', 'khufra', 'tigreal'],
  },
  karrie: {
    title: 'Lost Star',
    lanes: ['Gold'],
    damageType: 'hybrid',
    accentColor: '#22D3EE',
    stats: { early: 5, mid: 8, late: 10, durability: 5, crowdControl: 2, mobility: 6, burst: 8 },
    counters: ['fredrinn', 'terizla', 'tigreal', 'khufra', 'minotaur', 'yu_zhong'],
    counteredBy: ['pharsa', 'novaria', 'melissa', 'brody'],
    synergies: ['diggie', 'estes', 'angela', 'minotaur'],
  },
  beatrix: {
    title: 'Dawnbreak Soldier',
    lanes: ['Gold'],
    damageType: 'physical',
    accentColor: '#FB7185',
    stats: { early: 7, mid: 8, late: 9, durability: 3, crowdControl: 1, mobility: 6, burst: 9 },
    counters: ['wanwan', 'melissa', 'moskov'],
    counteredBy: ['ling', 'paquito', 'claude', 'hayabusa'],
    synergies: ['franco', 'chou', 'mathilda', 'tigreal'],
  },
  brody: {
    title: 'Lone Star',
    lanes: ['Gold'],
    damageType: 'physical',
    accentColor: '#A78BFA',
    stats: { early: 8, mid: 9, late: 7, durability: 5, crowdControl: 5, mobility: 5, burst: 8 },
    counters: ['karrie', 'wanwan', 'harith'],
    counteredBy: ['claude', 'benedetta', 'joy', 'hayabusa'],
    synergies: ['mathilda', 'diggie', 'estes', 'novaria'],
  },
  moskov: {
    title: 'Spear of Quiescence',
    lanes: ['Gold'],
    damageType: 'physical',
    accentColor: '#8B5CF6',
    stats: { early: 5, mid: 8, late: 10, durability: 3, crowdControl: 6, mobility: 8, burst: 8 },
    counters: ['brody', 'granger', 'harith'],
    counteredBy: ['hayabusa', 'fanny', 'tigreal', 'beatrix'],
    synergies: ['minotaur', 'angela', 'tigreal'],
  },
  harith: {
    title: 'Time Traveler',
    lanes: ['Gold', 'Mid'],
    damageType: 'magic',
    accentColor: '#38BDF8',
    stats: { early: 6, mid: 9, late: 9, durability: 5, crowdControl: 4, mobility: 9, burst: 8 },
    counters: ['karrie', 'melissa', 'terizla'],
    counteredBy: ['khufra', 'minotaur', 'estes', 'brody'],
    synergies: ['diggie', 'mathilda', 'angela'],
  },
  wanwan: {
    title: 'Agile Tiger',
    lanes: ['Gold'],
    damageType: 'physical',
    accentColor: '#34D399',
    stats: { early: 5, mid: 8, late: 10, durability: 3, crowdControl: 4, mobility: 10, burst: 8 },
    counters: ['tigreal', 'terizla', 'yu_zhong', 'fredrinn'],
    counteredBy: ['khufra', 'arlott', 'brody', 'beatrix'],
    synergies: ['mathilda', 'angela', 'diggie'],
  },
  melissa: {
    title: 'Cursed Needle',
    lanes: ['Gold'],
    damageType: 'physical',
    accentColor: '#F472B6',
    stats: { early: 7, mid: 8, late: 9, durability: 4, crowdControl: 4, mobility: 6, burst: 8 },
    counters: ['karrie', 'fanny', 'paquito', 'chou'],
    counteredBy: ['ling', 'nolan', 'pharsa', 'lapu_lapu'],
    synergies: ['tigreal', 'mathilda', 'estes'],
  },
  granger: {
    title: 'Death Chanter',
    lanes: ['Gold', 'Jungle'],
    damageType: 'physical',
    accentColor: '#94A3B8',
    stats: { early: 8, mid: 9, late: 7, durability: 4, crowdControl: 2, mobility: 6, burst: 9 },
    counters: ['brody', 'melissa', 'harith'],
    counteredBy: ['paquito', 'claude', 'moskov', 'hayabusa'],
    synergies: ['khufra', 'franco', 'grock', 'chou'],
  },
};

function normalizeId(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function round2(val) {
  return Math.round(val * 100) / 100;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function clampStat(val) {
  return Math.max(1, Math.min(10, Math.round(val)));
}

function decodePortraitUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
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

function normalizeLaneTitle(title) {
  const lower = String(title || '').trim().toLowerCase();
  if (lower.includes('exp')) return 'EXP';
  if (lower.includes('jungle')) return 'Jungle';
  if (lower.includes('mid')) return 'Mid';
  if (lower.includes('gold')) return 'Gold';
  if (lower.includes('roam')) return 'Roam';
  return null;
}

function capitalizeRole(title) {
  const t = String(title || '').trim().toLowerCase();
  if (!t) return null;
  const cap = t.charAt(0).toUpperCase() + t.slice(1);
  return VALID_ROLES.has(cap) ? cap : null;
}

function parseRolesFromPos(posRecord, p3Record) {
  const roles = [];
  const sortid = posRecord?.hero?.data?.sortid;
  if (Array.isArray(sortid)) {
    for (const entry of sortid) {
      if (entry && typeof entry === 'object' && entry.data?.sort_title) {
        const mapped = capitalizeRole(entry.data.sort_title);
        if (mapped && !roles.includes(mapped)) roles.push(mapped);
      }
    }
  }
  if (roles.length === 0 && p3Record?.class) {
    for (const part of String(p3Record.class).split(',')) {
      const mapped = capitalizeRole(part);
      if (mapped && !roles.includes(mapped)) roles.push(mapped);
    }
  }
  return {
    primaryRole: roles[0] || 'Fighter',
    secondaryRole: roles[1] || undefined,
  };
}

function parseLanesFromPos(posRecord, p3Record, primaryRole) {
  const lanes = [];
  const roadsort = posRecord?.hero?.data?.roadsort;
  if (Array.isArray(roadsort)) {
    for (const entry of roadsort) {
      if (entry && typeof entry === 'object' && entry.data?.road_sort_title) {
        const mapped = normalizeLaneTitle(entry.data.road_sort_title);
        if (mapped && !lanes.includes(mapped)) lanes.push(mapped);
      }
    }
  }
  if (Array.isArray(p3Record?.laning)) {
    for (const item of p3Record.laning) {
      if (typeof item !== 'string') continue;
      for (const part of item.split(',')) {
        const mapped = normalizeLaneTitle(part);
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

function inferDamageType(id, primaryRole, p3Record) {
  if (HYBRID_OVERRIDE_IDS.has(id)) return 'hybrid';
  if (MAGIC_OVERRIDE_IDS.has(id)) return 'magic';
  if (primaryRole === 'Mage' || primaryRole === 'Support') return 'magic';

  let magicHits = 0;
  let physicalHits = 0;
  if (Array.isArray(p3Record?.skills)) {
    for (const skill of p3Record.skills) {
      const desc = String(skill?.description || '').toLowerCase();
      if (desc.includes('magic damage')) magicHits += 1;
      if (desc.includes('physical damage')) physicalHits += 1;
    }
  }
  if (magicHits > 0 && physicalHits > 0) return 'hybrid';
  if (magicHits > physicalHits) return 'magic';
  return 'physical';
}

function inferStats(p3Record, primaryRole, meta) {
  const attr = p3Record?.attributes || {};
  const durRaw = Number(attr.durability ?? (primaryRole === 'Tank' ? 85 : 50));
  const offRaw = Number(attr.offense ?? (primaryRole === 'Assassin' || primaryRole === 'Marksman' ? 80 : 55));
  const ccRaw = Number(attr.control_effects ?? (primaryRole === 'Tank' || primaryRole === 'Mage' ? 75 : 40));
  const specs = Array.isArray(p3Record?.speciality)
    ? p3Record.speciality.map((s) => String(s).toLowerCase())
    : [];
  const has = (kw) => specs.some((s) => s.includes(kw));

  const metaBoost = meta.tier === 'S+' ? 1 : 0;

  return {
    early: clampStat(
      (primaryRole === 'Marksman' ? 5 : primaryRole === 'Assassin' ? 7.5 : 6.5) +
        (has('poke') || has('damage') ? 1 : 0) +
        metaBoost * 0.5,
    ),
    mid: clampStat(6.5 + (offRaw + durRaw) / 100 + metaBoost * 0.5),
    late: clampStat(
      (primaryRole === 'Marksman' || primaryRole === 'Mage' ? 8.5 : 6.5) +
        (has('finisher') ? 1 : 0),
    ),
    durability: clampStat(durRaw / 10 + (primaryRole === 'Tank' ? 1 : 0)),
    crowdControl: clampStat(ccRaw / 10 + (has('control') ? 1 : 0)),
    mobility: clampStat(
      (primaryRole === 'Assassin' ? 8.5 : primaryRole === 'Tank' ? 4.5 : 6) +
        (has('chase') || has('charge') ? 1.5 : 0),
    ),
    burst: clampStat(
      offRaw / 10 + (has('burst') || has('finisher') ? 1.5 : 0),
    ),
  };
}

function parseNumericHeroIds(rawVal) {
  if (Array.isArray(rawVal)) {
    return rawVal.map((n) => String(n).trim()).filter(Boolean);
  }
  if (typeof rawVal === 'string') {
    return rawVal
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }
  return [];
}

function uniqueCleanIds(candidates, selfId, validIds, maxCount = 6) {
  const result = [];
  const seen = new Set();
  for (const id of candidates) {
    if (!id || id === selfId || seen.has(id) || !validIds.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= maxCount) break;
  }
  return result;
}

function computeHeroMeta(rankData) {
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

  let tier = 'C';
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

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.json();
}

async function main() {
  console.log('Fetching live MLBB meta from arena.rone.dev + supplementary data...');
  const [rankRes, posRes, verRes, p3Res] = await Promise.all([
    fetchJson(RONE_RANK_URL),
    fetchJson(RONE_POSITIONS_URL),
    fetchJson(RONE_VERSION_URL).catch(() => null),
    fetchJson(P3HNDRX_URL).catch(() => null),
  ]);

  const patchVersion =
    verRes?.data?.records?.[0]?.data?.game_version || '2.1.18';

  const rankByHeroNum = new Map();
  for (const rec of rankRes?.data?.records || []) {
    const d = rec?.data;
    if (d && d.main_heroid !== undefined) {
      rankByHeroNum.set(String(d.main_heroid), d);
    }
  }

  const p3ById = new Map();
  for (const item of p3Res?.data || []) {
    if (item?.hero_name && item.hero_name !== 'None') {
      p3ById.set(normalizeId(item.hero_name.trim()), item);
    }
  }

  const posRecords = (posRes?.data?.records || [])
    .map((r) => r?.data)
    .filter((d) => d && d.hero_id && d.hero?.data?.name);

  const numToSlugId = new Map();
  const validIds = new Set();

  for (const pos of posRecords) {
    const id = normalizeId(pos.hero.data.name.trim());
    numToSlugId.set(String(pos.hero_id), id);
    validIds.add(id);
  }

  const heroes = posRecords.map((pos) => {
    const numId = String(pos.hero_id);
    const name = pos.hero.data.name.trim();
    const id = normalizeId(name);
    const rankData = rankByHeroNum.get(numId);
    const p3Record = p3ById.get(id);
    const curated = CURATED_META[id];

    const { primaryRole, secondaryRole } = parseRolesFromPos(pos, p3Record);
    const meta = computeHeroMeta(rankData);
    const lanes = curated?.lanes ?? parseLanesFromPos(pos, p3Record, primaryRole);
    const damageType =
      curated?.damageType ?? inferDamageType(id, primaryRole, p3Record);
    const accentColor =
      curated?.accentColor ?? ROLE_COLORS[primaryRole] ?? '#38BDF8';

    const specs = Array.isArray(p3Record?.speciality)
      ? p3Record.speciality.filter(Boolean).slice(0, 2)
      : [];
    const title =
      curated?.title ??
      (specs.length > 0 ? specs.join(' • ') : `${primaryRole} Hero`);

    const stats = curated?.stats ?? inferStats(p3Record, primaryRole, meta);

    const officialStrong = parseNumericHeroIds(pos.relation?.strong?.target_hero_id)
      .map((n) => numToSlugId.get(n));
    const officialWeak = parseNumericHeroIds(pos.relation?.weak?.target_hero_id)
      .map((n) => numToSlugId.get(n));
    const officialAssist = parseNumericHeroIds(pos.relation?.assist?.target_hero_id)
      .map((n) => numToSlugId.get(n));

    const counters = uniqueCleanIds(
      [...(curated?.counters ?? []), ...officialStrong],
      id,
      validIds,
      6,
    );
    const counteredBy = uniqueCleanIds(
      [...(curated?.counteredBy ?? []), ...officialWeak],
      id,
      validIds,
      6,
    );
    const synergies = uniqueCleanIds(
      [...(curated?.synergies ?? []), ...officialAssist],
      id,
      validIds,
      6,
    );

    const imageUrl =
      decodePortraitUrl(rankData?.main_hero?.data?.head) ||
      decodePortraitUrl(pos.hero?.data?.smallmap) ||
      decodePortraitUrl(p3Record?.portrait);

    return {
      id,
      slug: id.replace(/_/g, '-'),
      name,
      title,
      primaryRole,
      ...(secondaryRole ? { secondaryRole } : {}),
      lanes,
      damageType,
      accentColor,
      ...(imageUrl ? { imageUrl } : {}),
      meta,
      stats,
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

  const payload = {
    metaSnapshot: {
      patchVersion,
      syncedAt: new Date().toISOString(),
      rankScope: 'Mythical Glory (7d)',
      source: 'arena.rone.dev (Official MLBB Stats)',
    },
    heroes,
  };

  await fs.writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const withImages = heroes.filter((h) => Boolean(h.imageUrl)).length;
  const sPlus = heroes.filter((h) => h.meta.tier === 'S+').map((h) => h.name);
  console.log(
    `Synced ${heroes.length} MLBB heroes (Patch ${patchVersion}, ${withImages}/${heroes.length} portraits) -> ${OUT_PATH}`,
  );
  console.log(`S+ Tier (${sPlus.length}): ${sPlus.join(', ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
