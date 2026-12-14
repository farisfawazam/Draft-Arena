import { recommendHeroes } from './analyzer';
import { getHeroById, HEROES } from './heroes';
import type {
  BotDifficulty,
  DraftActionRecord,
  DraftMode,
  DraftRoomState,
  DraftStep,
  RoomControlMode,
  Side,
} from './types';

const RANKED_6BAN_SEQUENCE: DraftStep[] = [
  { index: 0, phaseLabel: 'BAN PHASE', side: 'blue', type: 'ban', slotIndex: 0 },
  { index: 1, phaseLabel: 'BAN PHASE', side: 'red', type: 'ban', slotIndex: 0 },
  { index: 2, phaseLabel: 'BAN PHASE', side: 'blue', type: 'ban', slotIndex: 1 },
  { index: 3, phaseLabel: 'BAN PHASE', side: 'red', type: 'ban', slotIndex: 1 },
  { index: 4, phaseLabel: 'BAN PHASE', side: 'blue', type: 'ban', slotIndex: 2 },
  { index: 5, phaseLabel: 'BAN PHASE', side: 'red', type: 'ban', slotIndex: 2 },
  { index: 6, phaseLabel: 'PICK PHASE', side: 'blue', type: 'pick', slotIndex: 0 },
  { index: 7, phaseLabel: 'PICK PHASE', side: 'red', type: 'pick', slotIndex: 0 },
  { index: 8, phaseLabel: 'PICK PHASE', side: 'red', type: 'pick', slotIndex: 1 },
  { index: 9, phaseLabel: 'PICK PHASE', side: 'blue', type: 'pick', slotIndex: 1 },
  { index: 10, phaseLabel: 'PICK PHASE', side: 'blue', type: 'pick', slotIndex: 2 },
  { index: 11, phaseLabel: 'PICK PHASE', side: 'red', type: 'pick', slotIndex: 2 },
  { index: 12, phaseLabel: 'PICK PHASE', side: 'red', type: 'pick', slotIndex: 3 },
  { index: 13, phaseLabel: 'PICK PHASE', side: 'blue', type: 'pick', slotIndex: 3 },
  { index: 14, phaseLabel: 'PICK PHASE', side: 'blue', type: 'pick', slotIndex: 4 },
  { index: 15, phaseLabel: 'PICK PHASE', side: 'red', type: 'pick', slotIndex: 4 },
];

const TOURNAMENT_10BAN_SEQUENCE: DraftStep[] = [
  // Ban Phase 1 (6 bans)
  { index: 0, phaseLabel: 'BAN PHASE 1', side: 'blue', type: 'ban', slotIndex: 0 },
  { index: 1, phaseLabel: 'BAN PHASE 1', side: 'red', type: 'ban', slotIndex: 0 },
  { index: 2, phaseLabel: 'BAN PHASE 1', side: 'blue', type: 'ban', slotIndex: 1 },
  { index: 3, phaseLabel: 'BAN PHASE 1', side: 'red', type: 'ban', slotIndex: 1 },
  { index: 4, phaseLabel: 'BAN PHASE 1', side: 'blue', type: 'ban', slotIndex: 2 },
  { index: 5, phaseLabel: 'BAN PHASE 1', side: 'red', type: 'ban', slotIndex: 2 },
  // Pick Phase 1 (6 picks: B1, R1, R2, B2, B3, R3)
  { index: 6, phaseLabel: 'PICK PHASE 1', side: 'blue', type: 'pick', slotIndex: 0 },
  { index: 7, phaseLabel: 'PICK PHASE 1', side: 'red', type: 'pick', slotIndex: 0 },
  { index: 8, phaseLabel: 'PICK PHASE 1', side: 'red', type: 'pick', slotIndex: 1 },
  { index: 9, phaseLabel: 'PICK PHASE 1', side: 'blue', type: 'pick', slotIndex: 1 },
  { index: 10, phaseLabel: 'PICK PHASE 1', side: 'blue', type: 'pick', slotIndex: 2 },
  { index: 11, phaseLabel: 'PICK PHASE 1', side: 'red', type: 'pick', slotIndex: 2 },
  // Ban Phase 2 (4 bans: R, B, R, B)
  { index: 12, phaseLabel: 'BAN PHASE 2', side: 'red', type: 'ban', slotIndex: 3 },
  { index: 13, phaseLabel: 'BAN PHASE 2', side: 'blue', type: 'ban', slotIndex: 3 },
  { index: 14, phaseLabel: 'BAN PHASE 2', side: 'red', type: 'ban', slotIndex: 4 },
  { index: 15, phaseLabel: 'BAN PHASE 2', side: 'blue', type: 'ban', slotIndex: 4 },
  // Pick Phase 2 (4 picks: R4, B4, B5, R5)
  { index: 16, phaseLabel: 'PICK PHASE 2', side: 'red', type: 'pick', slotIndex: 3 },
  { index: 17, phaseLabel: 'PICK PHASE 2', side: 'blue', type: 'pick', slotIndex: 3 },
  { index: 18, phaseLabel: 'PICK PHASE 2', side: 'blue', type: 'pick', slotIndex: 4 },
  { index: 19, phaseLabel: 'PICK PHASE 2', side: 'red', type: 'pick', slotIndex: 4 },
];

