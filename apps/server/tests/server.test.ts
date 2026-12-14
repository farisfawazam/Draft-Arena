import {
  createInitialRoomState,
  getMetaSnapshot,
  HEROES,
  RONE_POSITIONS_URL,
  RONE_RANK_URL,
  RONE_VERSION_URL,
  startDraftRoom,
  updateHeroCatalog,
  type FetchLike,
  type RoomJoinedPayload,
  type RoomStatePayload,
} from '@draft-arena/shared';
import { io as createClient, type Socket } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServerApp, type ServerAppInstance } from '../src/app';
import { InMemoryDraftRepository } from '../src/repositories/draftRepository';
import { chooseSmartBotHero } from '../src/services/aiBotService';

function waitForEvent<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${event}"`));
    }, 5000);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('DraftArena Server REST + Socket.IO', () => {
  let serverApp: ServerAppInstance;
  let baseUrl: string;
  const openSockets: Socket[] = [];
  const originalHeroes = structuredClone(HEROES);
  const originalSnapshot = getMetaSnapshot();

  beforeEach(async () => {
    serverApp = createServerApp({
      repository: new InMemoryDraftRepository(),
      corsOrigin: '*',
      geminiApiKey: '',
    });
    await new Promise<void>((resolve) => {
      serverApp.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = serverApp.httpServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    for (const sock of openSockets) {
      sock.disconnect();
    }
    openSockets.length = 0;
    await serverApp.close();
    updateHeroCatalog(structuredClone(originalHeroes), { ...originalSnapshot });
  });

  function connectSocket(): Socket {
    const client = createClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    openSockets.push(client);
    return client;
  }

  it('serves health, filtered heroes, room creation, and draft analysis endpoints', async () => {
    const health = await request(serverApp.app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.storageMode).toBe('memory');

    const jungleHeroes = await request(serverApp.app).get('/api/heroes?lane=Jungle');
    expect(jungleHeroes.status).toBe(200);
    expect(jungleHeroes.body.heroes.length).toBeGreaterThan(5);
    for (const hero of jungleHeroes.body.heroes) {
      expect(hero.lanes).toContain('Jungle');
    }

    const created = await request(serverApp.app).post('/api/rooms').send({
      mode: 'tournament_10ban',
      controlMode: 'versus',
      turnSeconds: 30,
      blueTeamName: 'EVOS',
      redTeamName: 'RRQ',
    });
    expect(created.status).toBe(201);
    expect(created.body.room.code).toHaveLength(6);
    expect(created.body.tokens.blueToken).toBeTruthy();
    expect(created.body.tokens.redToken).toBeTruthy();

    const fetched = await request(serverApp.app).get(
      `/api/rooms/${created.body.room.code}`,
    );
    expect(fetched.status).toBe(200);
    expect(fetched.body.room.blueTeamName).toBe('EVOS');
    expect(fetched.body.analysis).toBeDefined();

    const analyzed = await request(serverApp.app)
      .post('/api/analyze')
      .send({
        bluePicks: ['khufra', 'pharsa'],
        redPicks: ['fanny', 'ling'],
        nextSide: 'blue',
      });
    expect(analyzed.status).toBe(200);
    expect(analyzed.body.analysis.keyMatchups.length).toBeGreaterThan(0);
  });

  it('synchronizes live 2-captain draft actions and spectators via Socket.IO', async () => {
    const created = await request(serverApp.app).post('/api/rooms').send({
      mode: 'ranked_6ban',
      controlMode: 'versus',
      turnSeconds: 30,
      blueTeamName: 'ONIC',
      redTeamName: 'TLID',
    });
    const code = created.body.room.code as string;
    const { blueToken, redToken } = created.body.tokens as {
      blueToken: string;
      redToken: string;
    };

    const blueSocket = connectSocket();
    const redSocket = connectSocket();
    const specSocket = connectSocket();

    await Promise.all([
      waitForEvent(blueSocket, 'connect'),
      waitForEvent(redSocket, 'connect'),
      waitForEvent(specSocket, 'connect'),
    ]);

    const blueJoinedP = waitForEvent<RoomJoinedPayload>(blueSocket, 'room:joined');
    blueSocket.emit('room:join', { code, token: blueToken });
    const blueJoined = await blueJoinedP;
    expect(blueJoined.role).toBe('blue');

    const redJoinedP = waitForEvent<RoomJoinedPayload>(redSocket, 'room:joined');
    redSocket.emit('room:join', { code, token: redToken });
    const redJoined = await redJoinedP;
    expect(redJoined.role).toBe('red');

    const specJoinedP = waitForEvent<RoomJoinedPayload>(specSocket, 'room:joined');
    specSocket.emit('room:join', { code });
    const specJoined = await specJoinedP;
    expect(specJoined.role).toBe('spectator');

    // Ready up both captains
    blueSocket.emit('room:ready', { code });
    await waitForEvent<RoomStatePayload>(specSocket, 'room:state');

    const activeStateP = waitForEvent<RoomStatePayload>(specSocket, 'room:state');
    redSocket.emit('room:ready', { code });
    const activeState = await activeStateP;
    expect(activeState.room.status).toBe('active');
    expect(activeState.room.currentStepIndex).toBe(0);

    // Red cannot lock during Blue's turn
    const errP = waitForEvent<{ code?: string; message: string }>(
      redSocket,
      'room:error',
    );
    redSocket.emit('room:lock', { code, heroId: 'fanny' });
    const err = await errP;
    expect(err.code).toBe('INVALID_ACTION');

    // Blue hovers then locks Fanny ban
    const hoverP = waitForEvent<{ heroId: string | null; side: string }>(
      specSocket,
      'room:hover',
    );
    blueSocket.emit('room:hover', { code, heroId: 'fanny' });
    const hoverEvt = await hoverP;
    expect(hoverEvt.heroId).toBe('fanny');

    const afterBlueBanP = waitForEvent<RoomStatePayload>(specSocket, 'room:state');
    blueSocket.emit('room:lock', { code, heroId: 'fanny' });
    const afterBlueBan = await afterBlueBanP;
    expect(afterBlueBan.room.blueBans[0]).toBe('fanny');
    expect(afterBlueBan.room.currentStepIndex).toBe(1);

    // Red locks Ling ban
    const afterRedBanP = waitForEvent<RoomStatePayload>(specSocket, 'room:state');
    redSocket.emit('room:lock', { code, heroId: 'ling' });
    const afterRedBan = await afterRedBanP;
    expect(afterRedBan.room.redBans[0]).toBe('ling');
    expect(afterRedBan.room.currentStepIndex).toBe(2);
  });

  it('completes a full solo draft and persists it to recent completed drafts', async () => {
    const created = await request(serverApp.app).post('/api/rooms').send({
      mode: 'ranked_6ban',
      controlMode: 'solo',
      turnSeconds: 30,
      blueTeamName: 'SoloBlue',
      redTeamName: 'SoloRed',
    });
    const code = created.body.room.code as string;
    const soloToken = created.body.tokens.soloToken as string;

    const soloSocket = connectSocket();
    await waitForEvent(soloSocket, 'connect');

    const joinedP = waitForEvent<RoomJoinedPayload>(soloSocket, 'room:joined');
    soloSocket.emit('room:join', { code, token: soloToken });
    const joined = await joinedP;
    expect(joined.role).toBe('solo');

    const activeP = waitForEvent<RoomStatePayload>(soloSocket, 'room:state');
    soloSocket.emit('room:ready', { code });
    const active = await activeP;
    expect(active.room.status).toBe('active');

    let latest = active.room;
    for (let i = 0; i < 16; i += 1) {
      const nextP = waitForEvent<RoomStatePayload>(soloSocket, 'room:state');
      soloSocket.emit('room:lock', { code, heroId: HEROES[i]!.id });
      const nextPayload = await nextP;
      latest = nextPayload.room;
    }

    expect(latest.status).toBe('completed');
    expect(latest.actions).toHaveLength(16);

    const recent = await request(serverApp.app).get('/api/drafts');
    expect(recent.status).toBe(200);
    expect(recent.body.drafts.some((d: { code: string }) => d.code === code)).toBe(
      true,
    );
  });

  it('supports runtime meta status inspection and live sync via POST /api/meta/sync', async () => {
    await serverApp.close();

    const mockFetch: FetchLike = async (url) => {
      if (url === RONE_VERSION_URL) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: { records: [{ data: { game_version: '2.3.0' } }] },
          }),
        };
      }
      if (url === RONE_RANK_URL) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              records: [
                {
                  data: {
                    main_heroid: 888,
                    main_hero_win_rate: 0.56,
                    main_hero_appearance_rate: 0.018,
                    main_hero_ban_rate: 0.61,
                    main_hero: {
                      data: {
                        name: 'Asteria',
                        head: 'https://akmweb.youngjoygame.com/asteria.png',
                      },
                    },
                  },
                },
              ],
            },
          }),
        };
      }
      if (url === RONE_POSITIONS_URL) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              records: [
                {
                  data: {
                    hero_id: 888,
                    hero: {
                      data: {
                        name: 'Asteria',
                        smallmap: 'https://akmweb.youngjoygame.com/asteria.png',
                        roadsort: [{ data: { road_sort_title: 'Roam' } }],
                        sortid: [{ data: { sort_title: 'support' } }],
                      },
                    },
                    relation: {},
                  },
                },
              ],
            },
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    serverApp = createServerApp({
      repository: new InMemoryDraftRepository(),
      corsOrigin: '*',
      autoSyncMeta: false,
      metaFetchImpl: mockFetch,
    });

    const beforeStatus = await request(serverApp.app).get('/api/meta/status');
    expect(beforeStatus.status).toBe(200);
    expect(beforeStatus.body.autoSyncEnabled).toBe(false);

    const syncRes = await request(serverApp.app).post('/api/meta/sync');
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.synced).toBe(true);
    expect(syncRes.body.metaSnapshot.patchVersion).toBe('2.3.0');

    const heroesRes = await request(serverApp.app).get('/api/heroes');
    expect(heroesRes.status).toBe(200);
    expect(heroesRes.body.metaSnapshot.patchVersion).toBe('2.3.0');
    expect(heroesRes.body.heroes.some((h: { id: string }) => h.id === 'asteria')).toBe(
      true,
    );
  });

  it('automates AI bot turn in controlMode=bot after human locks in', async () => {
    await serverApp.close();
    serverApp = createServerApp({
      repository: new InMemoryDraftRepository(),
      corsOrigin: '*',
      botThinkDelayMs: 20,
      botLockDelayMs: 10,
    });
    await new Promise<void>((resolve) => {
      serverApp.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = serverApp.httpServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const created = await request(serverApp.app).post('/api/rooms').send({
      mode: 'ranked_6ban',
      controlMode: 'bot',
      botSide: 'red',
      botDifficulty: 'pro',
      turnSeconds: 30,
      blueTeamName: 'Player',
      redTeamName: 'DraftBot Pro',
    });
    expect(created.status).toBe(201);
    const code = created.body.room.code as string;
    const soloToken = created.body.tokens.soloToken as string;

    const client = connectSocket();
    await waitForEvent(client, 'connect');

    const joinedP = waitForEvent<RoomJoinedPayload>(client, 'room:joined');
    client.emit('room:join', { code, token: soloToken });
    const joined = await joinedP;
    expect(joined.role).toBe('blue');

    const activeP = waitForEvent<RoomStatePayload>(client, 'room:state');
    client.emit('room:ready', { code });
    const active = await activeP;
    expect(active.room.status).toBe('active');

    // Wait for both human Blue lock (step 0) and automated Bot Red lock (step 1)
    const afterBotStateP = new Promise<RoomStatePayload>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Timed out waiting for bot step')),
        5000,
      );
      client.on('room:state', (payload: RoomStatePayload) => {
        if (payload.room.currentStepIndex >= 2) {
          clearTimeout(timeout);
          resolve(payload);
        }
      });
    });

    client.emit('room:lock', { code, heroId: 'fanny' });
    const afterBot = await afterBotStateP;

    expect(afterBot.room.blueBans[0]).toBe('fanny');
    expect(afterBot.room.redBans[0]).toBeTruthy();
    expect(afterBot.room.currentStepIndex).toBe(2);
  });

  it('supports auth registration, login, personal dashboard, and deleting owned drafts', async () => {
    const regRes = await request(serverApp.app)
      .post('/api/auth/register')
      .send({
        username: 'KairiTest',
        email: 'kairi@test.gg',
        password: 'password123',
        favoriteLane: 'Jungle',
        rankTier: 'Mythical Immortal',
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.username).toBe('KairiTest');
    expect(regRes.body.token).toBeTruthy();

    const token = regRes.body.token as string;

    const meRes = await request(serverApp.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('kairi@test.gg');

    const loginRes = await request(serverApp.app).post('/api/auth/login').send({
      email: 'kairi@test.gg',
      password: 'password123',
    });
    expect(loginRes.status).toBe(200);
    const loginToken = loginRes.body.token as string;

    const createdRoom = await request(serverApp.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${loginToken}`)
      .send({
        mode: 'ranked_6ban',
        controlMode: 'bot',
        botSide: 'red',
        botDifficulty: 'pro',
        blueTeamName: 'Kairi Squad',
        redTeamName: 'DraftBot Pro',
      });
    expect(createdRoom.status).toBe(201);
    const roomCode = createdRoom.body.room.code as string;

    const dashRes = await request(serverApp.app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${loginToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.stats.totalDrafts).toBe(1);
    expect(
      dashRes.body.drafts.some((d: { code: string }) => d.code === roomCode),
    ).toBe(true);

    const delRes = await request(serverApp.app)
      .delete(`/api/dashboard/drafts/${roomCode}`)
      .set('Authorization', `Bearer ${loginToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);

    const dashAfter = await request(serverApp.app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${loginToken}`);
    expect(dashAfter.status).toBe(200);
    expect(dashAfter.body.stats.totalDrafts).toBe(0);

    const logoutRes = await request(serverApp.app).post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
  });

  it('generates AI Coach playbook using rule-engine fallback and Gemini when configured', async () => {
    const created = await request(serverApp.app).post('/api/rooms').send({
      mode: 'ranked_6ban',
      controlMode: 'solo',
      blueTeamName: 'ONIC',
      redTeamName: 'RRQ',
    });
    const code = created.body.room.code as string;

    // 1. Default rule-engine fallback when no GEMINI_API_KEY
    const fallbackRes = await request(serverApp.app).post(
      `/api/rooms/${code}/coach`,
    );
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.playbook.source).toBe('rule-engine');
    expect(fallbackRes.body.playbook.earlyGamePlan.blue.length).toBeGreaterThan(
      10,
    );

    // 2. Mocked Gemini response when geminiApiKey + coachFetchImpl are provided
    await serverApp.close();
    serverApp = createServerApp({
      repository: new InMemoryDraftRepository(),
      corsOrigin: '*',
      geminiApiKey: 'test-gemini-key',
      coachFetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      overview: 'ONIC holds strong early tempo.',
                      earlyGamePlan: {
                        blue: 'Invade red jungle at level 2.',
                        red: 'Trade Turtle safely.',
                      },
                      midLatePlan: {
                        blue: 'Siege mid turret with Lord.',
                        red: 'Scale to 4 items.',
                      },
                      teamfightExecution: {
                        blue: 'Layer CC onto enemy backline.',
                        red: 'Peel for marksman.',
                      },
                      mvpReason: 'Fredrinn and Fanny dictate tempo.',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    });

    const created2 = await request(serverApp.app).post('/api/rooms').send({
      mode: 'ranked_6ban',
      controlMode: 'solo',
    });
    const code2 = created2.body.room.code as string;

    const geminiRes = await request(serverApp.app).post(
      `/api/rooms/${code2}/coach`,
    );
    expect(geminiRes.status).toBe(200);
    expect(geminiRes.body.playbook.source).toBe('gemini');
    expect(geminiRes.body.playbook.overview).toContain('ONIC');
  });

  it('uses Gemini tactical selector for Pro Bot with strict legal validation and heuristic fallback', async () => {
    let state = startDraftRoom(
      createInitialRoomState({
        code: 'AIBOT1',
        mode: 'ranked_6ban',
        controlMode: 'bot',
        botSide: 'red',
        botDifficulty: 'pro',
        turnSeconds: 30,
        blueTeamName: 'Player',
        redTeamName: 'GeminiBot',
      }),
    );
    state = {
      ...state,
      currentStepIndex: 7, // Red Pick 1
      bluePicks: ['fanny', null, null, null, null],
      blueBans: ['marcel', 'masha', 'sun'],
      redBans: ['obsidia', 'belerick', 'nolan'],
    };

    // 1. Without API key -> heuristic fallback
    const heuristicDecision = await chooseSmartBotHero(state, { apiKey: '' });
    expect(heuristicDecision?.source).toBe('heuristic');
    expect(heuristicDecision?.heroId).toBeTruthy();

    // 2. With valid Gemini candidate response (e.g. khufra vs fanny) -> gemini source
    const geminiDecision = await chooseSmartBotHero(state, {
      apiKey: 'test-key',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      heroId: 'khufra',
                      reason: 'Hard counters Fanny mobility early.',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    });
    expect(geminiDecision?.source).toBe('gemini');
    expect(geminiDecision?.heroId).toBe('khufra');

    // 3. Hallucinated / already-picked heroId -> safely falls back to heuristic
    const fallbackOnInvalid = await chooseSmartBotHero(state, {
      apiKey: 'test-key',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ heroId: 'fanny' }) }],
              },
            },
          ],
        }),
      }),
    });
    expect(fallbackOnInvalid?.source).toBe('heuristic');
    expect(fallbackOnInvalid?.heroId).not.toBe('fanny');

    // 4. API failure -> safely falls back to heuristic
    const fallbackOnError = await chooseSmartBotHero(state, {
      apiKey: 'test-key',
      fetchImpl: async () => ({
        ok: false,
        status: 429,
        json: async () => ({}),
      }),
    });
    expect(fallbackOnError?.source).toBe('heuristic');
    expect(fallbackOnError?.heroId).toBeTruthy();
  });
});
