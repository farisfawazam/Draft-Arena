import crypto from 'node:crypto';
import {
  analyzeDraft,
  analyzeDraftSchema,
  analyzeTeam,
  applyDraftAction,
  canLockHero,
  chooseBotHero,
  createInitialRoomState,
  createRoomSchema,
  fetchLiveHeroCatalog,
  getCurrentStep,
  getHeroById,
  getMetaSnapshot,
  HEROES,
  hoverHeroSchema,
  joinRoomSchema,
  lockHeroSchema,
  loginSchema,
  readyRoomSchema,
  recommendHeroes,
  registerSchema,
  rematchRoomSchema,
  searchHeroes,
  startDraftRoom,
  updateHeroCatalog,
  type AiCoachPlaybook,
  type AuthUser,
  type BotDifficulty,
  type ClientRole,
  type DraftActionRecord,
  type DraftAnalysisReport,
  type DraftMode,
  type DraftRoomState,
  type Hero,
  type HeroRole,
  type HeroSortBy,
  type Lane,
  type MetaTier,
  type RoomControlMode,
  type RoomStatus,
  type Side,
  type UserDashboardStats,
} from '@draft-arena/shared';
import { attachDatabasePool } from '@neon/functions';
import { upgradeWebSocket, type NeonWSContext } from '@neon/functions/hono';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});
attachDatabasePool(pool);

const SESSION_COOKIE_NAME = 'draftarena_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const startedAt = Date.now();

function getAuthSecret(): string {
  return (
    process.env.JWT_SECRET ||
    process.env.SESSION_SECRET ||
    'draftarena-dev-secret-change-in-prod'
  );
}

// ---------------------------------------------------------------------------
// Password & Session Token Helpers
// ---------------------------------------------------------------------------

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface SessionTokenPayload {
  sub: string;
  username: string;
  email: string;
  exp: number;
}

function signSessionToken(
  user: Pick<AuthUser, 'id' | 'username' | 'email'>,
): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signature = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

function verifySessionToken(
  token: string,
): { id: string; username: string; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as SessionTokenPayload;
    if (
      !parsed.sub ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {
      id: parsed.sub,
      username: parsed.username,
      email: parsed.email,
    };
  } catch {
    return null;
  }
}

function parseCookieHeader(
  cookieHeader: string | undefined,
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function buildSessionCookie(token: string, maxAgeSeconds: number): string {
  const isLocal = !process.env.NEON_BRANCH_ID;
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    isLocal ? 'SameSite=Lax' : 'SameSite=None; Secure',
  ];
  return attrs.join('; ');
}

// ---------------------------------------------------------------------------
// Stateless Room Tokens (Cross-Isolate Safe)
// ---------------------------------------------------------------------------

function signRoomToken(code: string, role: 'blue' | 'red' | 'solo'): string {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(`room:${code.toUpperCase()}:${role}`)
    .digest('hex')
    .slice(0, 32);
}

function issueRoomTokens(code: string) {
  return {
    blueToken: signRoomToken(code, 'blue'),
    redToken: signRoomToken(code, 'red'),
    soloToken: signRoomToken(code, 'solo'),
  };
}

function resolveRoomRole(state: DraftRoomState, token?: string): ClientRole {
  if (token === 'spectator') return 'spectator';

  const expected = issueRoomTokens(state.code);

  if (state.controlMode === 'solo') {
    if (!token || token === expected.soloToken || token === expected.blueToken) {
      return 'solo';
    }
    return 'spectator';
  }

  if (state.controlMode === 'bot') {
    const humanSide: Side = state.botSide === 'blue' ? 'red' : 'blue';
    if (
      !token ||
      token === expected.soloToken ||
      (humanSide === 'blue' && token === expected.blueToken) ||
      (humanSide === 'red' && token === expected.redToken)
    ) {
      return humanSide;
    }
    return 'spectator';
  }

  if (token && token === expected.blueToken) return 'blue';
  if (token && token === expected.redToken) return 'red';
  return 'spectator';
}

function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_CODE_CHARS[bytes[i]! % ROOM_CODE_CHARS.length]!;
  }
  return code;
}

// ---------------------------------------------------------------------------
// Postgres Repository Queries
// ---------------------------------------------------------------------------

interface UserRow {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  favoriteLane: string;
  rankTier: string;
  createdAt: Date;
}

