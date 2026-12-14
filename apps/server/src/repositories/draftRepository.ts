import crypto from 'node:crypto';
import type {
  AuthUser,
  BotDifficulty,
  DraftActionRecord,
  DraftMode,
  DraftRoomState,
  Hero,
  Lane,
  RoomControlMode,
  RoomStatus,
  Side,
} from '@draft-arena/shared';
import { PrismaClient, type Prisma } from '@prisma/client';

export type StoredUserRecord = AuthUser & { passwordHash: string };

export interface DraftRepository {
  readonly mode: 'memory' | 'prisma';
  saveRoom(state: DraftRoomState): Promise<void>;
  getRoomByCode(code: string): Promise<DraftRoomState | null>;
  listRecentCompleted(limit?: number): Promise<DraftRoomState[]>;
  listRoomsByOwner(ownerUserId: string, limit?: number): Promise<DraftRoomState[]>;
  deleteRoomByCode(code: string, ownerUserId: string): Promise<boolean>;
  createUser(
    input: Omit<StoredUserRecord, 'id' | 'createdAt'>,
  ): Promise<StoredUserRecord>;
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserByUsername(username: string): Promise<StoredUserRecord | null>;
  findUserById(id: string): Promise<StoredUserRecord | null>;
  upsertHeroes?(heroes: Hero[]): Promise<void>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export class InMemoryDraftRepository implements DraftRepository {
  public readonly mode = 'memory' as const;
  private readonly rooms = new Map<string, DraftRoomState>();
  private readonly users = new Map<string, StoredUserRecord>();

  async saveRoom(state: DraftRoomState): Promise<void> {
    this.rooms.set(state.code, structuredClone(state));
  }

  async getRoomByCode(code: string): Promise<DraftRoomState | null> {
    const found = this.rooms.get(code.toUpperCase());
    return found ? structuredClone(found) : null;
  }

  async listRecentCompleted(limit = 12): Promise<DraftRoomState[]> {
    const completed = Array.from(this.rooms.values()).filter(
      (room) => room.status === 'completed',
    );
    completed.sort((a, b) => {
      const aTime = a.completedAt ?? a.createdAt;
      const bTime = b.completedAt ?? b.createdAt;
      return bTime.localeCompare(aTime);
    });
    return completed.slice(0, limit).map((room) => structuredClone(room));
  }

  async listRoomsByOwner(
    ownerUserId: string,
    limit = 30,
  ): Promise<DraftRoomState[]> {
    const owned = Array.from(this.rooms.values()).filter(
      (room) => room.ownerUserId === ownerUserId,
    );
    owned.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return owned.slice(0, limit).map((room) => structuredClone(room));
  }

  async deleteRoomByCode(code: string, ownerUserId: string): Promise<boolean> {
    const upper = code.toUpperCase();
    const room = this.rooms.get(upper);
    if (!room || room.ownerUserId !== ownerUserId) return false;
    return this.rooms.delete(upper);
  }

  async createUser(
    input: Omit<StoredUserRecord, 'id' | 'createdAt'>,
  ): Promise<StoredUserRecord> {
    const record: StoredUserRecord = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.users.set(record.id, structuredClone(record));
    return structuredClone(record);
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const target = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === target) return structuredClone(user);
    }
    return null;
  }

  async findUserByUsername(username: string): Promise<StoredUserRecord | null> {
    const target = username.toLowerCase();
    for (const user of this.users.values()) {
      if (user.username.toLowerCase() === target) return structuredClone(user);
    }
    return null;
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    const found = this.users.get(id);
    return found ? structuredClone(found) : null;
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    this.rooms.clear();
    this.users.clear();
  }
}

export class PrismaDraftRepository implements DraftRepository {
  public readonly mode = 'prisma' as const;
  private readonly prisma: PrismaClient;

  constructor(prisma?: PrismaClient) {
    this.prisma = prisma ?? new PrismaClient();
  }

