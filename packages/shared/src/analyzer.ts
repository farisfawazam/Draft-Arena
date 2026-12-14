import { getCurrentStep, getUnavailableHeroIds } from './draftEngine';
import { getHeroById, HEROES } from './heroes';
import { recommendCounterItems } from './itemCounters';
import type {
  DraftAnalysisReport,
  DraftGrade,
  DraftRoomState,
  DraftVerdict,
  Hero,
  HeroRecommendation,
  KeyMatchup,
  Lane,
  Side,
  TeamAnalysis,
} from './types';

export const ALL_LANES: Lane[] = ['EXP', 'Jungle', 'Mid', 'Gold', 'Roam'];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function resolveLaneCoverage(heroes: Hero[]): {
  coveredLanes: Lane[];
  missingLanes: Lane[];
} {
  if (heroes.length === 0) {
    return { coveredLanes: [], missingLanes: [...ALL_LANES] };
  }

  let bestMask = 0;
  let bestCount = 0;

  function backtrack(heroIdx: number, usedMask: number, count: number): void {
    if (count > bestCount) {
      bestCount = count;
      bestMask = usedMask;
    }
    if (heroIdx >= heroes.length || bestCount === ALL_LANES.length) {
      return;
    }

    const hero = heroes[heroIdx];
    if (!hero) return;

    for (const lane of hero.lanes) {
      const bit = 1 << ALL_LANES.indexOf(lane);
      if ((usedMask & bit) === 0) {
        backtrack(heroIdx + 1, usedMask | bit, count + 1);
      }
    }
    // Also allow hero to flex or overlap without claiming a new lane
    backtrack(heroIdx + 1, usedMask, count);
  }

  backtrack(0, 0, 0);

  const coveredLanes = ALL_LANES.filter(
    (_, idx) => (bestMask & (1 << idx)) !== 0,
  );
  const missingLanes = ALL_LANES.filter(
    (_, idx) => (bestMask & (1 << idx)) === 0,
  );

  return { coveredLanes, missingLanes };
}

export function analyzeTeam(
  heroIds: (string | null)[],
  side: Side,
): TeamAnalysis {
  const heroes = heroIds
    .map((id) => getHeroById(id))
    .filter((hero): hero is Hero => Boolean(hero));

  const count = heroes.length;
  const { coveredLanes, missingLanes } = resolveLaneCoverage(heroes);

  if (count === 0) {
    return {
      side,
      physicalCount: 0,
      magicCount: 0,
      hybridCount: 0,
      durabilityAvg: 0,
      ccAvg: 0,
      mobilityAvg: 0,
      burstAvg: 0,
      earlyAvg: 0,
      midAvg: 0,
      lateAvg: 0,
      coveredLanes,
      missingLanes,
      warnings: [],
      strengths: [],
    };
  }

  let physicalCount = 0;
  let magicCount = 0;
  let hybridCount = 0;
  let durabilitySum = 0;
  let ccSum = 0;
  let mobilitySum = 0;
  let burstSum = 0;
  let earlySum = 0;
  let midSum = 0;
  let lateSum = 0;

  for (const hero of heroes) {
    if (hero.damageType === 'physical') physicalCount += 1;
    else if (hero.damageType === 'magic') magicCount += 1;
    else hybridCount += 1;

    durabilitySum += hero.stats.durability;
    ccSum += hero.stats.crowdControl;
    mobilitySum += hero.stats.mobility;
    burstSum += hero.stats.burst;
    earlySum += hero.stats.early;
    midSum += hero.stats.mid;
    lateSum += hero.stats.late;
  }

  const durabilityAvg = round1(durabilitySum / count);
  const ccAvg = round1(ccSum / count);
  const mobilityAvg = round1(mobilitySum / count);
  const burstAvg = round1(burstSum / count);
  const earlyAvg = round1(earlySum / count);
  const midAvg = round1(midSum / count);
  const lateAvg = round1(lateSum / count);

  const warnings: string[] = [];
  const strengths: string[] = [];

  if (count >= 3 && magicCount === 0 && hybridCount === 0) {
    warnings.push('All Physical damage — vulnerable to armor stacking');
  }
  if (count >= 3 && physicalCount === 0 && hybridCount === 0) {
    warnings.push('All Magic damage — vulnerable to magic defense stacking');
  }
  if (count >= 3 && ccAvg < 4.5) {
    warnings.push('Low Crowd Control — difficult to catch mobile enemies');
  }
  if (count >= 3 && durabilityAvg < 4.8) {
    warnings.push('Low Frontline Durability — team lacks tankiness');
  }
  if (count >= 4 && missingLanes.includes('Roam')) {
    warnings.push('Missing Roam / Frontliner');
  }
  if (count >= 4 && missingLanes.length > 0) {
    warnings.push(`Unfilled lanes: ${missingLanes.join(', ')}`);
  }

  if (ccAvg >= 7) {
    strengths.push('Strong Crowd Control & teamfight engage');
  }
  if (durabilityAvg >= 7) {
    strengths.push('Sturdy Frontline & zone control');
  }
  if (mobilityAvg >= 7.5) {
    strengths.push('High Map Mobility & pick-off potential');
  }
  if (burstAvg >= 8) {
    strengths.push('Explosive Burst Damage');
  }
  if (earlyAvg >= 7.5) {
    strengths.push('Dominant Early-Game Pressure');
  }
  if (lateAvg >= 8.5) {
    strengths.push('Strong Late-Game Scaling');
  }
  if (count === 5 && missingLanes.length === 0) {
    strengths.push('Complete 5-Lane Composition');
  }

  return {
    side,
    physicalCount,
    magicCount,
    hybridCount,
    durabilityAvg,
    ccAvg,
    mobilityAvg,
    burstAvg,
    earlyAvg,
    midAvg,
    lateAvg,
    coveredLanes,
    missingLanes,
    warnings,
    strengths,
  };
}

