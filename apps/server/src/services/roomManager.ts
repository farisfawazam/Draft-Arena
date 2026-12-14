import crypto from 'node:crypto';
import {
  analyzeDraft,
  applyDraftAction,
  canLockHero,
  chooseBotHero,
  createInitialRoomState,
  getCurrentStep,
  getHeroById,
  startDraftRoom,
  type ClientRole,
  type ClientToServerEvents,
  type CreateRoomInput,
  type DraftRoomState,
  type FetchLike,
  type ServerToClientEvents,
  type Side,
} from '@draft-arena/shared';
import type { Server, Socket } from 'socket.io';
import type { DraftRepository } from '../repositories/draftRepository';
import { chooseSmartBotHero } from './aiBotService';

interface ManagedRoom {
  state: DraftRoomState;
  blueToken: string;
  redToken: string;
  soloToken: string;
  timer: NodeJS.Timeout | null;
  botHoverTimer: NodeJS.Timeout | null;
  botLockTimer: NodeJS.Timeout | null;
  sockets: Map<string, ClientRole>;
}

export interface RoomManagerOptions {
  botThinkDelayMs?: number;
  botLockDelayMs?: number;
  geminiApiKey?: string;
  botFetchImpl?: FetchLike;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = bytes[i]! % ROOM_CODE_CHARS.length;
    code += ROOM_CODE_CHARS[idx]!;
  }
  return code;
}

function generateToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

export class RoomManager {
  private readonly rooms = new Map<string, ManagedRoom>();
  private io: Server<ClientToServerEvents, ServerToClientEvents> | null = null;
  private readonly botThinkDelayMs: number;
  private readonly botLockDelayMs: number;
  private readonly geminiApiKey?: string;
  private readonly botFetchImpl?: FetchLike;

  constructor(
    private readonly repository: DraftRepository,
    options: RoomManagerOptions = {},
  ) {
    this.botThinkDelayMs = options.botThinkDelayMs ?? 750;
    this.botLockDelayMs = options.botLockDelayMs ?? 400;
    this.geminiApiKey = options.geminiApiKey;
    this.botFetchImpl = options.botFetchImpl;
  }

  attachIo(io: Server<ClientToServerEvents, ServerToClientEvents>): void {
    this.io = io;
  }

  async createRoom(
    input: CreateRoomInput,
    ownerUserId?: string,
  ): Promise<{
    room: DraftRoomState;
    tokens: { blueToken: string; redToken: string; soloToken: string };
  }> {
    let code = generateRoomCode();
    while (this.rooms.has(code) || (await this.repository.getRoomByCode(code))) {
      code = generateRoomCode();
    }

    const state = createInitialRoomState({
      code,
      mode: input.mode,
      controlMode: input.controlMode,
      botSide: input.botSide,
      botDifficulty: input.botDifficulty,
      turnSeconds: input.turnSeconds,
      blueTeamName: input.blueTeamName,
      redTeamName: input.redTeamName,
      ownerUserId,
    });

    const blueToken = generateToken();
    const redToken = generateToken();
    const soloToken = generateToken();

    this.rooms.set(code, {
      state,
      blueToken,
      redToken,
      soloToken,
      timer: null,
      botHoverTimer: null,
      botLockTimer: null,
      sockets: new Map(),
    });

    await this.repository.saveRoom(state);

    return {
      room: state,
      tokens: { blueToken, redToken, soloToken },
    };
  }

  removeRoomFromMemory(code: string): void {
    const upper = code.toUpperCase();
    const managed = this.rooms.get(upper);
    if (managed) {
      this.clearTimer(managed);
      this.rooms.delete(upper);
    }
  }

  async getRoomState(code: string): Promise<DraftRoomState | null> {
    const upper = code.toUpperCase();
    const live = this.rooms.get(upper);
    if (live) return live.state;
    return this.repository.getRoomByCode(upper);
  }

  private getSpectatorCount(managed: ManagedRoom): number {
    let count = 0;
    for (const role of managed.sockets.values()) {
      if (role === 'spectator') count += 1;
    }
    return count;
  }

  private resolveRole(managed: ManagedRoom, token?: string): ClientRole {
    if (token === 'spectator') return 'spectator';

    if (managed.state.controlMode === 'solo') {
      if (!token || token === managed.soloToken || token === managed.blueToken) {
        return 'solo';
      }
      return 'spectator';
    }

    if (managed.state.controlMode === 'bot') {
      const humanSide: Side = managed.state.botSide === 'blue' ? 'red' : 'blue';
      if (
        !token ||
        token === managed.soloToken ||
        (humanSide === 'blue' && token === managed.blueToken) ||
        (humanSide === 'red' && token === managed.redToken)
      ) {
        return humanSide;
      }
      return 'spectator';
    }

    if (token && token === managed.blueToken) return 'blue';
    if (token && token === managed.redToken) return 'red';
    return 'spectator';
  }

