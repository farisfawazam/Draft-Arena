import { afterEach, describe, expect, it } from 'vitest';
import {
  fetchLiveHeroCatalog,
  getHeroById,
  getMetaSnapshot,
  HEROES,
  RONE_POSITIONS_URL,
  RONE_RANK_URL,
  RONE_VERSION_URL,
  updateHeroCatalog,
  type FetchLike,
} from '../src';

describe('liveMetaSync', () => {
  const originalHeroes = structuredClone(HEROES);
  const originalSnapshot = getMetaSnapshot();

  afterEach(() => {
    updateHeroCatalog(structuredClone(originalHeroes), { ...originalSnapshot });
  });

  it('fetches new patch metadata and introduces brand-new heroes cleanly', async () => {
    const mockFetch: FetchLike = async (url) => {
      if (url === RONE_VERSION_URL) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: { records: [{ data: { game_version: '2.2.0' } }] },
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
                    main_heroid: 999,
                    main_hero_win_rate: 0.585,
                    main_hero_appearance_rate: 0.021,
                    main_hero_ban_rate: 0.72,
                    main_hero: {
                      data: {
                        name: 'Zephyra',
                        head: 'https://wsrv.nl/?url=https%3A%2F%2Fakmweb.youngjoygame.com%2Fzephyra.png',
                      },
                    },
                  },
                },
                {
                  data: {
                    main_heroid: 1,
                    main_hero_win_rate: 0.51,
                    main_hero_appearance_rate: 0.012,
                    main_hero_ban_rate: 0.03,
                    main_hero: {
                      data: {
                        name: 'Miya',
                        head: 'https://akmweb.youngjoygame.com/miya.png',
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
                    hero_id: 999,
                    hero: {
                      data: {
                        name: 'Zephyra',
                        smallmap: 'https://akmweb.youngjoygame.com/zephyra_small.png',
                        roadsort: [{ data: { road_sort_title: 'Mid Lane' } }],
                        sortid: [{ data: { sort_title: 'mage' } }],
                      },
                    },
                    relation: {
                      strong: { target_hero_id: [1] },
                      weak: { target_hero_id: [] },
                      assist: { target_hero_id: [] },
                    },
                  },
                },
                {
                  data: {
                    hero_id: 1,
                    hero: {
                      data: {
                        name: 'Miya',
                        smallmap: 'https://akmweb.youngjoygame.com/miya.png',
                        roadsort: [{ data: { road_sort_title: 'Gold Lane' } }],
                        sortid: [{ data: { sort_title: 'marksman' } }],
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

    const result = await fetchLiveHeroCatalog({
      existingHeroes: HEROES,
      fetchImpl: mockFetch,
    });

    expect(result.metaSnapshot.patchVersion).toBe('2.2.0');
    const zephyra = result.heroes.find((h) => h.id === 'zephyra');
    expect(zephyra).toBeDefined();
    expect(zephyra!.meta.tier).toBe('S+');
    expect(zephyra!.meta.banRate).toBe(72);
    expect(zephyra!.lanes).toContain('Mid');
    expect(zephyra!.imageUrl).toBe('https://akmweb.youngjoygame.com/zephyra.png');
    expect(zephyra!.counters).toContain('miya');

    updateHeroCatalog(result.heroes, result.metaSnapshot);
    expect(getMetaSnapshot().patchVersion).toBe('2.2.0');
    expect(getHeroById('zephyra')?.name).toBe('Zephyra');
  });
});