export function recommendHeroes(
  state: DraftRoomState,
  forSide: Side,
  limit = 5,
): HeroRecommendation[] {
  const unavailable = getUnavailableHeroIds(state);
  const allyIds = forSide === 'blue' ? state.bluePicks : state.redPicks;
  const enemyIds = forSide === 'blue' ? state.redPicks : state.bluePicks;

  const allies = allyIds
    .map((id) => getHeroById(id))
    .filter((hero): hero is Hero => Boolean(hero));
  const enemies = enemyIds
    .map((id) => getHeroById(id))
    .filter((hero): hero is Hero => Boolean(hero));

  const allyAnalysis = analyzeTeam(allyIds, forSide);
  const enemyAnalysis = analyzeTeam(enemyIds, forSide === 'blue' ? 'red' : 'blue');
  const step = getCurrentStep(state);
  const isBanPhase = Boolean(step && step.type === 'ban' && step.side === forSide);

  const recommendations: HeroRecommendation[] = [];

  for (const hero of HEROES) {
    if (unavailable.has(hero.id)) continue;

    let score = 0;
    const reasons: string[] = [];
    const counterTargets: string[] = [];
    const synergyPartners: string[] = [];

    if (isBanPhase) {
      // Ban-Phase scoring: prioritize high-ban-rate S+ threats, ally counters, and enemy synergy denials
      score += round1(hero.meta.banRate * 0.9 + hero.meta.metaScore * 0.45);

      if (
        hero.meta.tier === 'S+' ||
        hero.meta.tier === 'S' ||
        hero.meta.banRate >= 20
      ) {
        reasons.push(`${hero.meta.tier} Priority Ban (${hero.meta.banRate}% BR)`);
      }

      for (const ally of allies) {
        if (
          hero.counters.includes(ally.id) ||
          ally.counteredBy.includes(hero.id)
        ) {
          score += 28;
          counterTargets.push(ally.id);
          reasons.push(`Counters your ${ally.name}`);
        }
      }

      for (const enemy of enemies) {
        if (
          hero.synergies.includes(enemy.id) ||
          enemy.synergies.includes(hero.id)
        ) {
          score += 18;
          synergyPartners.push(enemy.id);
          reasons.push(`Denies ${enemy.name} synergy`);
        }
      }

      if (enemies.length >= 2 && enemyAnalysis.missingLanes.length > 0) {
        const targetLanes = hero.lanes.filter((lane) =>
          enemyAnalysis.missingLanes.includes(lane),
        );
        if (
          targetLanes.length > 0 &&
          (hero.meta.tier === 'S+' ||
            hero.meta.tier === 'S' ||
            hero.meta.winRate >= 52)
        ) {
          score += 16;
          reasons.push(`Targets enemy's unfilled ${targetLanes[0]}`);
        } else if (targetLanes.length === 0) {
          score -= 14;
        }
      }

      if (reasons.length === 0) {
        reasons.push(`${hero.meta.winRate}% WR • ${hero.lanes[0]}`);
      }

      recommendations.push({
        heroId: hero.id,
        score: round1(score),
        reasons: reasons.slice(0, 3),
        counterTargets,
        synergyPartners,
      });
      continue;
    }

    // Pick-Phase scoring
    // 1. Counter bonus against opponent's picked heroes (+30 each)
    for (const enemy of enemies) {
      if (
        hero.counters.includes(enemy.id) ||
        enemy.counteredBy.includes(hero.id)
      ) {
        score += 30;
        counterTargets.push(enemy.id);
        reasons.push(`Counters ${enemy.name}`);
      }

      // 2. Counter penalty if countered by opponent's picked heroes (-22 each)
      if (
        hero.counteredBy.includes(enemy.id) ||
        enemy.counters.includes(hero.id)
      ) {
        score -= 22;
      }
    }

    // 3. Synergy bonus with allied picks (+18 each)
    for (const ally of allies) {
      if (
        hero.synergies.includes(ally.id) ||
        ally.synergies.includes(hero.id)
      ) {
        score += 18;
        synergyPartners.push(ally.id);
        reasons.push(`Synergizes with ${ally.name}`);
      }
    }

    // 4. Missing-lane fill bonus (+20) & lane-overlap guard (-26)
    const fillableMissing = hero.lanes.filter((lane) =>
      allyAnalysis.missingLanes.includes(lane),
    );
    if (fillableMissing.length > 0 && allies.length < 5) {
      score += 20;
      if (allies.length > 0) {
        reasons.push(`Fills ${fillableMissing[0]}`);
      }
    } else if (allies.length >= 1 && allyAnalysis.missingLanes.length > 0) {
      score -= 26;
    }

    // 5. Damage-balance bonus (+12)
    if (
      allies.length >= 1 &&
      allyAnalysis.magicCount === 0 &&
      allyAnalysis.hybridCount === 0 &&
      (hero.damageType === 'magic' || hero.damageType === 'hybrid')
    ) {
      score += 12;
      reasons.push('Balances Magic damage');
    } else if (
      allies.length >= 1 &&
      allyAnalysis.physicalCount === 0 &&
      allyAnalysis.hybridCount === 0 &&
      (hero.damageType === 'physical' || hero.damageType === 'hybrid')
    ) {
      score += 12;
      reasons.push('Balances Physical damage');
    }

    // 6. Frontline / CC gap bonus (+10)
    if (
      allies.length >= 1 &&
      (allyAnalysis.durabilityAvg < 5.5 || allyAnalysis.ccAvg < 5) &&
      (hero.stats.durability >= 8 || hero.stats.crowdControl >= 8)
    ) {
      score += 10;
      reasons.push('Adds frontline & CC');
    }

    // 7. Anti-CC disengage bonus against heavy crowd-control enemy lineups
    if (
      enemies.length >= 2 &&
      enemyAnalysis.ccAvg >= 7.5 &&
      hero.id === 'diggie'
    ) {
      score += 12;
      reasons.push('Anti-CC disengage vs heavy CC');
    }

    // 8. Live Mythical Glory meta priority bonus (~2 to 22 pts)
    score += round1(hero.meta.metaScore * 0.22);
    if (hero.meta.tier === 'S+' || hero.meta.tier === 'S') {
      reasons.push(`${hero.meta.tier} Meta • ${hero.meta.winRate}% WR`);
    }

    // Small baseline stat tie-breaker (0 - 6 pts)
    const statPower =
      (hero.stats.early +
        hero.stats.mid +
        hero.stats.late +
        hero.stats.durability +
        hero.stats.crowdControl +
        hero.stats.mobility +
        hero.stats.burst) /
      10;
    score += round1(statPower);

    if (reasons.length === 0) {
      reasons.push(`Strong ${hero.lanes[0]} ${hero.primaryRole}`);
    }

    recommendations.push({
      heroId: hero.id,
      score: round1(score),
      reasons: reasons.slice(0, 3),
      counterTargets,
      synergyPartners,
    });
  }

  recommendations.sort((a, b) => b.score - a.score);
  return recommendations.slice(0, limit);
}