interface DraftRoomRow {
  id: string;
  code: string;
  mode: string;
  controlMode: string;
  botSide: string | null;
  botDifficulty: string | null;
  turnSeconds: number;
  status: string;
  blueTeamName: string;
  redTeamName: string;
  blueReady: boolean;
  redReady: boolean;
  currentStepIndex: number;
  stepDeadlineAt: Date | null;
  blueBans: (string | null)[];
  redBans: (string | null)[];
  bluePicks: (string | null)[];
  redPicks: (string | null)[];
  ownerUserId: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

interface DraftActionRow {
  stepIndex: number;
  side: string;
  type: string;
  heroId: string | null;
  isAuto: boolean;
  timestamp: Date;
}

function toPublicUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    favoriteLane: row.favoriteLane as Lane,
    rankTier: row.rankTier,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

function mapRoomRow(
  row: DraftRoomRow,
  actions: DraftActionRow[],
): DraftRoomState {
  const mappedActions: DraftActionRecord[] = actions
    .slice()
    .sort((a, b) => a.stepIndex - b.stepIndex)
    .map((a) => ({
      stepIndex: a.stepIndex,
      side: a.side as Side,
      type: a.type as 'ban' | 'pick',
      heroId: a.heroId,
      isAuto: a.isAuto,
      timestamp: new Date(a.timestamp).toISOString(),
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
      ? new Date(row.stepDeadlineAt).toISOString()
      : null,
    blueBans: Array.isArray(row.blueBans) ? row.blueBans : [],
    redBans: Array.isArray(row.redBans) ? row.redBans : [],
    bluePicks: Array.isArray(row.bluePicks) ? row.bluePicks : [],
    redPicks: Array.isArray(row.redPicks) ? row.redPicks : [],
    hoveredHeroId: null,
    actions: mappedActions,
    createdAt: new Date(row.createdAt).toISOString(),
    ...(row.completedAt
      ? { completedAt: new Date(row.completedAt).toISOString() }
      : {}),
    ...(row.ownerUserId ? { ownerUserId: row.ownerUserId } : {}),
  };
}

async function getRoomByCode(code: string): Promise<DraftRoomState | null> {
  const upper = code.trim().toUpperCase();
  const { rows } = await pool.query<DraftRoomRow>(
    `SELECT * FROM "DraftRoom" WHERE code = $1 LIMIT 1`,
    [upper],
  );
  const row = rows[0];
  if (!row) return null;

  const actionRes = await pool.query<DraftActionRow>(
    `SELECT "stepIndex", side, type, "heroId", "isAuto", timestamp FROM "DraftAction" WHERE "roomId" = $1 ORDER BY "stepIndex" ASC`,
    [row.id],
  );
  return mapRoomRow(row, actionRes.rows);
}

async function hydrateActionsForRooms(
  rooms: DraftRoomRow[],
): Promise<DraftRoomState[]> {
  if (rooms.length === 0) return [];
  const roomIds = rooms.map((r) => r.id);
  const actionRes = await pool.query<DraftActionRow & { roomId: string }>(
    `SELECT "roomId", "stepIndex", side, type, "heroId", "isAuto", timestamp FROM "DraftAction" WHERE "roomId" = ANY($1::text[]) ORDER BY "stepIndex" ASC`,
    [roomIds],
  );
  const byRoom = new Map<string, DraftActionRow[]>();
  for (const act of actionRes.rows) {
    const list = byRoom.get(act.roomId) ?? [];
    list.push(act);
    byRoom.set(act.roomId, list);
  }
  return rooms.map((r) => mapRoomRow(r, byRoom.get(r.id) ?? []));
}

async function saveRoomState(state: DraftRoomState): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const newId = crypto.randomUUID();
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO "DraftRoom" (
        id, code, mode, "controlMode", "botSide", "botDifficulty", "turnSeconds",
        status, "blueTeamName", "redTeamName", "blueReady", "redReady",
        "currentStepIndex", "stepDeadlineAt", "blueBans", "redBans",
        "bluePicks", "redPicks", "ownerUserId", "createdAt", "completedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12,
        $13, $14, $15::jsonb, $16::jsonb,
        $17::jsonb, $18::jsonb, $19, $20, $21
      )
      ON CONFLICT (code) DO UPDATE SET
        mode = EXCLUDED.mode,
        "controlMode" = EXCLUDED."controlMode",
        "botSide" = EXCLUDED."botSide",
        "botDifficulty" = EXCLUDED."botDifficulty",
        "turnSeconds" = EXCLUDED."turnSeconds",
        status = EXCLUDED.status,
        "blueTeamName" = EXCLUDED."blueTeamName",
        "redTeamName" = EXCLUDED."redTeamName",
        "blueReady" = EXCLUDED."blueReady",
        "redReady" = EXCLUDED."redReady",
        "currentStepIndex" = EXCLUDED."currentStepIndex",
        "stepDeadlineAt" = EXCLUDED."stepDeadlineAt",
        "blueBans" = EXCLUDED."blueBans",
        "redBans" = EXCLUDED."redBans",
        "bluePicks" = EXCLUDED."bluePicks",
        "redPicks" = EXCLUDED."redPicks",
        "ownerUserId" = EXCLUDED."ownerUserId",
        "completedAt" = EXCLUDED."completedAt"
      RETURNING id`,
      [
        newId,
        state.code,
        state.mode,
        state.controlMode,
        state.botSide ?? null,
        state.botDifficulty ?? null,
        state.turnSeconds,
        state.status,
        state.blueTeamName,
        state.redTeamName,
        state.blueReady,
        state.redReady,
        state.currentStepIndex,
        state.stepDeadlineAt ? new Date(state.stepDeadlineAt) : null,
        JSON.stringify(state.blueBans),
        JSON.stringify(state.redBans),
        JSON.stringify(state.bluePicks),
        JSON.stringify(state.redPicks),
        state.ownerUserId ?? null,
        new Date(state.createdAt),
        state.completedAt ? new Date(state.completedAt) : null,
      ],
    );

    const roomId = rows[0]!.id;

    if (state.actions.length === 0) {
      await client.query(`DELETE FROM "DraftAction" WHERE "roomId" = $1`, [
        roomId,
      ]);
    } else {
      for (const action of state.actions) {
        await client.query(
          `INSERT INTO "DraftAction" (id, "roomId", "stepIndex", side, type, "heroId", "isAuto", timestamp)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT ("roomId", "stepIndex") DO UPDATE SET
             side = EXCLUDED.side,
             type = EXCLUDED.type,
             "heroId" = EXCLUDED."heroId",
             "isAuto" = EXCLUDED."isAuto",
             timestamp = EXCLUDED.timestamp`,
          [
            crypto.randomUUID(),
            roomId,
            action.stepIndex,
            action.side,
            action.type,
            action.heroId,
            action.isAuto,
            new Date(action.timestamp),
          ],
        );
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function upsertHeroesToDb(heroes: Hero[]): Promise<void> {
  const now = new Date();
  for (const hero of heroes) {
    await pool.query(
      `INSERT INTO "Hero" (
        id, slug, name, title, "primaryRole", "secondaryRole",
        lanes, "damageType", "accentColor", "imageUrl", meta, stats,
        counters, "counteredBy", synergies, "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7::text[], $8, $9, $10, $11::jsonb, $12::jsonb,
        $13::text[], $14::text[], $15::text[], $16, $16
      )
      ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        title = EXCLUDED.title,
        "primaryRole" = EXCLUDED."primaryRole",
        "secondaryRole" = EXCLUDED."secondaryRole",
        lanes = EXCLUDED.lanes,
        "damageType" = EXCLUDED."damageType",
        "accentColor" = EXCLUDED."accentColor",
        "imageUrl" = EXCLUDED."imageUrl",
        meta = EXCLUDED.meta,
        stats = EXCLUDED.stats,
        counters = EXCLUDED.counters,
        "counteredBy" = EXCLUDED."counteredBy",
        synergies = EXCLUDED.synergies,
        "updatedAt" = EXCLUDED."updatedAt"`,
      [
        hero.id,
        hero.slug,
        hero.name,
        hero.title,
        hero.primaryRole,
        hero.secondaryRole ?? null,
        hero.lanes,
        hero.damageType,
        hero.accentColor,
        hero.imageUrl ?? null,
        JSON.stringify(hero.meta),
        JSON.stringify(hero.stats),
        hero.counters,
        hero.counteredBy,
        hero.synergies,
        now,
      ],
    );
  }
}

async function resolveRequestUser(
  authHeader: string | undefined,
  cookieHeader: string | undefined,
): Promise<AuthUser | null> {
  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(cookieHeader);
    token = cookies[SESSION_COOKIE_NAME];
  }
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const { rows } = await pool.query<UserRow>(
    `SELECT * FROM "User" WHERE id = $1 LIMIT 1`,
    [payload.id],
  );
  return rows[0] ? toPublicUser(rows[0]) : null;
}

// ---------------------------------------------------------------------------
// AI Coach Playbook (Gemini + Tactical Rule Engine Fallback)
// ---------------------------------------------------------------------------

function pickMvpCandidate(picks: (string | null)[]): Hero | null {
  const heroes = picks
    .map((id) => getHeroById(id))
    .filter((h): h is Hero => Boolean(h));
  if (heroes.length === 0) return null;
  const sorted = [...heroes].sort((a, b) => {
    const scoreA = a.meta.metaScore + a.stats.burst * 2 + a.stats.late * 1.5;
    const scoreB = b.meta.metaScore + b.stats.burst * 2 + b.stats.late * 1.5;
    return scoreB - scoreA;
  });
  return sorted[0] ?? null;
}

function joinHeroNames(picks: (string | null)[]): string {
  const names = picks
    .map((id) => getHeroById(id)?.name)
    .filter((n): n is string => Boolean(n));
  return names.length > 0 ? names.join(', ') : 'TBD';
}

function buildRuleBasedPlaybook(
  room: DraftRoomState,
  analysis: DraftAnalysisReport,
): AiCoachPlaybook {
  const blueMvp = pickMvpCandidate(room.bluePicks);
  const redMvp = pickMvpCandidate(room.redPicks);

  const blueEarly =
    analysis.blue.earlyAvg >= 7.2
      ? `${room.blueTeamName} punya tempo early kuat (${analysis.blue.earlyAvg}/10). Invade buff lawan menit 1–3, paksa Turtle pertama, dan snowballed lewat rotasi mid-roam.`
      : `${room.blueTeamName} sebaiknya bermain aman di menit 0–5: jaga lane wave, hindari skirmish paksa sebelum level 4, dan tukar objektif jika ditekan.`;

  const redEarly =
    analysis.red.earlyAvg >= 7.2
      ? `${room.redTeamName} unggul pressure early (${analysis.red.earlyAvg}/10). Tekan Gold/Jungle lawan sejak wave pertama dan kontrol area sungai sebelum Turtle spawn.`
      : `${room.redTeamName} fokus farming efisien menuju item core pertama. Pasang vision di semak sungai agar core tidak terkena gank dini.`;

  const blueMidLate =
    analysis.blue.lateAvg >= 8
      ? `Scaling late-game ${room.blueTeamName} sangat berbahaya (${analysis.blue.lateAvg}/10). Lindungi ${blueMvp?.name ?? 'carry utama'} saat clear wave dan paksa kontes Lord menit 12+.`
      : `Tutup game lebih cepat di mid-game lewat push turret luar bersama Lord pertama; prioritaskan ${analysis.blueCounterItems[0]?.itemName ?? 'item penetrasi/defense inti'}.`;

  const redMidLate =
    analysis.red.lateAvg >= 8
      ? `Di fase mid-late (${analysis.red.lateAvg}/10), ${room.redTeamName} harus memanjangkan tempo hingga ${redMvp?.name ?? 'core'} full-build dan mengandalkan counter item ${analysis.redCounterItems[0]?.itemName ?? 'situasional'}.`
      : `Manfaatkan power spike mid-game ${room.redTeamName} untuk pick-off rotasi dan ambil objektif turret sebelum carry lawan mencapai 4–5 item.`;

  const blueTeamfight =
    analysis.blue.ccAvg >= 6.8
      ? `Inisiasi teamfight 5v5 terkoordinasi: buka ruang untuk CC frontline, kunci ${redMvp?.name ?? 'target prioritas lawan'}, lalu follow-up burst area.`
      : `Mainkan hit-and-run / split-push daripada tabrakan 5v5 langsung; pancing cooldown ultimate lawan dulu sebelum commit penuh.`;

  const redTeamfight =
    analysis.red.ccAvg >= 6.8
      ? `Gunakan combo CC berlapis saat kontes Lord/Turtle; tahan skill crowd-control untuk memutus masuknya ${blueMvp?.name ?? 'diver lawan'}.`
      : `Pecah fokus musuh di beberapa lane dan incar pick-off terisolasi, jaga jarak aman backline dari combo ${analysis.keyMatchups[0]?.reason ?? 'inisiasi lawan'}.`;

  return {
    source: 'rule-engine',
    generatedAt: new Date().toISOString(),
    overview: `${analysis.verdict.headline} (${room.blueTeamName} Grade ${analysis.verdict.draftGrades.blue} vs ${room.redTeamName} Grade ${analysis.verdict.draftGrades.red}).`,
    earlyGamePlan: { blue: blueEarly, red: redEarly },
    midLatePlan: { blue: blueMidLate, red: redMidLate },
    teamfightExecution: { blue: blueTeamfight, red: redTeamfight },
    mvpCandidates: {
      blueHeroId: blueMvp?.id ?? null,
      redHeroId: redMvp?.id ?? null,
      reason: `${blueMvp?.name ?? 'Blue Carry'} & ${redMvp?.name ?? 'Red Carry'} menjadi penentu damage dan kontrol objektif utama di match ini.`,
    },
  };
}

async function generateCoachPlaybook(
  room: DraftRoomState,
  analysis: DraftAnalysisReport,
): Promise<AiCoachPlaybook> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildRuleBasedPlaybook(room, analysis);
  }

  const primaryModel =
    process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite';
  const modelsToTry = Array.from(
    new Set([
      primaryModel,
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
    ]),
  );
  const prompt = [
    'You are an MPL Mobile Legends: Bang Bang (MLBB) head coach.',
    'Analyze this 5v5 draft and return ONLY valid JSON matching the exact schema:',
    '{"overview":string,"earlyGamePlan":{"blue":string,"red":string},"midLatePlan":{"blue":string,"red":string},"teamfightExecution":{"blue":string,"red":string},"mvpReason":string}',
    'Keep each field concise (1-2 sharp tactical sentences in Indonesian).',
    `Blue Team (${room.blueTeamName}): Picks=[${joinHeroNames(room.bluePicks)}], Verdict=${analysis.verdict.draftGrades.blue}, CounterItems=[${analysis.blueCounterItems.map((i) => i.itemName).join(', ')}]`,
    `Red Team (${room.redTeamName}): Picks=[${joinHeroNames(room.redPicks)}], Verdict=${analysis.verdict.draftGrades.red}, CounterItems=[${analysis.redCounterItems.map((i) => i.itemName).join(', ')}]`,
    `Key Matchups: ${analysis.keyMatchups.map((m) => m.reason).join('; ') || 'Balanced'}`,
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    for (const model of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.4,
          },
        }),
      });

      if (!res.ok) {
        if (res.status === 404 || res.status === 503) continue;
        return buildRuleBasedPlaybook(room, analysis);
      }
      const payload = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return buildRuleBasedPlaybook(room, analysis);

      const parsed = JSON.parse(rawText) as {
        overview?: string;
        earlyGamePlan?: { blue?: string; red?: string };
        midLatePlan?: { blue?: string; red?: string };
        teamfightExecution?: { blue?: string; red?: string };
        mvpReason?: string;
      };

      if (
        !parsed.overview ||
        !parsed.earlyGamePlan?.blue ||
        !parsed.earlyGamePlan?.red ||
        !parsed.midLatePlan?.blue ||
        !parsed.midLatePlan?.red ||
        !parsed.teamfightExecution?.blue ||
        !parsed.teamfightExecution?.red
      ) {
        return buildRuleBasedPlaybook(room, analysis);
      }

      const blueMvp = pickMvpCandidate(room.bluePicks);
      const redMvp = pickMvpCandidate(room.redPicks);

      return {
        source: 'gemini',
        model,
        generatedAt: new Date().toISOString(),
        overview: parsed.overview,
        earlyGamePlan: {
          blue: parsed.earlyGamePlan.blue,
          red: parsed.earlyGamePlan.red,
        },
        midLatePlan: {
          blue: parsed.midLatePlan.blue,
          red: parsed.midLatePlan.red,
        },
        teamfightExecution: {
          blue: parsed.teamfightExecution.blue,
          red: parsed.teamfightExecution.red,
        },
        mvpCandidates: {
          blueHeroId: blueMvp?.id ?? null,
          redHeroId: redMvp?.id ?? null,
          reason:
            parsed.mvpReason ||
            `${blueMvp?.name ?? 'Blue Carry'} & ${redMvp?.name ?? 'Red Carry'} jadi fokus utama match ini.`,
        },
      };
    }

    return buildRuleBasedPlaybook(room, analysis);
  } catch {
    return buildRuleBasedPlaybook(room, analysis);
  } finally {
    clearTimeout(timeout);
  }
}

async function chooseSmartBotHero(
  state: DraftRoomState,
): Promise<{ heroId: string; source: 'gemini' | 'heuristic' } | null> {
  const step = getCurrentStep(state);
  if (!step) return null;

  const fallbackHeroId = chooseBotHero(state);
  if (!fallbackHeroId) return null;

  const apiKey = process.env.GEMINI_API_KEY;
  if (state.botDifficulty === 'normal' || !apiKey) {
    return { heroId: fallbackHeroId, source: 'heuristic' };
  }

  const candidates = recommendHeroes(state, step.side, 14);
  if (candidates.length === 0) {
    return { heroId: fallbackHeroId, source: 'heuristic' };
  }

  const candidateIds = new Set(candidates.map((c) => c.heroId));
  const botSide: Side = step.side;
  const enemySide: Side = botSide === 'blue' ? 'red' : 'blue';

  const allyPicks = botSide === 'blue' ? state.bluePicks : state.redPicks;
  const enemyPicks = enemySide === 'blue' ? state.bluePicks : state.redPicks;
  const allyBans = botSide === 'blue' ? state.blueBans : state.redBans;
  const enemyBans = enemySide === 'blue' ? state.blueBans : state.redBans;

  const allyAnalysis = analyzeTeam(allyPicks, botSide);
  const enemyAnalysis = analyzeTeam(enemyPicks, enemySide);

  const candidateLines = candidates
    .map((c) => {
      const h = getHeroById(c.heroId);
      if (!h) return null;
      return `- ${h.id} (${h.name}): lanes=[${h.lanes.join('/')}], role=${h.primaryRole}, dmg=${h.damageType}, tier=${h.meta.tier}, WR=${h.meta.winRate}%, BR=${h.meta.banRate}%, notes=[${c.reasons.join('; ')}]`;
    })
    .filter((line): line is string => Boolean(line))
    .join('\n');

  const prompt = [
    'You are a pro Mobile Legends: Bang Bang (MLBB) MPL drafter.',
    `Task: Pick the single strongest ${step.type.toUpperCase()} for ${botSide.toUpperCase()} side during ${step.phaseLabel}.`,
    `Mode: ${state.mode} | Step ${state.currentStepIndex + 1}`,
    `Allied Picks: [${joinHeroNames(allyPicks)}] | Unfilled Ally Lanes: [${allyAnalysis.missingLanes.join(', ') || 'Complete'}]`,
    `Enemy Picks: [${joinHeroNames(enemyPicks)}] | Unfilled Enemy Lanes: [${enemyAnalysis.missingLanes.join(', ') || 'Complete'}]`,
    `Bans: Blue=[${joinHeroNames(allyBans)}], Red=[${joinHeroNames(enemyBans)}]`,
    step.type === 'ban'
      ? 'Ban Strategy: Deny S+ priority meta threats, target unfilled enemy lanes in Ban Phase 2, or ban hard counters to your current picks.'
      : 'Pick Strategy: Secure flex/meta power early, fill missing ally lanes cleanly, balance physical/magic damage + frontline CC, and counter enemy picks.',
    'Candidate legal hero IDs (you MUST choose one exact id from this list):',
    candidateLines,
    'Return ONLY valid JSON: {"heroId":"<exact_id_from_list>","reason":"<short 6-10 word reason>"}',
  ].join('\n');

  const primaryModel =
    process.env.GEMINI_BOT_MODEL ??
    process.env.GEMINI_MODEL ??
    'gemini-3.1-flash-lite';
  const modelsToTry = Array.from(
    new Set([
      primaryModel,
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
    ]),
  );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    for (const model of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.25,
            maxOutputTokens: 160,
          },
        }),
      });

      if (!res.ok) {
        if (res.status === 404 || res.status === 503) continue;
        return { heroId: fallbackHeroId, source: 'heuristic' };
      }
      const payload = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return { heroId: fallbackHeroId, source: 'heuristic' };

      const parsed = JSON.parse(rawText) as { heroId?: string };
      const chosenId =
        typeof parsed.heroId === 'string' ? parsed.heroId.trim() : '';

      if (
        chosenId &&
        candidateIds.has(chosenId) &&
        canLockHero(state, botSide, chosenId).ok
      ) {
        return { heroId: chosenId, source: 'gemini' };
      }

      return { heroId: fallbackHeroId, source: 'heuristic' };
    }

    return { heroId: fallbackHeroId, source: 'heuristic' };
  } catch {
    return { heroId: fallbackHeroId, source: 'heuristic' };
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------------------
// Realtime Draft State, Smart Bot & Cross-Isolate WebSocket Sync
// ---------------------------------------------------------------------------

interface SocketClientEntry {
  ws: NeonWSContext;
  code: string | null;
  role: ClientRole;
}

const clients = new Map<WebSocket, SocketClientEntry>();
const roomPollSnapshots = new Map<string, string>();
const botTimers = new Map<string, ReturnType<typeof setTimeout>>();
const turnTimers = new Map<string, ReturnType<typeof setTimeout>>();
const botInFlight = new Map<string, number>();

let metaSyncStatus = {
  isSyncing: false,
  lastError: null as string | null,
};

function sendWs(ws: NeonWSContext, event: string, payload: unknown): void {
  if (ws.readyState !== 1) return;
  ws.send(JSON.stringify({ event, payload }));
}

function getSpectatorCount(code: string): number {
  let count = 0;
  for (const entry of clients.values()) {
    if (entry.code === code && entry.role === 'spectator') count += 1;
  }
  return count;
}

function snapshotSignature(state: DraftRoomState): string {
  return `${state.status}:${state.currentStepIndex}:${state.blueReady}:${state.redReady}:${state.actions.length}:${state.stepDeadlineAt ?? ''}`;
}

function broadcastRoomState(state: DraftRoomState): void {
  roomPollSnapshots.set(state.code, snapshotSignature(state));
  const analysis = analyzeDraft(state);
  const spectatorCount = getSpectatorCount(state.code);

  for (const entry of clients.values()) {
    if (entry.code === state.code) {
      sendWs(entry.ws, 'room:state', {
        room: state,
        analysis,
        spectatorCount,
      });
    }
  }
}

function broadcastRoomHover(
  code: string,
  heroId: string | null,
  side: Side,
): void {
  for (const entry of clients.values()) {
    if (entry.code === code) {
      sendWs(entry.ws, 'room:hover', { heroId, side });
    }
  }
}

function clearRoomTimers(code: string): void {
  botInFlight.delete(code);
  const bt = botTimers.get(code);
  if (bt) {
    clearTimeout(bt);
    botTimers.delete(code);
  }
  const tt = turnTimers.get(code);
  if (tt) {
    clearTimeout(tt);
    turnTimers.delete(code);
  }
}

async function applyExpiredTimeoutIfNeeded(
  state: DraftRoomState,
): Promise<DraftRoomState> {
  if (state.status !== 'active' || !state.stepDeadlineAt) return state;
  const deadlineMs = new Date(state.stepDeadlineAt).getTime();
  if (Date.now() < deadlineMs) return state;

  const step = getCurrentStep(state);
  if (!step) return state;

  const fresh = await getRoomByCode(state.code);
  if (!fresh || fresh.status !== 'active') return fresh ?? state;
  if (fresh.currentStepIndex !== state.currentStepIndex) return fresh;

  const updated = applyDraftAction(fresh, {
    side: step.side,
    isAuto: true,
  });
  await saveRoomState(updated);
  return updated;
}

function scheduleRoomTimers(state: DraftRoomState): void {
  clearRoomTimers(state.code);
  if (state.status !== 'active') return;

  const step = getCurrentStep(state);
  if (!step) return;

  if (state.stepDeadlineAt) {
    const ms = Math.max(
      50,
      new Date(state.stepDeadlineAt).getTime() - Date.now(),
    );
    const tt = setTimeout(() => {
      void (async () => {
        const current = await getRoomByCode(state.code);
        if (!current || current.status !== 'active') return;
        const afterTimeout = await applyExpiredTimeoutIfNeeded(current);
        if (afterTimeout.currentStepIndex !== current.currentStepIndex || afterTimeout.status !== current.status) {
          broadcastRoomState(afterTimeout);
          scheduleRoomTimers(afterTimeout);
        }
      })();
    }, ms);
    tt.unref?.();
    turnTimers.set(state.code, tt);
  }

  if (state.controlMode === 'bot') {
    const botSide: Side = state.botSide ?? 'red';
    if (step.side === botSide) {
      const expectedStepIndex = state.currentStepIndex;
      const expectedCreatedAt = state.createdAt;
      botInFlight.set(state.code, expectedStepIndex);

      void Promise.all([
        chooseSmartBotHero(state),
        new Promise<void>((resolve) => {
          const t = setTimeout(resolve, 750);
          t.unref?.();
          botTimers.set(state.code, t);
        }),
      ]).then(async ([decision]) => {
        if (botInFlight.get(state.code) !== expectedStepIndex) return;

        const current = await getRoomByCode(state.code);
        if (
          !current ||
          current.status !== 'active' ||
          current.currentStepIndex !== expectedStepIndex ||
          current.createdAt !== expectedCreatedAt
        ) {
          return;
        }
        const activeStep = getCurrentStep(current);
        if (!activeStep || activeStep.side !== botSide) return;

        const chosenHeroId = decision?.heroId ?? chooseBotHero(current);
        if (!chosenHeroId) return;

        broadcastRoomHover(state.code, chosenHeroId, botSide);

        const lockTimer = setTimeout(() => {
          void (async () => {
            const latest = await getRoomByCode(state.code);
            if (
              !latest ||
              latest.status !== 'active' ||
              latest.currentStepIndex !== expectedStepIndex ||
              latest.createdAt !== expectedCreatedAt
            ) {
              return;
            }
            const lockStep = getCurrentStep(latest);
            if (!lockStep || lockStep.side !== botSide) return;

            const validation = canLockHero(latest, botSide, chosenHeroId);
            const resolved = validation.ok
              ? chosenHeroId
              : chooseBotHero(latest);
            if (!resolved) return;

            botInFlight.delete(state.code);
            const nextState = applyDraftAction(latest, {
              side: botSide,
              heroId: resolved,
              isAuto: false,
            });
            await saveRoomState(nextState);
            broadcastRoomState(nextState);
            scheduleRoomTimers(nextState);
          })();
        }, 400);
        lockTimer.unref?.();
        botTimers.set(state.code, lockTimer);
      });
    }
  }
}

// 25s heartbeat & cross-isolate poller (runs ONLY when clients are connected!)
const heartbeatTimer = setInterval(() => {
  for (const entry of clients.values()) {
    if (entry.ws.readyState === 1) {
      sendWs(entry.ws, 'ping', {});
    }
  }
}, 25_000);
heartbeatTimer.unref?.();

let pollingRooms = false;
const pollerTimer = setInterval(() => {
  if (pollingRooms || clients.size === 0) return;
  const activeCodes = new Set<string>();
  for (const entry of clients.values()) {
    if (entry.code) activeCodes.add(entry.code);
  }
  if (activeCodes.size === 0) return;

  pollingRooms = true;
  void (async () => {
    try {
      for (const code of activeCodes) {
        const room = await getRoomByCode(code);
        if (!room) continue;
        const checked = await applyExpiredTimeoutIfNeeded(room);
        const sig = snapshotSignature(checked);
        const prev = roomPollSnapshots.get(code);
        if (prev !== sig) {
          broadcastRoomState(checked);
          scheduleRoomTimers(checked);
        }
      }
    } catch (err) {
      console.error('[ws-poll]', err);
    } finally {
      pollingRooms = false;
    }
  })();
}, 1200);
pollerTimer.unref?.();

// ---------------------------------------------------------------------------
// Hono App Setup
// ---------------------------------------------------------------------------

const app = new Hono();

const corsMiddleware = cors({
  origin: (origin) => {
    const raw = process.env.CORS_ORIGIN?.trim();
    if (!raw || raw === '*') return origin || '*';
    const allowed = raw.split(',').map((s) => s.trim());
    return allowed.includes(origin) ? origin : allowed[0] ?? '*';
  },
  credentials: true,
  allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
});

app.use('/', corsMiddleware);
app.use('/health', corsMiddleware);
app.use('/api/*', corsMiddleware);

app.get('/', (c) => {
  return c.json({
    service: 'draft-arena-neon-api',
    status: 'ok',
    health: '/health',
    patchVersion: getMetaSnapshot().patchVersion,
  });
});

app.get('/health', async (c) => {
  let dbOk = false;
  try {
    await pool.query('SELECT 1');
    dbOk = true;
  } catch {
    dbOk = false;
  }

  return c.json({
    status: 'ok',
    storageMode: 'prisma',
    dbOk,
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    patchVersion: getMetaSnapshot().patchVersion,
    heroCount: HEROES.length,
    aiBotEnabled: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.get('/api/meta/status', (c) => {
  const snapshot = getMetaSnapshot();
  return c.json({
    ...snapshot,
    heroCount: HEROES.length,
    autoSyncEnabled: false,
    intervalMs: 21600000,
    nextSyncAt: null,
    isSyncing: metaSyncStatus.isSyncing,
    lastError: metaSyncStatus.lastError,
  });
});

app.post('/api/meta/sync', async (c) => {
  if (metaSyncStatus.isSyncing) {
    return c.json({
      synced: false,
      status: {
        ...getMetaSnapshot(),
        heroCount: HEROES.length,
        autoSyncEnabled: false,
        intervalMs: 21600000,
        nextSyncAt: null,
        isSyncing: true,
        lastError: metaSyncStatus.lastError,
      },
      metaSnapshot: getMetaSnapshot(),
    });
  }

  metaSyncStatus.isSyncing = true;
  try {
    const result = await fetchLiveHeroCatalog({ existingHeroes: HEROES });
    updateHeroCatalog(result.heroes, result.metaSnapshot);
    await upsertHeroesToDb(result.heroes);
    metaSyncStatus.lastError = null;
    return c.json({
      synced: true,
      status: {
        ...getMetaSnapshot(),
        heroCount: HEROES.length,
        autoSyncEnabled: false,
        intervalMs: 21600000,
        nextSyncAt: null,
        isSyncing: false,
        lastError: null,
      },
      metaSnapshot: getMetaSnapshot(),
    });
  } catch (err) {
    metaSyncStatus.lastError =
      err instanceof Error ? err.message : 'Unknown meta sync error';
    return c.json({
      synced: false,
      status: {
        ...getMetaSnapshot(),
        heroCount: HEROES.length,
        autoSyncEnabled: false,
        intervalMs: 21600000,
        nextSyncAt: null,
        isSyncing: false,
        lastError: metaSyncStatus.lastError,
      },
      metaSnapshot: getMetaSnapshot(),
    });
  } finally {
    metaSyncStatus.isSyncing = false;
  }
});

app.get('/api/heroes', (c) => {
  const q = c.req.query('q');
  const laneParam = c.req.query('lane') ?? 'ALL';
  const roleParam = c.req.query('role') ?? 'ALL';
  const tierParam = c.req.query('tier') ?? 'ALL';
  const sortByParam = c.req.query('sortBy') ?? 'meta';

  const heroes = searchHeroes({
    q,
    lane: laneParam as Lane | 'ALL',
    role: roleParam as HeroRole | 'ALL',
    tier: tierParam as MetaTier | 'ALL',
    sortBy: sortByParam as HeroSortBy,
  });

  return c.json({ heroes, metaSnapshot: getMetaSnapshot() });
});

app.post('/api/auth/register', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid registration payload', issues: parsed.error.issues },
      400,
    );
  }

  const emailRes = await pool.query<UserRow>(
    `SELECT * FROM "User" WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [parsed.data.email],
  );
  if (emailRes.rows[0]) {
    return c.json({ error: 'Email is already registered.' }, 409);
  }

  const usernameRes = await pool.query<UserRow>(
    `SELECT * FROM "User" WHERE LOWER(username) = LOWER($1) LIMIT 1`,
    [parsed.data.username],
  );
  if (usernameRes.rows[0]) {
    return c.json({ error: 'Username is already taken.' }, 409);
  }

  const id = crypto.randomUUID();
  const passwordHash = hashPassword(parsed.data.password);
  const { rows } = await pool.query<UserRow>(
    `INSERT INTO "User" (id, username, email, "passwordHash", "favoriteLane", "rankTier", "createdAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      id,
      parsed.data.username,
      parsed.data.email.toLowerCase(),
      passwordHash,
      parsed.data.favoriteLane,
      parsed.data.rankTier,
      new Date(),
    ],
  );

  const user = toPublicUser(rows[0]!);
  const token = signSessionToken(user);
  c.header('Set-Cookie', buildSessionCookie(token, 7 * 24 * 60 * 60));
  return c.json({ user, token }, 201);
});

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid login payload', issues: parsed.error.issues },
      400,
    );
  }

  const { rows } = await pool.query<UserRow>(
    `SELECT * FROM "User" WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [parsed.data.email],
  );
  const found = rows[0];
  if (!found || !verifyPassword(parsed.data.password, found.passwordHash)) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const user = toPublicUser(found);
  const token = signSessionToken(user);
  c.header('Set-Cookie', buildSessionCookie(token, 7 * 24 * 60 * 60));
  return c.json({ user, token });
});

