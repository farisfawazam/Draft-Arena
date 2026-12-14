import http from 'node:http';
import {
  analyzeDraft,
  analyzeDraftSchema,
  createInitialRoomState,
  createRoomSchema,
  getMetaSnapshot,
  HEROES,
  hoverHeroSchema,
  joinRoomSchema,
  lockHeroSchema,
  loginSchema,
  readyRoomSchema,
  registerSchema,
  rematchRoomSchema,
  searchHeroes,
  type AuthUser,
  type ClientToServerEvents,
  type FetchLike,
  type HeroRole,
  type HeroSortBy,
  type Lane,
  type MetaTier,
  type ServerToClientEvents,
  type UserDashboardStats,
} from '@draft-arena/shared';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import {
  createRepository,
  type DraftRepository,
  type StoredUserRecord,
} from './repositories/draftRepository';
import { generateCoachPlaybook } from './services/aiCoachService';
import {
  hashPassword,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './services/authService';
import { MetaSyncService } from './services/metaSyncService';
import { RoomManager } from './services/roomManager';

export interface ServerAppOptions {
  repository?: DraftRepository;
  corsOrigin?: string;
  autoSyncMeta?: boolean;
  metaSyncIntervalMs?: number;
  metaFetchImpl?: FetchLike;
  coachFetchImpl?: FetchLike;
  geminiApiKey?: string;
  botThinkDelayMs?: number;
  botLockDelayMs?: number;
  botFetchImpl?: FetchLike;
}

export interface ServerAppInstance {
  app: express.Express;
  httpServer: http.Server;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  repository: DraftRepository;
  roomManager: RoomManager;
  metaSyncService: MetaSyncService;
  close: () => Promise<void>;
}

function createSimpleRateLimiter(windowMs: number, maxRequests: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many room creation requests. Please wait a moment.',
      });
      return;
    }

    entry.count += 1;
    next();
  };
}