function gradeTeam(
  team: TeamAnalysis,
  heroCount: number,
  synergyCount: number,
): DraftGrade {
  if (heroCount === 0) return 'B';
  let pts = 60;
  pts += team.coveredLanes.length * 4;
  pts += team.strengths.length * 5;
  pts += synergyCount * 4;
  pts -= team.warnings.length * 10;
  if (team.physicalCount > 0 && team.magicCount > 0) pts += 6;
  if (pts >= 85) return 'S';
  if (pts >= 72) return 'A';
  if (pts >= 56) return 'B';
  return 'C';
}

function deriveWinConditions(team: TeamAnalysis, heroes: Hero[]): string[] {
  if (heroes.length === 0) {
    return ['Lock balanced core & roamer first before revealing side-lane counters.'];
  }
  const conditions: string[] = [];
  if (team.earlyAvg >= 7.2) {
    conditions.push('Invade jungle early & contest first Turtle with high early-game tempo.');
  }
  if (team.lateAvg >= 8.2) {
    conditions.push('Protect late-game carry farm and scale safely to Lord dances.');
  }
  if (team.ccAvg >= 6.8) {
    conditions.push('Force 5v5 objective teamfights using layered crowd-control engage.');
  }
  if (team.mobilityAvg >= 7.2) {
    conditions.push('Split-push side lanes and punish isolated targets with fast rotations.');
  }
  if (team.durabilityAvg >= 6.8 && conditions.length < 3) {
    conditions.push('Play front-to-back teamfights behind sturdy frontline peel.');
  }
  if (conditions.length === 0) {
    conditions.push('Play around mid-game item spikes and disciplined lane wave control.');
  }
  return conditions.slice(0, 3);
}

