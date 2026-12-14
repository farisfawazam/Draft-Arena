import {
  analyzeTeam,
  canLockHero,
  chooseBotHero,
  getCurrentStep,
  getHeroById,
  recommendHeroes,
  type DraftRoomState,
  type FetchLike,
  type Side,
} from '@draft-arena/shared';

export interface SmartBotDecision {
  heroId: string;
  source: 'gemini' | 'heuristic';
  reason?: string;
}

export interface SmartBotOptions {
  apiKey?: string;
  model?: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

const DEFAULT_BOT_MODEL = 'gemini-3.1-flash-lite';
const BOT_FALLBACK_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];

function formatHeroNames(ids: (string | null)[]): string {
  const names = ids
    .map((id) => getHeroById(id)?.name)
    .filter((n): n is string => Boolean(n));
  return names.length > 0 ? names.join(', ') : 'None';
}

export async function chooseSmartBotHero(
  state: DraftRoomState,
  options?: SmartBotOptions,
): Promise<SmartBotDecision | null> {
  const step = getCurrentStep(state);
  if (!step) return null;

  const fallbackHeroId = chooseBotHero(state);
  if (!fallbackHeroId) return null;

  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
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
    `Allied Picks: [${formatHeroNames(allyPicks)}] | Unfilled Ally Lanes: [${allyAnalysis.missingLanes.join(', ') || 'Complete'}]`,
    `Enemy Picks: [${formatHeroNames(enemyPicks)}] | Unfilled Enemy Lanes: [${enemyAnalysis.missingLanes.join(', ') || 'Complete'}]`,
    `Bans: Blue=[${formatHeroNames(allyBans)}], Red=[${formatHeroNames(enemyBans)}]`,
    step.type === 'ban'
      ? 'Ban Strategy: Deny S+ priority meta threats, target unfilled enemy lanes in Ban Phase 2, or ban hard counters to your current picks.'
      : 'Pick Strategy: Secure flex/meta power early, fill missing ally lanes cleanly, balance physical/magic damage + frontline CC, and counter enemy picks.',
    'Candidate legal hero IDs (you MUST choose one exact id from this list):',
    candidateLines,
    'Return ONLY valid JSON: {"heroId":"<exact_id_from_list>","reason":"<short 6-10 word reason>"}',
  ].join('\n');

  const primaryModel =
    options?.model ??
    process.env.GEMINI_BOT_MODEL ??
    process.env.GEMINI_MODEL ??
    DEFAULT_BOT_MODEL;
  const modelsToTry = Array.from(
    new Set([primaryModel, ...BOT_FALLBACK_MODELS]),
  );
  const fetchFn: FetchLike =
    options?.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? 7000,
  );

  try {
    for (const model of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetchFn(url, {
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
      if (!rawText) {
        return { heroId: fallbackHeroId, source: 'heuristic' };
      }

      const parsed = JSON.parse(rawText) as {
        heroId?: string;
        reason?: string;
      };
      const chosenId =
        typeof parsed.heroId === 'string' ? parsed.heroId.trim() : '';

      if (
        chosenId &&
        candidateIds.has(chosenId) &&
        canLockHero(state, botSide, chosenId).ok
      ) {
        return {
          heroId: chosenId,
          source: 'gemini',
          reason: typeof parsed.reason === 'string' ? parsed.reason : undefined,
        };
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
