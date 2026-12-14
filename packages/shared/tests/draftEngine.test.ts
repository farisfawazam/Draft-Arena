import { describe, expect, it } from 'vitest';
import {
  applyDraftAction,
  canLockHero,
  createInitialRoomState,
  getCurrentStep,
  getDraftSequence,
  HEROES,
  startDraftRoom,
} from '../src';

describe('draftEngine', () => {
  it('defines exact 16-step sequence for ranked_6ban', () => {
    const seq = getDraftSequence('ranked_6ban');
    expect(seq).toHaveLength(16);
    expect(seq.slice(0, 6).map((s) => `${s.side}:${s.type}`)).toEqual([
      'blue:ban',
      'red:ban',
      'blue:ban',
      'red:ban',
      'blue:ban',
      'red:ban',
    ]);
    expect(seq.slice(6).map((s) => `${s.side}:${s.type}`)).toEqual([
      'blue:pick',
      'red:pick',
      'red:pick',
      'blue:pick',
      'blue:pick',
      'red:pick',
      'red:pick',
      'blue:pick',
      'blue:pick',
      'red:pick',
    ]);
  });

  it('defines exact 20-step MPL order for tournament_10ban', () => {
    const seq = getDraftSequence('tournament_10ban');
    expect(seq).toHaveLength(20);
    expect(seq.map((s) => `${s.side}:${s.type}`)).toEqual([
      'blue:ban',
      'red:ban',
      'blue:ban',
      'red:ban',
      'blue:ban',
      'red:ban',
      'blue:pick',
      'red:pick',
      'red:pick',
      'blue:pick',
      'blue:pick',
      'red:pick',
      'red:ban',
      'blue:ban',
      'red:ban',
      'blue:ban',
      'red:pick',
      'blue:pick',
      'blue:pick',
      'red:pick',
    ]);
  });

  it('rejects out-of-turn and duplicate hero locks', () => {
    let state = createInitialRoomState({
      code: 'TEST01',
      mode: 'ranked_6ban',
      controlMode: 'versus',
      turnSeconds: 30,
      blueTeamName: 'Alpha',
      redTeamName: 'Omega',
    });

    // Cannot lock before draft starts
    expect(canLockHero(state, 'blue', 'fanny').ok).toBe(false);

    state = startDraftRoom(state);
    expect(getCurrentStep(state)?.side).toBe('blue');

    // Red cannot act on Blue's turn
    expect(canLockHero(state, 'red', 'fanny').ok).toBe(false);

    // Blue locks Fanny ban
    state = applyDraftAction(state, { side: 'blue', heroId: 'fanny' });
    expect(state.blueBans[0]).toBe('fanny');

    // Red cannot ban/pick already banned Fanny
    expect(canLockHero(state, 'red', 'fanny').ok).toBe(false);
  });

  it('handles timeout auto-skip on ban and auto-pick on pick (preferring hovered hero)', () => {
    let state = startDraftRoom(
      createInitialRoomState({
        code: 'AUTO01',
        mode: 'ranked_6ban',
        controlMode: 'solo',
        turnSeconds: 30,
        blueTeamName: 'Blue',
        redTeamName: 'Red',
      }),
    );

    // Step 0 is blue:ban -> auto timeout skips ban (null)
    state = applyDraftAction(state, { side: 'blue', isAuto: true });
    expect(state.blueBans[0]).toBeNull();
    expect(state.actions[0]?.isAuto).toBe(true);

    // Advance remaining 5 bans manually
    const banHeroes = ['fanny', 'ling', 'hayabusa', 'nolan', 'joy'];
    for (const heroId of banHeroes) {
      const step = getCurrentStep(state)!;
      state = applyDraftAction(state, { side: step.side, heroId });
    }

    // Step 6 is blue:pick; set hoveredHeroId to 'fredrinn'
    state = { ...state, hoveredHeroId: 'fredrinn' };
    state = applyDraftAction(state, { side: 'blue', isAuto: true });
    expect(state.bluePicks[0]).toBe('fredrinn');
    expect(state.hoveredHeroId).toBeNull();

    // Step 7 is red:pick without hover -> picks top recommendation automatically
    state = applyDraftAction(state, { side: 'red', isAuto: true });
    expect(state.redPicks[0]).toBeTruthy();
  });

  it('completes the draft cleanly after final step', () => {
    let state = startDraftRoom(
      createInitialRoomState({
        code: 'COMP01',
        mode: 'ranked_6ban',
        controlMode: 'solo',
        turnSeconds: 30,
        blueTeamName: 'Blue',
        redTeamName: 'Red',
      }),
    );

    let idx = 0;
    while (state.status === 'active') {
      const step = getCurrentStep(state)!;
      const hero = HEROES[idx++]!;
      state = applyDraftAction(state, { side: step.side, heroId: hero.id });
    }

    expect(state.status).toBe('completed');
    expect(state.stepDeadlineAt).toBeNull();
    expect(state.completedAt).toBeTruthy();
    expect(state.actions).toHaveLength(16);
    expect(state.bluePicks.every(Boolean)).toBe(true);
    expect(state.redPicks.every(Boolean)).toBe(true);
  });
});