function deriveThreats(enemyHeroes: Hero[]): string[] {
  if (enemyHeroes.length === 0) {
    return ['No enemy picks locked yet.'];
  }
  const ranked = [...enemyHeroes].sort((a, b) => {
    const scoreA = a.meta.metaScore + a.stats.burst * 3 + a.stats.crowdControl * 2;
    const scoreB = b.meta.metaScore + b.stats.burst * 3 + b.stats.crowdControl * 2;
    return scoreB - scoreA;
  });

  return ranked.slice(0, 2).map((h) => {
    if (h.stats.burst >= 8) {
      return `${h.name} (${h.meta.tier} ${h.primaryRole}) — waspadai burst damage ke backline`;
    }
    if (h.stats.crowdControl >= 8) {
      return `${h.name} (${h.meta.tier} ${h.primaryRole}) — jaga jarak dari inisiasi CC area`;
    }
    return `${h.name} (${h.meta.tier} ${h.primaryRole}) — pantau rotasi & objektifnya`;
  });
}

function buildDraftVerdict(params: {
  state: DraftRoomState;
  blue: TeamAnalysis;
  red: TeamAnalysis;
  blueHeroes: Hero[];
  redHeroes: Hero[];
  blueSynergy: number;
  redSynergy: number;
  blueMatchupEdge: number;
  blueAdvantageScore: number;
}): DraftVerdict {
  const {
    state,
    blue,
    red,
    blueHeroes,
    redHeroes,
    blueSynergy,
    redSynergy,
    blueMatchupEdge,
    blueAdvantageScore,
  } = params;

  const blueGrade = gradeTeam(blue, blueHeroes.length, blueSynergy);
  const redGrade = gradeTeam(red, redHeroes.length, redSynergy);

  const absEdge = Math.abs(blueAdvantageScore);
  const winnerSide: Side | 'even' =
    blueAdvantageScore >= 10 ? 'blue' : blueAdvantageScore <= -10 ? 'red' : 'even';
  const confidence: DraftVerdict['confidence'] =
    absEdge >= 28 ? 'Decisive Edge' : absEdge >= 10 ? 'Slight Edge' : 'Skill Matchup';

  let headline = 'Draft seimbang — eksekusi micro & kontrol objektif jadi penentu.';
  if (blueHeroes.length === 0 && redHeroes.length === 0) {
    headline = 'Menunggu hero pertama di-pick untuk menghitung kesimpulan draft.';
  } else if (winnerSide === 'blue') {
    headline = `${state.blueTeamName} unggul di fase draft (+${blueAdvantageScore}) berkat komposisi & counter yang lebih solid.`;
  } else if (winnerSide === 'red') {
    headline = `${state.redTeamName} unggul di fase draft (+${absEdge}) dengan matchup counter & setup yang lebih kuat.`;
  }

  const takeaways: string[] = [];
  if (blueHeroes.length > 0 || redHeroes.length > 0) {
    if (blueMatchupEdge > 0) {
      takeaways.push(`${state.blueTeamName} menang ${blueMatchupEdge} counter matchup langsung terhadap lawan.`);
    } else if (blueMatchupEdge < 0) {
      takeaways.push(`${state.redTeamName} menang ${Math.abs(blueMatchupEdge)} counter matchup langsung terhadap lawan.`);
    } else {
      takeaways.push('Kedua tim memiliki pertukaran counter matchup yang relatif berimbang.');
    }

    if (blue.warnings.length > 0) {
      takeaways.push(`${state.blueTeamName} perlu waspada: ${blue.warnings[0]}.`);
    }
    if (red.warnings.length > 0) {
      takeaways.push(`${state.redTeamName} punya celah: ${red.warnings[0]}.`);
    }
    if (takeaways.length < 3) {
      const ccLeader =
        blue.ccAvg >= red.ccAvg ? state.blueTeamName : state.redTeamName;
      takeaways.push(`${ccLeader} unggul dalam kontrol teamfight & inisiasi CC.`);
    }
  } else {
    takeaways.push('Gunakan Ban Phase untuk menutup hero S+ ber-ban-rate tinggi atau yang meng-counter rencana komposisi tim.');
  }

  return {
    winnerSide,
    confidence,
    headline,
    draftGrades: { blue: blueGrade, red: redGrade },
    winConditions: {
      blue: deriveWinConditions(blue, blueHeroes),
      red: deriveWinConditions(red, redHeroes),
    },
    biggestThreats: {
      blueWatchOut: deriveThreats(redHeroes),
      redWatchOut: deriveThreats(blueHeroes),
    },
    takeaways: takeaways.slice(0, 4),
  };
}