export function createServerApp(
  options: ServerAppOptions = {},
): ServerAppInstance {
  const repository = options.repository ?? createRepository();
  const corsOrigin =
    options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  const startedAt = Date.now();

  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  const roomManager = new RoomManager(repository, {
    botThinkDelayMs: options.botThinkDelayMs,
    botLockDelayMs: options.botLockDelayMs,
    geminiApiKey: options.geminiApiKey,
    botFetchImpl: options.botFetchImpl,
  });
  const metaSyncService = new MetaSyncService({
    repository,
    autoSyncEnabled: options.autoSyncMeta ?? false,
    intervalMs:
      options.metaSyncIntervalMs ??
      Number(process.env.META_SYNC_INTERVAL_MS ?? 6 * 60 * 60 * 1000),
    fetchImpl: options.metaFetchImpl,
  });
  metaSyncService.start();

  const createRoomLimiter = createSimpleRateLimiter(60_000, 60);
  const metaSyncLimiter = createSimpleRateLimiter(60_000, 10);
  const authLimiter = createSimpleRateLimiter(60_000, 30);
  const coachLimiter = createSimpleRateLimiter(60_000, 15);
  const isProd = process.env.NODE_ENV === 'production';

  const toPublicUser = (user: StoredUserRecord): AuthUser => ({
    id: user.id,
    username: user.username,
    email: user.email,
    favoriteLane: user.favoriteLane,
    rankTier: user.rankTier,
    createdAt: user.createdAt,
  });

  const setSessionCookie = (res: Response, token: string): void => {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: isProd ? 'none' : 'lax',
      secure: isProd,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  };

  const resolveRequestUser = async (
    req: Request,
  ): Promise<AuthUser | null> => {
    const authHeader = req.headers.authorization;
    let token: string | undefined;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      const cookies = parseCookieHeader(req.headers.cookie);
      token = cookies[SESSION_COOKIE_NAME];
    }
    if (!token) return null;

    const payload = verifySessionToken(token);
    if (!payload) return null;

    const found = await repository.findUserById(payload.id);
    return found ? toPublicUser(found) : null;
  };

  app.get('/', (_req, res) => {
    res.json({
      service: 'draft-arena-server',
      status: 'ok',
      health: '/health',
      patchVersion: getMetaSnapshot().patchVersion,
    });
  });

  app.get('/health', async (_req, res) => {
    const dbOk = await repository.ping();
    res.json({
      status: 'ok',
      storageMode: repository.mode,
      dbOk,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      patchVersion: getMetaSnapshot().patchVersion,
      heroCount: HEROES.length,
      aiBotEnabled: Boolean(options.geminiApiKey ?? process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/meta/status', (_req, res) => {
    res.json(metaSyncService.getStatus());
  });

  app.post('/api/meta/sync', metaSyncLimiter, async (_req, res) => {
    const result = await metaSyncService.syncNow();
    res.json({
      ...result,
      metaSnapshot: getMetaSnapshot(),
    });
  });

  app.get('/api/heroes', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const laneParam =
      typeof req.query.lane === 'string' ? req.query.lane : 'ALL';
    const roleParam =
      typeof req.query.role === 'string' ? req.query.role : 'ALL';
    const tierParam =
      typeof req.query.tier === 'string' ? req.query.tier : 'ALL';
    const sortByParam =
      typeof req.query.sortBy === 'string' ? req.query.sortBy : 'meta';

    const heroes = searchHeroes({
      q,
      lane: laneParam as Lane | 'ALL',
      role: roleParam as HeroRole | 'ALL',
      tier: tierParam as MetaTier | 'ALL',
      sortBy: sortByParam as HeroSortBy,
    });

    res.json({ heroes, metaSnapshot: getMetaSnapshot() });
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid registration payload',
        issues: parsed.error.issues,
      });
      return;
    }

    const existingEmail = await repository.findUserByEmail(parsed.data.email);
    if (existingEmail) {
      res.status(409).json({ error: 'Email is already registered.' });
      return;
    }

    const existingUsername = await repository.findUserByUsername(
      parsed.data.username,
    );
    if (existingUsername) {
      res.status(409).json({ error: 'Username is already taken.' });
      return;
    }

    const created = await repository.createUser({
      username: parsed.data.username,
      email: parsed.data.email,
      passwordHash: hashPassword(parsed.data.password),
      favoriteLane: parsed.data.favoriteLane,
      rankTier: parsed.data.rankTier,
    });

    const user = toPublicUser(created);
    const token = signSessionToken(user);
    setSessionCookie(res, token);
    res.status(201).json({ user, token });
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid login payload',
        issues: parsed.error.issues,
      });
      return;
    }

    const found = await repository.findUserByEmail(parsed.data.email);
    if (!found || !verifyPassword(parsed.data.password, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = toPublicUser(found);
    const token = signSessionToken(user);
    setSessionCookie(res, token);
    res.json({ user, token });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      sameSite: isProd ? 'none' : 'lax',
      secure: isProd,
    });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req, res) => {
    const user = await resolveRequestUser(req);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user });
  });

  app.get('/api/dashboard', async (req, res) => {
    const user = await resolveRequestUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const drafts = await repository.listRoomsByOwner(user.id, 30);
    const completedDrafts = drafts.filter((d) => d.status === 'completed').length;

    const pickCounts = new Map<string, number>();
    const banCounts = new Map<string, number>();
    let advSum = 0;

    for (const draft of drafts) {
      const report = analyzeDraft(draft);
      advSum += report.blueAdvantageScore;

      for (const id of [...draft.bluePicks, ...draft.redPicks]) {
        if (id) pickCounts.set(id, (pickCounts.get(id) ?? 0) + 1);
      }
      for (const id of [...draft.blueBans, ...draft.redBans]) {
        if (id) banCounts.set(id, (banCounts.get(id) ?? 0) + 1);
      }
    }

    const sortTop = (map: Map<string, number>) =>
      Array.from(map.entries())
        .map(([heroId, count]) => ({ heroId, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    const stats: UserDashboardStats = {
      totalDrafts: drafts.length,
      completedDrafts,
      avgBlueAdvantage:
        drafts.length > 0 ? Math.round((advSum / drafts.length) * 10) / 10 : 0,
      favoritePickedHeroes: sortTop(pickCounts),
      favoriteBannedHeroes: sortTop(banCounts),
    };

    res.json({ user, stats, drafts });
  });

  app.delete('/api/dashboard/drafts/:code', async (req, res) => {
    const user = await resolveRequestUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const code = String(req.params.code ?? '').trim().toUpperCase();
    const deleted = await repository.deleteRoomByCode(code, user.id);
    if (!deleted) {
      res.status(404).json({ error: `Draft ${code} not found.` });
      return;
    }

    roomManager.removeRoomFromMemory(code);
    res.json({ deleted: true });
  });

  app.post('/api/rooms', createRoomLimiter, async (req, res) => {
    const parsed = createRoomSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid room payload',
        issues: parsed.error.issues,
      });
      return;
    }

    const currentUser = await resolveRequestUser(req);
    const created = await roomManager.createRoom(parsed.data, currentUser?.id);
    res.status(201).json(created);
  });

  app.get('/api/rooms/:code', async (req, res) => {
    const code = String(req.params.code ?? '').trim().toUpperCase();
    const room = await roomManager.getRoomState(code);
    if (!room) {
      res.status(404).json({ error: `Room ${code} not found.` });
      return;
    }

    res.json({
      room,
      analysis: analyzeDraft(room),
    });
  });

  app.post('/api/rooms/:code/coach', coachLimiter, async (req, res) => {
    const code = String(req.params.code ?? '').trim().toUpperCase();
    const room = await roomManager.getRoomState(code);
    if (!room) {
      res.status(404).json({ error: `Room ${code} not found.` });
      return;
    }

    const analysis = analyzeDraft(room);
    const playbook = await generateCoachPlaybook(room, analysis, {
      apiKey: options.geminiApiKey,
      fetchImpl: options.coachFetchImpl,
    });

    res.json({ playbook });
  });

  app.get('/api/drafts', async (req, res) => {
    const rawLimit = Number(req.query.limit ?? 12);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(30, Math.floor(rawLimit)))
      : 12;

    const drafts = await repository.listRecentCompleted(limit);
    res.json({ drafts });
  });

  app.post('/api/analyze', (req, res) => {
    const parsed = analyzeDraftSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid analyze payload',
        issues: parsed.error.issues,
      });
      return;
    }

    const synthetic = createInitialRoomState({
      code: 'ANALYZ',
      mode: 'tournament_10ban',
      controlMode: 'solo',
      turnSeconds: 30,
      blueTeamName: 'Blue Squad',
      redTeamName: 'Red Squad',
    });

    const pad5 = (arr: string[]): (string | null)[] =>
      Array.from({ length: 5 }, (_, idx) => arr[idx] ?? null);

    synthetic.status =
      parsed.data.bluePicks.length >= 5 && parsed.data.redPicks.length >= 5
        ? 'completed'
        : 'active';
    synthetic.bluePicks = pad5(parsed.data.bluePicks);
    synthetic.redPicks = pad5(parsed.data.redPicks);
    synthetic.blueBans = pad5(parsed.data.blueBans);
    synthetic.redBans = pad5(parsed.data.redBans);

    // Align next step side if still active
    if (synthetic.status === 'active') {
      synthetic.currentStepIndex = parsed.data.nextSide === 'blue' ? 6 : 7;
    }

    const analysis = analyzeDraft(synthetic);
    res.json({ analysis });
  });

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  roomManager.attachIo(io);

  io.on('connection', (socket) => {
    socket.on('room:join', (payload) => {
      const parsed = joinRoomSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit('room:error', { message: 'Invalid room:join payload.' });
        return;
      }
      void roomManager.handleJoin(socket, parsed.data.code, parsed.data.token);
    });

    socket.on('room:ready', (payload) => {
      const parsed = readyRoomSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit('room:error', { message: 'Invalid room:ready payload.' });
        return;
      }
      void roomManager.handleReady(socket, parsed.data.code, parsed.data.side);
    });

    socket.on('room:hover', (payload) => {
      const parsed = hoverHeroSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit('room:error', { message: 'Invalid room:hover payload.' });
        return;
      }
      roomManager.handleHover(socket, parsed.data.code, parsed.data.heroId);
    });

    socket.on('room:lock', (payload) => {
      const parsed = lockHeroSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit('room:error', { message: 'Invalid room:lock payload.' });
        return;
      }
      void roomManager.handleLock(socket, parsed.data.code, parsed.data.heroId);
    });

    socket.on('room:rematch', (payload) => {
      const parsed = rematchRoomSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit('room:error', { message: 'Invalid room:rematch payload.' });
        return;
      }
      void roomManager.handleRematch(socket, parsed.data.code);
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });

  const close = async (): Promise<void> => {
    metaSyncService.stop();
    roomManager.cleanup();
    await new Promise<void>((resolve) => {
      io.close(() => {
        resolve();
      });
    });
    if (httpServer.listening) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
    await repository.close();
  };

  return {
    app,
    httpServer,
    io,
    repository,
    roomManager,
    metaSyncService,
    close,
  };
}