app.post('/api/auth/logout', (c) => {
  c.header('Set-Cookie', buildSessionCookie('', 0));
  return c.json({ ok: true });
});

app.get('/api/auth/me', async (c) => {
  const user = await resolveRequestUser(
    c.req.header('authorization'),
    c.req.header('cookie'),
  );
  if (!user) return c.json({ error: 'Not authenticated.' }, 401);
  return c.json({ user });
});

app.get('/api/dashboard', async (c) => {
  const user = await resolveRequestUser(
    c.req.header('authorization'),
    c.req.header('cookie'),
  );
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const { rows } = await pool.query<DraftRoomRow>(
    `SELECT * FROM "DraftRoom" WHERE "ownerUserId" = $1 ORDER BY "createdAt" DESC LIMIT 30`,
    [user.id],
  );
  const drafts = await hydrateActionsForRooms(rows);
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

  return c.json({ user, stats, drafts });
});

app.delete('/api/dashboard/drafts/:code', async (c) => {
  const user = await resolveRequestUser(
    c.req.header('authorization'),
    c.req.header('cookie'),
  );
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const code = c.req.param('code').trim().toUpperCase();
  const res = await pool.query(
    `DELETE FROM "DraftRoom" WHERE code = $1 AND "ownerUserId" = $2`,
    [code, user.id],
  );
  if (!res.rowCount) {
    return c.json({ error: `Draft ${code} not found.` }, 404);
  }
  clearRoomTimers(code);
  roomPollSnapshots.delete(code);
  return c.json({ deleted: true });
});

