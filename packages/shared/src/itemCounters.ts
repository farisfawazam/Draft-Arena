import { getHeroById } from './heroes';
import type { Hero, ItemCounterAdvice, TeamAnalysis } from './types';

interface CounterItemRule {
  itemName: string;
  category: ItemCounterAdvice['category'];
  heroIds: Set<string>;
  minBurstMatch?: boolean;
  reason: string;
  fallbackCheck?: (enemies: Hero[], analysis: TeamAnalysis) => string[];
}

const COUNTER_RULES: CounterItemRule[] = [
  {
    itemName: 'Dominance Ice / Sea Halberd',
    category: 'Anti-Heal',
    heroIds: new Set([
      'estes',
      'angela',
      'floryn',
      'rafaela',
      'fredrinn',
      'yu_zhong',
      'uranus',
      'ruby',
      'alice',
      'esmeralda',
      'cici',
      'terizla',
      'alucard',
      'lukas',
      'kalea',
    ]),
    reason: 'Cuts enemy HP regen, healing & shield sustain by 50% in teamfights.',
  },
  {
    itemName: "Athena's Shield",
    category: 'Defense',
    heroIds: new Set([
      'eudora',
      'pharsa',
      'kagura',
      'novaria',
      'vale',
      'kadita',
      'zetian',
      'lunox',
      'cecilion',
      'xavier',
      'selena',
      'gusion',
      'aamon',
      'aurora',
      'vexana',
    ]),
    reason: 'Absorbs sudden magic burst combos with 25% magic damage reduction.',
  },
  {
    itemName: 'Radiant Armor',
    category: 'Defense',
    heroIds: new Set([
      'zhuxin',
      'chang_e',
      'kimmy',
      'harith',
      'joy',
      'valir',
      'yve',
      'natan',
      'odette',
      'gord',
      'zhask',
      'lylia',
    ]),
    reason: 'Stacks continuous magic defense against sustained poke/DPS mages.',
    fallbackCheck: (enemies, analysis) =>
      analysis.magicCount >= 2
        ? enemies.filter((h) => h.damageType === 'magic').map((h) => h.id)
        : [],
  },
  {
    itemName: 'Antique Cuirass',
    category: 'Defense',
    heroIds: new Set([
      'fanny',
      'ling',
      'hayabusa',
      'nolan',
      'lancelot',
      'hirara',
      'suyou',
      'paquito',
      'brody',
      'granger',
      'saber',
      'yin',
      'benedetta',
      'arlott',
    ]),
    reason: 'Reduces physical skill damage from mobile assassins & fighters.',
  },
  {
    itemName: 'Blade Armor',
    category: 'Defense',
    heroIds: new Set([
      'obsidia',
      'claude',
      'miya',
      'moskov',
      'wanwan',
      'karrie',
      'melissa',
      'hanabi',
      'layla',
      'bruno',
      'irithel',
      'sun',
      'masha',
      'argus',
      'ziyong',
    ]),
    reason: 'Reflects basic-attack DPS and reduces critical damage from carries.',
    fallbackCheck: (enemies) =>
      enemies.filter((h) => h.primaryRole === 'Marksman').map((h) => h.id),
  },
  {
    itemName: 'Wind of Nature',
    category: 'Utility',
    heroIds: new Set([
      'hirara',
      'fanny',
      'hayabusa',
      'nolan',
      'saber',
      'ling',
      'lancelot',
      'claude',
      'moskov',
      'obsidia',
      'masha',
    ]),
    reason: '2s Physical Damage immunity for Marksmen vs burst dive threats.',
  },
  {
    itemName: 'Winter Crown',
    category: 'Utility',
    heroIds: new Set([
      'hayabusa',
      'fanny',
      'saber',
      'eudora',
      'kadita',
      'hirara',
      'kaja',
      'franco',
      'marcel',
      'yin',
    ]),
    reason: 'Freeze active dodges fatal lock-on ultimates & dive combos.',
  },
  {
    itemName: 'Tough Boots / Purify',
    category: 'Spell',
    heroIds: new Set([
      'tigreal',
      'atlas',
      'khufra',
      'minotaur',
      'belerick',
      'franco',
      'kaja',
      'carmilla',
      'gloo',
      'marcel',
      'zhuxin',
      'guinevere',
    ]),
    reason: 'Reduces crowd-control duration or cleanses hard teamfight setups.',
    fallbackCheck: (enemies, analysis) =>
      analysis.ccAvg >= 7
        ? enemies.filter((h) => h.stats.crowdControl >= 7).map((h) => h.id)
        : [],
  },
];

export function recommendCounterItems(
  enemyHeroIds: (string | null)[],
  enemyAnalysis: TeamAnalysis,
): ItemCounterAdvice[] {
  const enemies = enemyHeroIds
    .map((id) => getHeroById(id))
    .filter((hero): hero is Hero => Boolean(hero));

  if (enemies.length === 0) return [];

  const adviceList: ItemCounterAdvice[] = [];

  for (const rule of COUNTER_RULES) {
    const matched = new Set<string>();
    for (const enemy of enemies) {
      if (rule.heroIds.has(enemy.id)) {
        matched.add(enemy.id);
      }
    }
    if (matched.size === 0 && rule.fallbackCheck) {
      for (const id of rule.fallbackCheck(enemies, enemyAnalysis)) {
        matched.add(id);
      }
    }
    if (matched.size === 0) continue;

    const targetHeroIds = Array.from(matched);
    const priority: ItemCounterAdvice['priority'] =
      targetHeroIds.length >= 2 || rule.category === 'Anti-Heal'
        ? 'High'
        : 'Medium';

    adviceList.push({
      itemName: rule.itemName,
      category: rule.category,
      priority,
      targetHeroIds,
      reason: rule.reason,
    });
  }

  adviceList.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority === 'High' ? -1 : 1;
    }
    return b.targetHeroIds.length - a.targetHeroIds.length;
  });

  return adviceList.slice(0, 5);
}