  async saveRoom(state: DraftRoomState): Promise<void> {
    const room = await this.prisma.draftRoom.upsert({
      where: { code: state.code },
      update: {
        mode: state.mode,
        controlMode: state.controlMode,
        botSide: state.botSide ?? null,
        botDifficulty: state.botDifficulty ?? null,
        turnSeconds: state.turnSeconds,
        status: state.status,
        blueTeamName: state.blueTeamName,
        redTeamName: state.redTeamName,
        blueReady: state.blueReady,
        redReady: state.redReady,
        currentStepIndex: state.currentStepIndex,
        stepDeadlineAt: state.stepDeadlineAt
          ? new Date(state.stepDeadlineAt)
          : null,
        blueBans: state.blueBans as Prisma.InputJsonValue,
        redBans: state.redBans as Prisma.InputJsonValue,
        bluePicks: state.bluePicks as Prisma.InputJsonValue,
        redPicks: state.redPicks as Prisma.InputJsonValue,
        ownerUserId: state.ownerUserId ?? null,
        completedAt: state.completedAt ? new Date(state.completedAt) : null,
      },
      create: {
        code: state.code,
        mode: state.mode,
        controlMode: state.controlMode,
        botSide: state.botSide ?? null,
        botDifficulty: state.botDifficulty ?? null,
        turnSeconds: state.turnSeconds,
        status: state.status,
        blueTeamName: state.blueTeamName,
        redTeamName: state.redTeamName,
        blueReady: state.blueReady,
        redReady: state.redReady,
        currentStepIndex: state.currentStepIndex,
        stepDeadlineAt: state.stepDeadlineAt
          ? new Date(state.stepDeadlineAt)
          : null,
        blueBans: state.blueBans as Prisma.InputJsonValue,
        redBans: state.redBans as Prisma.InputJsonValue,
        bluePicks: state.bluePicks as Prisma.InputJsonValue,
        redPicks: state.redPicks as Prisma.InputJsonValue,
        ownerUserId: state.ownerUserId ?? null,
        createdAt: new Date(state.createdAt),
        completedAt: state.completedAt ? new Date(state.completedAt) : null,
      },
    });

    for (const action of state.actions) {
      await this.prisma.draftAction.upsert({
        where: {
          roomId_stepIndex: {
            roomId: room.id,
            stepIndex: action.stepIndex,
          },
        },
        update: {
          side: action.side,
          type: action.type,
          heroId: action.heroId,
          isAuto: action.isAuto,
          timestamp: new Date(action.timestamp),
        },
        create: {
          roomId: room.id,
          stepIndex: action.stepIndex,
          side: action.side,
          type: action.type,
          heroId: action.heroId,
          isAuto: action.isAuto,
          timestamp: new Date(action.timestamp),
        },
      });
    }
  }

  private mapRecord(
    row: NonNullable<
      Awaited<ReturnType<PrismaClient['draftRoom']['findUnique']>>
    > & {
      actions: {
        stepIndex: number;
        side: string;
        type: string;
        heroId: string | null;
        isAuto: boolean;
        timestamp: Date;
      }[];
    },
  ): DraftRoomState {
    const mappedActions: DraftActionRecord[] = row.actions
      .sort((a, b) => a.stepIndex - b.stepIndex)
      .map((a) => ({
        stepIndex: a.stepIndex,
        side: a.side as Side,
        type: a.type as 'ban' | 'pick',
        heroId: a.heroId,
        isAuto: a.isAuto,
        timestamp: a.timestamp.toISOString(),
      }));

    return {
      code: row.code,
      mode: row.mode as DraftMode,
      controlMode: row.controlMode as RoomControlMode,
      ...(row.botSide ? { botSide: row.botSide as Side } : {}),
      ...(row.botDifficulty
        ? { botDifficulty: row.botDifficulty as BotDifficulty }
        : {}),
      turnSeconds: row.turnSeconds,
      status: row.status as RoomStatus,
      blueTeamName: row.blueTeamName,
      redTeamName: row.redTeamName,
      blueReady: row.blueReady,
      redReady: row.redReady,
      currentStepIndex: row.currentStepIndex,
      stepDeadlineAt: row.stepDeadlineAt
        ? row.stepDeadlineAt.toISOString()
        : null,
      blueBans: (row.blueBans as (string | null)[]) ?? [],
      redBans: (row.redBans as (string | null)[]) ?? [],
      bluePicks: (row.bluePicks as (string | null)[]) ?? [],
      redPicks: (row.redPicks as (string | null)[]) ?? [],
      hoveredHeroId: null,
      actions: mappedActions,
      createdAt: row.createdAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : undefined,
      ...(row.ownerUserId ? { ownerUserId: row.ownerUserId } : {}),
    };
  }