app.post('/api/rooms', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid room payload', issues: parsed.error.issues },
      400,
    );
  }

  const currentUser = await resolveRequestUser(
    c.req.header('authorization'),
    c.req.header('cookie'),
  );

  let code = generateRoomCode();
  while (await getRoomByCode(code)) {
    code = generateRoomCode();
  }

  const state = createInitialRoomState({
    code,
    mode: parsed.data.mode,
    controlMode: parsed.data.controlMode,
    botSide: parsed.data.botSide,
    botDifficulty: parsed.data.botDifficulty,
    turnSeconds: parsed.data.turnSeconds,
    blueTeamName: parsed.data.blueTeamName,
    redTeamName: parsed.data.redTeamName,
    ownerUserId: currentUser?.id,
  });

  await saveRoomState(state);
  return c.json({ room: state, tokens: issueRoomTokens(code) }, 201);
});

app.get('/api/rooms/:code', async (c) => {
  const code = c.req.param('code').trim().toUpperCase();
  const room = await getRoomByCode(code);
  if (!room) return c.json({ error: `Room ${code} not found.` }, 404);

  const updated = await applyExpiredTimeoutIfNeeded(room);
  return c.json({ room: updated, analysis: analyzeDraft(updated) });
});

app.post('/api/rooms/:code/coach', async (c) => {
  const code = c.req.param('code').trim().toUpperCase();
  const room = await getRoomByCode(code);
  if (!room) return c.json({ error: `Room ${code} not found.` }, 404);

  const analysis = analyzeDraft(room);
  const playbook = await generateCoachPlaybook(room, analysis);
  return c.json({ playbook });
});

