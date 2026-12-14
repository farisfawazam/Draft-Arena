import type {
  AiCoachPlaybook,
  AuthUser,
  CreateRoomInput,
  DraftAnalysisReport,
  DraftRoomState,
  Hero,
  HeroRole,
  HeroSortBy,
  Lane,
  LoginInput,
  MetaSnapshotInfo,
  MetaTier,
  RegisterInput,
  UserDashboardStats,
} from '@draft-arena/shared';

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const AUTH_TOKEN_KEY = 'draftarena_token';

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export interface HealthResponse {
  status: string;
  storageMode: string;
  dbOk: boolean;
  uptimeSeconds: number;
  patchVersion?: string;
  heroCount?: number;
  aiBotEnabled?: boolean;
}

export interface MetaSyncStatus {
  patchVersion: string;
  syncedAt: string;
  rankScope: string;
  source: string;
  heroCount: number;
  autoSyncEnabled: boolean;
  intervalMs: number;
  nextSyncAt: string | null;
  isSyncing: boolean;
  lastError: string | null;
}

export async function getHealth(): Promise<HealthResponse> {
  return fetchJson<HealthResponse>('/health');
}

export async function fetchHeroesSnapshot(params?: {
  q?: string;
  lane?: Lane | 'ALL';
  role?: HeroRole | 'ALL';
  tier?: MetaTier | 'ALL';
  sortBy?: HeroSortBy;
}): Promise<{ heroes: Hero[]; metaSnapshot: MetaSnapshotInfo }> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.lane && params.lane !== 'ALL') search.set('lane', params.lane);
  if (params?.role && params.role !== 'ALL') search.set('role', params.role);
  if (params?.tier && params.tier !== 'ALL') search.set('tier', params.tier);
  if (params?.sortBy) search.set('sortBy', params.sortBy);
  const qs = search.toString();
  return fetchJson<{ heroes: Hero[]; metaSnapshot: MetaSnapshotInfo }>(
    `/api/heroes${qs ? `?${qs}` : ''}`,
  );
}

export async function listHeroes(params?: {
  q?: string;
  lane?: Lane | 'ALL';
  role?: HeroRole | 'ALL';
}): Promise<Hero[]> {
  const data = await fetchHeroesSnapshot(params);
  return data.heroes;
}

export async function getMetaStatus(): Promise<MetaSyncStatus> {
  return fetchJson<MetaSyncStatus>('/api/meta/status');
}

export async function triggerMetaSync(): Promise<{
  synced: boolean;
  status: MetaSyncStatus;
  metaSnapshot: MetaSnapshotInfo;
}> {
  return fetchJson('/api/meta/sync', {
    method: 'POST',
  });
}

export async function createRoom(input: CreateRoomInput): Promise<{
  room: DraftRoomState;
  tokens: { blueToken: string; redToken: string; soloToken: string };
}> {
  return fetchJson('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getRoom(code: string): Promise<{
  room: DraftRoomState;
  analysis: DraftAnalysisReport;
}> {
  return fetchJson(`/api/rooms/${encodeURIComponent(code)}`);
}

export async function listRecentDrafts(
  limit = 12,
): Promise<DraftRoomState[]> {
  const data = await fetchJson<{ drafts: DraftRoomState[] }>(
    `/api/drafts?limit=${limit}`,
  );
  return data.drafts;
}

export async function registerUser(input: RegisterInput): Promise<{
  user: AuthUser;
  token: string;
}> {
  const data = await fetchJson<{ user: AuthUser; token: string }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  setAuthToken(data.token);
  return data;
}

export async function loginUser(input: LoginInput): Promise<{
  user: AuthUser;
  token: string;
}> {
  const data = await fetchJson<{ user: AuthUser; token: string }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  setAuthToken(data.token);
  return data;
}

export async function logoutUser(): Promise<void> {
  try {
    await fetchJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } finally {
    clearAuthToken();
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const data = await fetchJson<{ user: AuthUser }>('/api/auth/me');
    return data.user;
  } catch {
    return null;
  }
}

export async function getDashboard(): Promise<{
  user: AuthUser;
  stats: UserDashboardStats;
  drafts: DraftRoomState[];
}> {
  return fetchJson('/api/dashboard');
}

export async function deleteSavedDraft(code: string): Promise<void> {
  await fetchJson(`/api/dashboard/drafts/${encodeURIComponent(code)}`, {
    method: 'DELETE',
  });
}

export async function generateAiCoachPlaybook(
  code: string,
): Promise<AiCoachPlaybook> {
  const data = await fetchJson<{ playbook: AiCoachPlaybook }>(
    `/api/rooms/${encodeURIComponent(code)}/coach`,
    { method: 'POST' },
  );
  return data.playbook;
}