export function getDraftSequence(mode: DraftMode): DraftStep[] {
  return mode === 'ranked_6ban' ? RANKED_6BAN_SEQUENCE : TOURNAMENT_10BAN_SEQUENCE;
}

export function getCurrentStep(state: DraftRoomState): DraftStep | null {
  if (state.status !== 'active') return null;
  const sequence = getDraftSequence(state.mode);
  return sequence[state.currentStepIndex] ?? null;
}

export function createInitialRoomState(params: {
  code: string;
  mode: DraftMode;
  controlMode: RoomControlMode;
  botSide?: Side;
  botDifficulty?: BotDifficulty;
  turnSeconds: number;
  blueTeamName: string;
  redTeamName: string;
  ownerUserId?: string;
  now?: Date;
}): DraftRoomState {
  const banCount = params.mode === 'ranked_6ban' ? 3 : 5;
  const now = params.now ?? new Date();

  return {
    code: params.code,
    mode: params.mode,
    controlMode: params.controlMode,
    ...(params.controlMode === 'bot'
      ? {
          botSide: params.botSide ?? 'red',
          botDifficulty: params.botDifficulty ?? 'pro',
        }
      : {}),
    ...(params.ownerUserId ? { ownerUserId: params.ownerUserId } : {}),
    turnSeconds: params.turnSeconds,
    status: 'waiting',
    blueTeamName: params.blueTeamName,
    redTeamName: params.redTeamName,
    blueReady: false,
    redReady: false,
    currentStepIndex: 0,
    stepDeadlineAt: null,
    blueBans: Array<string | null>(banCount).fill(null),
    redBans: Array<string | null>(banCount).fill(null),
    bluePicks: Array<string | null>(5).fill(null),
    redPicks: Array<string | null>(5).fill(null),
    hoveredHeroId: null,
    actions: [],
    createdAt: now.toISOString(),
  };
}

export function startDraftRoom(
  state: DraftRoomState,
  now: Date = new Date(),
): DraftRoomState {
  if (state.status !== 'waiting') return state;
  const deadline = new Date(now.getTime() + state.turnSeconds * 1000).toISOString();
  return {
    ...state,
    status: 'active',
    blueReady: true,
    redReady: true,
    currentStepIndex: 0,
    stepDeadlineAt: deadline,
  };
}

export function getUnavailableHeroIds(state: DraftRoomState): Set<string> {
  const unavailable = new Set<string>();
  for (const id of [
    ...state.blueBans,
    ...state.redBans,
    ...state.bluePicks,
    ...state.redPicks,
  ]) {
    if (id) unavailable.add(id);
  }
  return unavailable;
}

export function canLockHero(
  state: DraftRoomState,
  side: Side,
  heroId: string,
): { ok: boolean; reason?: string } {
  if (state.status !== 'active') {
    return { ok: false, reason: 'Draft room is not active.' };
  }
  const step = getCurrentStep(state);
  if (!step) {
    return { ok: false, reason: 'Draft has already completed.' };
  }
  if (step.side !== side) {
    return { ok: false, reason: `It is currently ${step.side.toUpperCase()} team's turn.` };
  }
  if (!getHeroById(heroId)) {
    return { ok: false, reason: 'Hero does not exist in catalog.' };
  }
  const unavailable = getUnavailableHeroIds(state);
  if (unavailable.has(heroId)) {
    return { ok: false, reason: 'Hero is already banned or picked.' };
  }
  return { ok: true };
}