export function analyzeDraft(state: DraftRoomState): DraftAnalysisReport {
  const blue = analyzeTeam(state.bluePicks, 'blue');
  const red = analyzeTeam(state.redPicks, 'red');

  const blueHeroes = state.bluePicks
    .map((id) => getHeroById(id))
    .filter((h): h is Hero => Boolean(h));
  const redHeroes = state.redPicks
    .map((id) => getHeroById(id))
    .filter((h): h is Hero => Boolean(h));

  const keyMatchups: KeyMatchup[] = [];
  let blueMatchupEdge = 0;

  for (const bHero of blueHeroes) {
    for (const rHero of redHeroes) {
      const blueBeatsRed =
        bHero.counters.includes(rHero.id) || rHero.counteredBy.includes(bHero.id);
      const redBeatsBlue =
        rHero.counters.includes(bHero.id) || bHero.counteredBy.includes(rHero.id);

      if (blueBeatsRed && !redBeatsBlue) {
        blueMatchupEdge += 1;
        keyMatchups.push({
          blueHeroId: bHero.id,
          redHeroId: rHero.id,
          winner: 'blue',
          reason: `${bHero.name} counters ${rHero.name}`,
        });
      } else if (redBeatsBlue && !blueBeatsRed) {
        blueMatchupEdge -= 1;
        keyMatchups.push({
          blueHeroId: bHero.id,
          redHeroId: rHero.id,
          winner: 'red',
          reason: `${rHero.name} counters ${bHero.name}`,
        });
      }
    }
  }

  const countSynergies = (heroes: Hero[]): number => {
    let total = 0;
    for (let i = 0; i < heroes.length; i += 1) {
      for (let j = i + 1; j < heroes.length; j += 1) {
        const a = heroes[i];
        const b = heroes[j];
        if (!a || !b) continue;
        if (a.synergies.includes(b.id) || b.synergies.includes(a.id)) {
          total += 1;
        }
      }
    }
    return total;
  };

  const blueSynergy = countSynergies(blueHeroes);
  const redSynergy = countSynergies(redHeroes);

  const compScore = (team: TeamAnalysis, heroCount: number): number => {
    if (heroCount === 0) return 0;
    let s = 0;
    s += team.coveredLanes.length * 4;
    s -= team.warnings.length * 7;
    s += team.strengths.length * 4;
    s += (team.ccAvg + team.durabilityAvg) * 0.8;
    return s;
  };

  const avgMeta = (heroes: Hero[]): number => {
    if (heroes.length === 0) return 0;
    return heroes.reduce((sum, h) => sum + h.meta.metaScore, 0) / heroes.length;
  };

  const rawAdvantage =
    blueMatchupEdge * 14 +
    (blueSynergy - redSynergy) * 7 +
    (compScore(blue, blueHeroes.length) - compScore(red, redHeroes.length)) +
    (avgMeta(blueHeroes) - avgMeta(redHeroes)) * 0.15;

  const blueAdvantageScore = Math.round(clamp(rawAdvantage, -100, 100));

  let summary = 'Draft is currently even — both squads have balanced options.';
  if (blueHeroes.length === 0 && redHeroes.length === 0) {
    summary = 'Waiting for first hero picks to evaluate team compositions.';
  } else if (blueAdvantageScore >= 15) {
    summary = `${state.blueTeamName} holds a draft edge (+${blueAdvantageScore}) with favorable counter matchups and composition balance.`;
  } else if (blueAdvantageScore <= -15) {
    summary = `${state.redTeamName} holds a draft edge (+${Math.abs(blueAdvantageScore)}) with stronger counter coverage and teamfight setup.`;
  } else {
    summary = `Evenly matched draft (${blueAdvantageScore >= 0 ? '+' : ''}${blueAdvantageScore}) — execution and laning priority will decide the match.`;
  }

  const currentStep = getCurrentStep(state);
  const nextSide: Side = currentStep ? currentStep.side : 'blue';
  const nextRecommendations =
    state.status === 'completed' ? [] : recommendHeroes(state, nextSide, 5);

  const verdict = buildDraftVerdict({
    state,
    blue,
    red,
    blueHeroes,
    redHeroes,
    blueSynergy,
    redSynergy,
    blueMatchupEdge,
    blueAdvantageScore,
  });

  return {
    blue,
    red,
    blueAdvantageScore,
    summary,
    verdict,
    keyMatchups: keyMatchups.slice(0, 8),
    nextRecommendations,
    blueCounterItems: recommendCounterItems(state.redPicks, red),
    redCounterItems: recommendCounterItems(state.bluePicks, blue),
  };
}