  async getRoomByCode(code: string): Promise<DraftRoomState | null> {
    const row = await this.prisma.draftRoom.findUnique({
      where: { code: code.toUpperCase() },
      include: { actions: true },
    });
    return row ? this.mapRecord(row) : null;
  }

  async listRecentCompleted(limit = 12): Promise<DraftRoomState[]> {
    const rows = await this.prisma.draftRoom.findMany({
      where: { status: 'completed' },
      orderBy: [{ completedAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: { actions: true },
    });
    return rows.map((row) => this.mapRecord(row));
  }

  async listRoomsByOwner(
    ownerUserId: string,
    limit = 30,
  ): Promise<DraftRoomState[]> {
    const rows = await this.prisma.draftRoom.findMany({
      where: { ownerUserId },
      orderBy: [{ createdAt: 'desc' }],
      take: limit,
      include: { actions: true },
    });
    return rows.map((row) => this.mapRecord(row));
  }

  async deleteRoomByCode(code: string, ownerUserId: string): Promise<boolean> {
    const res = await this.prisma.draftRoom.deleteMany({
      where: { code: code.toUpperCase(), ownerUserId },
    });
    return res.count > 0;
  }

  private mapUserRecord(row: {
    id: string;
    username: string;
    email: string;
    passwordHash: string;
    favoriteLane: string;
    rankTier: string;
    createdAt: Date;
  }): StoredUserRecord {
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      passwordHash: row.passwordHash,
      favoriteLane: row.favoriteLane as Lane,
      rankTier: row.rankTier,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createUser(
    input: Omit<StoredUserRecord, 'id' | 'createdAt'>,
  ): Promise<StoredUserRecord> {
    const row = await this.prisma.user.create({
      data: {
        username: input.username,
        email: input.email,
        passwordHash: input.passwordHash,
        favoriteLane: input.favoriteLane,
        rankTier: input.rankTier,
      },
    });
    return this.mapUserRecord(row);
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const row = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    return row ? this.mapUserRecord(row) : null;
  }

  async findUserByUsername(username: string): Promise<StoredUserRecord | null> {
    const row = await this.prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
    });
    return row ? this.mapUserRecord(row) : null;
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
    });
    return row ? this.mapUserRecord(row) : null;
  }

  async upsertHeroes(heroes: Hero[]): Promise<void> {
    for (const hero of heroes) {
      await this.prisma.hero.upsert({
        where: { id: hero.id },
        update: {
          slug: hero.slug,
          name: hero.name,
          title: hero.title,
          primaryRole: hero.primaryRole,
          secondaryRole: hero.secondaryRole ?? null,
          lanes: hero.lanes,
          damageType: hero.damageType,
          accentColor: hero.accentColor,
          imageUrl: hero.imageUrl ?? null,
          meta: hero.meta as unknown as Prisma.InputJsonValue,
          stats: hero.stats as unknown as Prisma.InputJsonValue,
          counters: hero.counters,
          counteredBy: hero.counteredBy,
          synergies: hero.synergies,
        },
        create: {
          id: hero.id,
          slug: hero.slug,
          name: hero.name,
          title: hero.title,
          primaryRole: hero.primaryRole,
          secondaryRole: hero.secondaryRole ?? null,
          lanes: hero.lanes,
          damageType: hero.damageType,
          accentColor: hero.accentColor,
          imageUrl: hero.imageUrl ?? null,
          meta: hero.meta as unknown as Prisma.InputJsonValue,
          stats: hero.stats as unknown as Prisma.InputJsonValue,
          counters: hero.counters,
          counteredBy: hero.counteredBy,
          synergies: hero.synergies,
        },
      });
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

export function createRepository(): DraftRepository {
  const storageMode = process.env.STORAGE_MODE?.toLowerCase();
  if (storageMode === 'prisma' && process.env.DATABASE_URL) {
    return new PrismaDraftRepository();
  }
  return new InMemoryDraftRepository();
}