export function resolveTimeoutHeroId(state: DraftRoomState): string | null {
  const step = getCurrentStep(state);
  if (!step) return null;

  if (step.type === 'ban') {
    return null;
  }

  const unavailable = getUnavailableHeroIds(state);
  if (
    state.hoveredHeroId &&
    getHeroById(state.hoveredHeroId) &&
    !unavailable.has(state.hoveredHeroId)
  ) {
    return state.hoveredHeroId;
  }

  const recommendations = recommendHeroes(state, step.side, 1);
  if (recommendations[0]) {
    return recommendations[0].heroId;
  }

  const fallback = HEROES.find((h) => !unavailable.has(h.id));
  return fallback ? fallback.id : null;
}

export function chooseBotHero(
  state: DraftRoomState,
  rng: () => number = Math.random,
): string | null {
  const step = getCurrentStep(state);
  if (!step) return null;

  const recs = recommendHeroes(state, step.side, 3);
  if (recs.length > 0) {
    if (state.botDifficulty === 'normal' && recs.length > 1) {
      const roll = rng();
      if (roll < 0.6 || !recs[1]) return recs[0]!.heroId;
      if (roll < 0.85 || !recs[2]) return recs[1].heroId;
      return recs[2].heroId;
    }
    return recs[0]!.heroId;
  }

  const unavailable = getUnavailableHeroIds(state);
  const fallback = HEROES.find((h) => !unavailable.has(h.id));
  return fallback ? fallback.id : null;
}

export function applyDraftAction(
  state: DraftRoomState,
  input: {
    side: Side;
    heroId?: string | null;
    isAuto?: boolean;
    now?: Date;
  },
): DraftRoomState {
  const step = getCurrentStep(state);
  if (!step) {
    throw new Error('Cannot apply draft action when draft is not active.');
  }
  if (step.side !== input.side) {
    throw new Error(`Invalid turn: expected ${step.side}, got ${input.side}.`);
  }

  const isAuto = input.isAuto ?? false;
  const resolvedHeroId: string | null =
    isAuto && input.heroId === undefined
      ? resolveTimeoutHeroId(state)
      : (input.heroId ?? null);

  if (resolvedHeroId !== null) {
    if (!getHeroById(resolvedHeroId)) {
      throw new Error(`Unknown hero ID: ${resolvedHeroId}`);
    }
    const unavailable = getUnavailableHeroIds(state);
    if (unavailable.has(resolvedHeroId)) {
      throw new Error(`Hero ${resolvedHeroId} is already banned or picked.`);
    }
  } else if (step.type === 'pick' && !isAuto) {
    throw new Error('Manual pick requires a valid heroId.');
  }

  const now = input.now ?? new Date();
  const blueBans = [...state.blueBans];
  const redBans = [...state.redBans];
  const bluePicks = [...state.bluePicks];
  const redPicks = [...state.redPicks];

  if (step.type === 'ban') {
    if (step.side === 'blue') {
      blueBans[step.slotIndex] = resolvedHeroId;
    } else {
      redBans[step.slotIndex] = resolvedHeroId;
    }
  } else {
    if (step.side === 'blue') {
      bluePicks[step.slotIndex] = resolvedHeroId;
    } else {
      redPicks[step.slotIndex] = resolvedHeroId;
    }
  }

  const actionRecord: DraftActionRecord = {
    stepIndex: step.index,
    side: step.side,
    type: step.type,
    heroId: resolvedHeroId,
    isAuto,
    timestamp: now.toISOString(),
  };

  const sequence = getDraftSequence(state.mode);
  const nextStepIndex = state.currentStepIndex + 1;
  const isCompleted = nextStepIndex >= sequence.length;

  return {
    ...state,
    status: isCompleted ? 'completed' : 'active',
    currentStepIndex: nextStepIndex,
    stepDeadlineAt: isCompleted
      ? null
      : new Date(now.getTime() + state.turnSeconds * 1000).toISOString(),
    blueBans,
    redBans,
    bluePicks,
    redPicks,
    hoveredHeroId: null,
    actions: [...state.actions, actionRecord],
    completedAt: isCompleted ? now.toISOString() : state.completedAt,
  };
}