  private clearTimer(managed: ManagedRoom): void {
    if (managed.timer) {
      clearTimeout(managed.timer);
      managed.timer = null;
    }
    if (managed.botHoverTimer) {
      clearTimeout(managed.botHoverTimer);
      managed.botHoverTimer = null;
    }
    if (managed.botLockTimer) {
      clearTimeout(managed.botLockTimer);
      managed.botLockTimer = null;
    }
  }

  private startTurnTimer(code: string): void {
    const managed = this.rooms.get(code);
    if (!managed) return;
    this.clearTimer(managed);

    if (managed.state.status !== 'active' || !managed.state.stepDeadlineAt) {
      return;
    }

    const ms = Math.max(
      50,
      new Date(managed.state.stepDeadlineAt).getTime() - Date.now(),
    );

    managed.timer = setTimeout(() => {
      void this.handleTimeout(code);
    }, ms);
  }

  private maybeScheduleBotTurn(code: string): void {
    const managed = this.rooms.get(code);
    if (!managed || managed.state.status !== 'active') return;
    if (managed.state.controlMode !== 'bot') return;

    const botSide: Side = managed.state.botSide ?? 'red';
    const step = getCurrentStep(managed.state);
    if (!step || step.side !== botSide) return;

    const snapshotState = managed.state;
    const expectedStepIndex = snapshotState.currentStepIndex;
    const expectedCreatedAt = snapshotState.createdAt;

    void Promise.all([
      chooseSmartBotHero(snapshotState, {
        apiKey: this.geminiApiKey,
        fetchImpl: this.botFetchImpl,
      }),
      new Promise<void>((resolve) => {
        managed.botHoverTimer = setTimeout(resolve, this.botThinkDelayMs);
      }),
    ]).then(([decision]) => {
      const current = this.rooms.get(code);
      if (
        !current ||
        current.state.status !== 'active' ||
        current.state.currentStepIndex !== expectedStepIndex ||
        current.state.createdAt !== expectedCreatedAt
      ) {
        return;
      }

      const activeStep = getCurrentStep(current.state);
      if (!activeStep || activeStep.side !== botSide) return;

      const chosenHeroId = decision?.heroId ?? chooseBotHero(current.state);
      if (!chosenHeroId) return;

      current.state = {
        ...current.state,
        hoveredHeroId: chosenHeroId,
      };
      this.io?.to(code).emit('room:hover', {
        heroId: chosenHeroId,
        side: botSide,
      });

      current.botLockTimer = setTimeout(() => {
        void this.executeBotLock(code, botSide, chosenHeroId);
      }, this.botLockDelayMs);
    });
  }

  private async executeBotLock(
    code: string,
    botSide: Side,
    heroId: string,
  ): Promise<void> {
    const managed = this.rooms.get(code);
    if (!managed || managed.state.status !== 'active') return;

    const step = getCurrentStep(managed.state);
    if (!step || step.side !== botSide) return;

    const validation = canLockHero(managed.state, botSide, heroId);
    const resolvedHeroId = validation.ok ? heroId : chooseBotHero(managed.state);
    if (!resolvedHeroId) return;

    managed.state = applyDraftAction(managed.state, {
      side: botSide,
      heroId: resolvedHeroId,
      isAuto: false,
    });

    this.broadcastState(managed);

    if (managed.state.status === 'completed') {
      this.clearTimer(managed);
      await this.repository.saveRoom(managed.state);
    } else {
      this.startTurnTimer(code);
      this.maybeScheduleBotTurn(code);
    }
  }

  private async handleTimeout(code: string): Promise<void> {
    const managed = this.rooms.get(code);
    if (!managed || managed.state.status !== 'active') return;

    const step = getCurrentStep(managed.state);
    if (!step) return;

    managed.state = applyDraftAction(managed.state, {
      side: step.side,
      isAuto: true,
    });

    this.broadcastState(managed);

    if (managed.state.status === 'completed') {
      this.clearTimer(managed);
      await this.repository.saveRoom(managed.state);
    } else {
      this.startTurnTimer(code);
      this.maybeScheduleBotTurn(code);
    }
  }

  private broadcastState(managed: ManagedRoom): void {
    if (!this.io) return;
    this.io.to(managed.state.code).emit('room:state', {
      room: managed.state,
      analysis: analyzeDraft(managed.state),
      spectatorCount: this.getSpectatorCount(managed),
    });
  }

  async handleJoin(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    rawCode: string,
    token?: string,
  ): Promise<void> {
    const code = rawCode.toUpperCase();
    let managed = this.rooms.get(code);

    if (!managed) {
      const persisted = await this.repository.getRoomByCode(code);
      if (!persisted) {
        socket.emit('room:error', {
          code: 'ROOM_NOT_FOUND',
          message: `Room ${code} was not found.`,
        });
        return;
      }
      managed = {
        state: persisted,
        blueToken: generateToken(),
        redToken: generateToken(),
        soloToken: generateToken(),
        timer: null,
        botHoverTimer: null,
        botLockTimer: null,
        sockets: new Map(),
      };
      this.rooms.set(code, managed);
    }

    const role = this.resolveRole(managed, token);
    managed.sockets.set(socket.id, role);
    await socket.join(code);

    socket.emit('room:joined', {
      room: managed.state,
      analysis: analyzeDraft(managed.state),
      role,
      spectatorCount: this.getSpectatorCount(managed),
    });

    this.broadcastState(managed);
  }