app.get('/api/drafts', async (c) => {
  const rawLimit = Number(c.req.query('limit') ?? 12);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(30, Math.floor(rawLimit)))
    : 12;

  const { rows } = await pool.query<DraftRoomRow>(
    `SELECT * FROM "DraftRoom" WHERE status = 'completed' ORDER BY "completedAt" DESC NULLS LAST, "createdAt" DESC LIMIT $1`,
    [limit],
  );
  const drafts = await hydrateActionsForRooms(rows);
  return c.json({ drafts });
});

app.post('/api/analyze', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = analyzeDraftSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid analyze payload', issues: parsed.error.issues },
      400,
    );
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

  if (synthetic.status === 'active') {
    synthetic.currentStepIndex = parsed.data.nextSide === 'blue' ? 6 : 7;
  }

  return c.json({ analysis: analyzeDraft(synthetic) });
});

// ---------------------------------------------------------------------------
// Native WebSocket Endpoint (/ws) — NEVER wrap with cors()
// ---------------------------------------------------------------------------

async function handleWsMessage(
  ws: NeonWSContext,
  rawText: string,
): Promise<void> {
  let msg: { event?: string; payload?: unknown };
  try {
    msg = JSON.parse(rawText) as { event?: string; payload?: unknown };
  } catch {
    return;
  }

  const rawSocket = ws.raw;
  const entry = clients.get(rawSocket);
  if (!entry) return;

  if (msg.event === 'room:join') {
    const parsed = joinRoomSchema.safeParse(msg.payload);
    if (!parsed.success) {
      sendWs(ws, 'room:error', { message: 'Invalid room:join payload.' });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const loaded = await getRoomByCode(code);
    if (!loaded) {
      sendWs(ws, 'room:error', {
        code: 'ROOM_NOT_FOUND',
        message: `Room ${code} was not found.`,
      });
      return;
    }

    const room = await applyExpiredTimeoutIfNeeded(loaded);
    const role = resolveRoomRole(room, parsed.data.token);
    entry.code = code;
    entry.role = role;

    roomPollSnapshots.set(code, snapshotSignature(room));
    sendWs(ws, 'room:joined', {
      room,
      analysis: analyzeDraft(room),
      role,
      spectatorCount: getSpectatorCount(code),
    });

    broadcastRoomState(room);
    scheduleRoomTimers(room);
    return;
  }

  if (msg.event === 'room:ready') {
    const parsed = readyRoomSchema.safeParse(msg.payload);
    if (!parsed.success) {
      sendWs(ws, 'room:error', { message: 'Invalid room:ready payload.' });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const room = await getRoomByCode(code);
    if (!room) {
      sendWs(ws, 'room:error', { message: `Room ${code} not found.` });
      return;
    }
    if (room.status !== 'waiting') return;

    if (entry.role === 'spectator') {
      sendWs(ws, 'room:error', {
        code: 'UNAUTHORIZED',
        message: 'Spectators cannot ready up.',
      });
      return;
    }

    let updated: DraftRoomState;
    if (
      entry.role === 'solo' ||
      room.controlMode === 'solo' ||
      room.controlMode === 'bot'
    ) {
      updated = startDraftRoom(room);
    } else {
      const side: Side =
        entry.role === 'blue' || entry.role === 'red'
          ? entry.role
          : (parsed.data.side ?? 'blue');
      const next = {
        ...room,
        blueReady: side === 'blue' ? true : room.blueReady,
        redReady: side === 'red' ? true : room.redReady,
      };
      updated =
        next.blueReady && next.redReady ? startDraftRoom(next) : next;
    }

    await saveRoomState(updated);
    broadcastRoomState(updated);
    scheduleRoomTimers(updated);
    return;
  }

  if (msg.event === 'room:hover') {
    const parsed = hoverHeroSchema.safeParse(msg.payload);
    if (!parsed.success) {
      sendWs(ws, 'room:error', { message: 'Invalid room:hover payload.' });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const room = await getRoomByCode(code);
    if (!room || room.status !== 'active') return;
    const step = getCurrentStep(room);
    if (!step) return;
    if (entry.role === 'spectator') return;
    if (entry.role !== 'solo' && entry.role !== step.side) return;
    if (parsed.data.heroId !== null && !getHeroById(parsed.data.heroId)) return;

    broadcastRoomHover(code, parsed.data.heroId, step.side);
    return;
  }

  if (msg.event === 'room:lock') {
    const parsed = lockHeroSchema.safeParse(msg.payload);
    if (!parsed.success) {
      sendWs(ws, 'room:error', { message: 'Invalid room:lock payload.' });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const loaded = await getRoomByCode(code);
    if (!loaded) {
      sendWs(ws, 'room:error', { message: `Room ${code} not found.` });
      return;
    }

    const room = await applyExpiredTimeoutIfNeeded(loaded);
    const step = getCurrentStep(room);
    if (!step) {
      sendWs(ws, 'room:error', { message: 'Draft is not active.' });
      return;
    }
    if (entry.role === 'spectator') {
      sendWs(ws, 'room:error', {
        code: 'UNAUTHORIZED',
        message: 'Spectators cannot lock heroes.',
      });
      return;
    }

    const actingSide: Side = entry.role === 'solo' ? step.side : entry.role;
    const validation = canLockHero(room, actingSide, parsed.data.heroId);
    if (!validation.ok) {
      sendWs(ws, 'room:error', {
        code: 'INVALID_ACTION',
        message: validation.reason ?? 'Invalid draft action.',
      });
      return;
    }

    const updated = applyDraftAction(room, {
      side: actingSide,
      heroId: parsed.data.heroId,
      isAuto: false,
    });
    await saveRoomState(updated);
    broadcastRoomState(updated);
    scheduleRoomTimers(updated);
    return;
  }

  if (msg.event === 'room:rematch') {
    const parsed = rematchRoomSchema.safeParse(msg.payload);
    if (!parsed.success) {
      sendWs(ws, 'room:error', { message: 'Invalid room:rematch payload.' });
      return;
    }

    const code = parsed.data.code.toUpperCase();
    const prev = await getRoomByCode(code);
    if (!prev) return;
    if (entry.role === 'spectator') {
      sendWs(ws, 'room:error', {
        code: 'UNAUTHORIZED',
        message: 'Spectators cannot trigger a rematch.',
      });
      return;
    }

    clearRoomTimers(code);
    const reset = createInitialRoomState({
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

    await saveRoomState(reset);
    broadcastRoomState(reset);
  }
}

app.get(
  '/ws',
  upgradeWebSocket(() => ({
    onOpen(_event, ws) {
      clients.set(ws.raw, {
        ws,
        code: null,
        role: 'spectator',
      });
    },
    onMessage(event, ws) {
      if (typeof event.data !== 'string') return;
      void handleWsMessage(ws, event.data);
    },
    onClose(_event, ws) {
      const removed = clients.get(ws.raw);
      clients.delete(ws.raw);
      if (removed?.code) {
        const roomCode = removed.code;
        void getRoomByCode(roomCode).then((room) => {
          if (room) broadcastRoomState(room);
        });
      }
    },
  })),
);

export default app;
