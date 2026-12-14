import {
  fetchLiveHeroCatalog,
  getMetaSnapshot,
  HEROES,
  updateHeroCatalog,
  type FetchLike,
} from '@draft-arena/shared';
import type { DraftRepository } from '../repositories/draftRepository';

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

export class MetaSyncService {
  private readonly repository: DraftRepository;
  private readonly autoSyncEnabled: boolean;
  private readonly intervalMs: number;
  private readonly fetchImpl?: FetchLike;

  private startupTimer: NodeJS.Timeout | null = null;
  private recurringTimer: NodeJS.Timeout | null = null;
  private nextSyncAt: string | null = null;
  private isSyncing = false;
  private lastError: string | null = null;

  constructor(options: {
    repository: DraftRepository;
    autoSyncEnabled: boolean;
    intervalMs: number;
    fetchImpl?: FetchLike;
  }) {
    this.repository = options.repository;
    this.autoSyncEnabled = options.autoSyncEnabled;
    this.intervalMs = options.intervalMs;
    this.fetchImpl = options.fetchImpl;
  }

  getStatus(): MetaSyncStatus {
    const snapshot = getMetaSnapshot();
    return {
      ...snapshot,
      heroCount: HEROES.length,
      autoSyncEnabled: this.autoSyncEnabled,
      intervalMs: this.intervalMs,
      nextSyncAt: this.nextSyncAt,
      isSyncing: this.isSyncing,
      lastError: this.lastError,
    };
  }

  async syncNow(): Promise<{ synced: boolean; status: MetaSyncStatus }> {
    if (this.isSyncing) {
      return { synced: false, status: this.getStatus() };
    }

    this.isSyncing = true;
    try {
      const result = await fetchLiveHeroCatalog({
        existingHeroes: HEROES,
        fetchImpl: this.fetchImpl,
      });

      updateHeroCatalog(result.heroes, result.metaSnapshot);

      if (this.repository.upsertHeroes) {
        await this.repository.upsertHeroes(result.heroes);
      }

      this.lastError = null;
      return { synced: true, status: this.getStatus() };
    } catch (err) {
      this.lastError =
        err instanceof Error ? err.message : 'Unknown meta sync error';
      return { synced: false, status: this.getStatus() };
    } finally {
      this.isSyncing = false;
    }
  }

  start(): void {
    if (!this.autoSyncEnabled) return;
    this.stop();

    const scheduleNext = () => {
      this.nextSyncAt = new Date(Date.now() + this.intervalMs).toISOString();
    };

    // Initial non-blocking background sync 5s after boot
    this.startupTimer = setTimeout(() => {
      void this.syncNow().then(() => {
        scheduleNext();
      });
    }, 5000);

    scheduleNext();
    this.recurringTimer = setInterval(() => {
      void this.syncNow().then(() => {
        scheduleNext();
      });
    }, this.intervalMs);
  }

  stop(): void {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
    if (this.recurringTimer) {
      clearInterval(this.recurringTimer);
      this.recurringTimer = null;
    }
    this.nextSyncAt = null;
  }
}