  handleDisconnect(socketId: string): void {
    for (const managed of this.rooms.values()) {
      if (managed.sockets.delete(socketId)) {
        this.broadcastState(managed);
      }
    }
  }

  async handleReady(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    rawCode: string,
    requestedSide?: Side,
  ): Promise<void> {
    const code = rawCode.toUpperCase();
    const managed = this.rooms.get(code);
    if (!managed) {
      socket.emit('room:error', { message: `Room ${code} not found.` });
      return;
    }

    if (managed.state.status !== 'waiting') return;

    const role = managed.sockets.get(socket.id) ?? 'spectator';
    if (role === 'spectator') {
      socket.emit('room:error', {
        code: 'UNAUTHORIZED',
        message: 'Spectators cannot ready up.',
      });
      return;
    }

    if (
      role === 'solo' ||
      managed.state.controlMode === 'solo' ||
      managed.state.controlMode === 'bot'
    ) {
      managed.state = startDraftRoom(managed.state);
      await this.repository.saveRoom(managed.state);
      this.broadcastState(managed);
      this.startTurnTimer(code);
      this.maybeScheduleBotTurn(code);
      return;
    }

    const side: Side = role === 'blue' || role === 'red' ? role : (requestedSide ?? 'blue');
    managed.state = {
      ...managed.state,
      blueReady: side === 'blue' ? true : managed.state.blueReady,
      redReady: side === 'red' ? true : managed.state.redReady,
    };

    if (managed.state.blueReady && managed.state.redReady) {
      managed.state = startDraftRoom(managed.state);
      await this.repository.saveRoom(managed.state);
      this.broadcastState(managed);
      this.startTurnTimer(code);
    } else {
      this.broadcastState(managed);
    }
  }

  handleHover(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    rawCode: string,
    heroId: string | null,
  ): void {
    const code = rawCode.toUpperCase();
    const managed = this.rooms.get(code);
    if (!managed || managed.state.status !== 'active') return;

    const step = getCurrentStep(managed.state);
    if (!step) return;

    const role = managed.sockets.get(socket.id) ?? 'spectator';
    if (role === 'spectator') return;
    if (role !== 'solo' && role !== step.side) return;

    if (heroId !== null && !getHeroById(heroId)) return;

    managed.state = {
      ...managed.state,
      hoveredHeroId: heroId,
    };

    this.io?.to(code).emit('room:hover', {
      heroId,
      side: step.side,
    });
  }

  async handleLock(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    rawCode: string,
    heroId: string,
  ): Promise<void> {
    const code = rawCode.toUpperCase();
    const managed = this.rooms.get(code);
    if (!managed) {
      socket.emit('room:error', { message: `Room ${code} not found.` });
      return;
    }

    const step = getCurrentStep(managed.state);
    if (!step) {
      socket.emit('room:error', { message: 'Draft is not active.' });
      return;
    }

    const role = managed.sockets.get(socket.id) ?? 'spectator';
    if (role === 'spectator') {
      socket.emit('room:error', {
        code: 'UNAUTHORIZED',
        message: 'Spectators cannot lock heroes.',
      });
      return;
    }

    const actingSide: Side = role === 'solo' ? step.side : role;
    const validation = canLockHero(managed.state, actingSide, heroId);
    if (!validation.ok) {
      socket.emit('room:error', {
        code: 'INVALID_ACTION',
        message: validation.reason ?? 'Invalid draft action.',
      });
      return;
    }

    managed.state = applyDraftAction(managed.state, {
      side: actingSide,
      heroId,
      isAuto: false,
    });

    this.broadcastState(managed);

    if (managed.state.status === 'completed') {
      this.clearTimer(managed);
      await this.repository.saveRoom(managed.state);
    } else {
      this.startTurnTimer(code);
      this.maybeScheduleBotTurn(code);
    }
  }

  async handleRematch(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    rawCode: string,
  ): Promise<void> {
    const code = rawCode.toUpperCase();
    const managed = this.rooms.get(code);
    if (!managed) return;

    const role = managed.sockets.get(socket.id) ?? 'spectator';
    if (role === 'spectator') {
      socket.emit('room:error', {
        code: 'UNAUTHORIZED',
        message: 'Spectators cannot trigger a rematch.',
      });
      return;
    }

    this.clearTimer(managed);
    const prev = managed.state;
    managed.state = createInitialRoomState({
      code: prev.code,
      mode: prev.mode,
      controlMode: prev.controlMode,
      botSide: prev.botSide,
      botDifficulty: prev.botDifficulty,
      turnSeconds: prev.turnSeconds,
      blueTeamName: prev.blueTeamName,
      redTeamName: prev.redTeamName,
      ownerUserId: prev.ownerUserId,
    });

    await this.repository.saveRoom(managed.state);
    this.broadcastState(managed);
  }

  cleanup(): void {
    for (const managed of this.rooms.values()) {
      this.clearTimer(managed);
    }
    this.rooms.clear();
  }
}
