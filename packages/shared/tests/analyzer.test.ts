import { describe, expect, it } from 'vitest';
import {
  analyzeDraft,
  analyzeTeam,
  chooseBotHero,
  createInitialRoomState,
  getHeroById,
  HEROES,
  META_SNAPSHOT_INFO,
  recommendCounterItems,
  recommendHeroes,
  startDraftRoom,
} from '../src';

describe('analyzer', () => {
  it('contains full MLBB roster (125+ heroes) with portraits, live meta stats, and valid matchup IDs', () => {
    expect(HEROES.length).toBeGreaterThanOrEqual(125);
    expect(META_SNAPSHOT_INFO.patchVersion.length).toBeGreaterThan(0);

    const withImages = HEROES.filter(
      (h) => typeof h.imageUrl === 'string' && h.imageUrl.startsWith('https://'),
    );
    expect(withImages.length / HEROES.length).toBeGreaterThanOrEqual(0.98);

    const idSet = new Set(HEROES.map((h) => h.id));
    for (const hero of HEROES) {
      expect(['S+', 'S', 'A', 'B', 'C']).toContain(hero.meta.tier);
      expect(hero.meta.winRate).toBeGreaterThan(0);
      expect(hero.meta.metaScore).toBeGreaterThanOrEqual(10);
      for (const c of [...hero.counters, ...hero.counteredBy, ...hero.synergies]) {
        expect(idSet.has(c)).toBe(true);
      }
    }
  });

  it('prioritizes S+ high ban-rate heroes during Ban Phase', () => {
    const state = startDraftRoom(
      createInitialRoomState({
        code: 'BAN001',
        mode: 'tournament_10ban',
        controlMode: 'solo',
        turnSeconds: 30,
        blueTeamName: 'Blue',
        redTeamName: 'Red',
      }),
    );

    // Step 0 is Blue Ban 1
    const recs = recommendHeroes(state, 'blue', 5);
    expect(recs.length).toBe(5);
    const topHero = getHeroById(recs[0]?.heroId);
    expect(topHero).toBeDefined();
    expect(topHero!.meta.tier).toBe('S+');
    expect(topHero!.meta.banRate).toBeGreaterThanOrEqual(30);
  });

  it('detects all-physical damage and missing-lane warnings', () => {
    const analysis = analyzeTeam(
      ['ling', 'paquito', 'claude', 'brody', null],
      'blue',
    );
    expect(analysis.magicCount).toBe(0);
    expect(analysis.warnings).toContain(
      'All Physical damage — vulnerable to armor stacking',
    );
    expect(analysis.missingLanes).toContain('Mid');
    expect(analysis.missingLanes).toContain('Roam');
  });

  it('recommends Khufra strongly against high-mobility Fanny + Ling in Pick Phase', () => {
    let state = startDraftRoom(
      createInitialRoomState({
        code: 'REC001',
        mode: 'ranked_6ban',
        controlMode: 'solo',
        turnSeconds: 30,
        blueTeamName: 'Blue',
        redTeamName: 'Red',
      }),
    );
    state = {
      ...state,
      currentStepIndex: 6, // Pick Phase (Blue Pick 1)
      redPicks: ['fanny', 'ling', null, null, null],
      bluePicks: ['pharsa', null, null, null, null],
    };

    const recs = recommendHeroes(state, 'blue', 5);
    expect(recs[0]?.heroId).toBe('khufra');
    expect(recs[0]?.counterTargets).toEqual(
      expect.arrayContaining(['fanny', 'ling']),
    );
  });

  it('recommends Diggie strongly against heavy-CC frontline lineup in Pick Phase', () => {
    let state = startDraftRoom(
      createInitialRoomState({
        code: 'REC002',
        mode: 'ranked_6ban',
        controlMode: 'solo',
        turnSeconds: 30,
        blueTeamName: 'Blue',
        redTeamName: 'Red',
      }),
    );
    state = {
      ...state,
      currentStepIndex: 6, // Pick Phase (Blue Pick 1)
      redPicks: ['tigreal', 'khufra', 'fredrinn', null, null],
      bluePicks: ['claude', null, null, null, null],
    };

    const recs = recommendHeroes(state, 'blue', 5);
    expect(recs[0]?.heroId).toBe('diggie');
  });

  it('produces deterministic DraftAnalysisReport with key matchups', () => {
    let state = startDraftRoom(
      createInitialRoomState({
        code: 'ANL001',
        mode: 'ranked_6ban',
        controlMode: 'solo',
        turnSeconds: 30,
        blueTeamName: 'ONIC',
        redTeamName: 'RRQ',
      }),
    );
    state = {
      ...state,
      status: 'completed',
      bluePicks: ['fredrinn', 'khufra', 'pharsa', 'claude', 'yu_zhong'],
      redPicks: ['fanny', 'ling', 'valentina', 'karrie', 'tigreal'],
    };

    const report = analyzeDraft(state);
    expect(report.blueAdvantageScore).toBeGreaterThanOrEqual(-100);
    expect(report.blueAdvantageScore).toBeLessThanOrEqual(100);
    expect(report.keyMatchups.length).toBeGreaterThan(0);
    expect(report.nextRecommendations).toEqual([]);
    expect(report.summary.length).toBeGreaterThan(10);
    expect(['blue', 'red', 'even']).toContain(report.verdict.winnerSide);
    expect(['S', 'A', 'B', 'C']).toContain(report.verdict.draftGrades.blue);
    expect(['S', 'A', 'B', 'C']).toContain(report.verdict.draftGrades.red);
    expect(report.verdict.winConditions.blue.length).toBeGreaterThan(0);
    expect(report.verdict.biggestThreats.blueWatchOut.length).toBeGreaterThan(0);
    expect(report.verdict.takeaways.length).toBeGreaterThan(0);
  });

  it('recommends accurate MLBB counter items for enemy compositions', () => {
    const enemyPicks = ['estes', 'fredrinn', 'eudora', 'obsidia', 'tigreal'];
    const enemyAnalysis = analyzeTeam(enemyPicks, 'red');
    const items = recommendCounterItems(enemyPicks, enemyAnalysis);
    const names = items.map((i) => i.itemName);

    expect(names).toContain('Dominance Ice / Sea Halberd');
    expect(names).toContain("Athena's Shield");
    expect(names).toContain('Blade Armor');
  });

  it('selects top recommendation deterministically in Pro Bot difficulty', () => {
    const state = startDraftRoom(
      createInitialRoomState({
        code: 'BOT001',
        mode: 'ranked_6ban',
        controlMode: 'bot',
        botSide: 'red',
        botDifficulty: 'pro',
        turnSeconds: 30,
        blueTeamName: 'Player',
        redTeamName: 'DraftBot Pro',
      }),
    );

    const recs = recommendHeroes(state, 'blue', 1);
    const picked = chooseBotHero(state);
    expect(picked).toBe(recs[0]?.heroId);
  });
});
