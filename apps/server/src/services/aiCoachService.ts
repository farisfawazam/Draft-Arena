import {
  getHeroById,
  type AiCoachPlaybook,
  type DraftAnalysisReport,
  type DraftRoomState,
  type FetchLike,
  type Hero,
} from '@draft-arena/shared';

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

export function buildRuleBasedPlaybook(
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

export async function generateCoachPlaybook(
  room: DraftRoomState,
  analysis: DraftAnalysisReport,
  options?: {
    apiKey?: string;
    model?: string;
    fetchImpl?: FetchLike;
  },
): Promise<AiCoachPlaybook> {
  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildRuleBasedPlaybook(room, analysis);
  }

  const primaryModel =
    options?.model ?? process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite';
  const modelsToTry = Array.from(
    new Set([
      primaryModel,
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
    ]),
  );
  const fetchFn: FetchLike =
    options?.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);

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
      const res = await fetchFn(url, {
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
      if (!rawText) {
        return buildRuleBasedPlaybook(room, analysis);
      }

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
