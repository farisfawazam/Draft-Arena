'use client';

import {
  getHeroById,
  type AiCoachPlaybook,
} from '@draft-arena/shared';
import { Award, Bot, Clock, Sparkles, Swords } from 'lucide-react';
import { useState } from 'react';
import { HeroBadge } from './HeroBadge';
import { generateAiCoachPlaybook } from '@/lib/api';

interface AiCoachPanelProps {
  roomCode: string;
  blueTeamName: string;
  redTeamName: string;
}

export function AiCoachPanel({
  roomCode,
  blueTeamName,
  redTeamName,
}: AiCoachPanelProps) {
  const [playbook, setPlaybook] = useState<AiCoachPlaybook | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const result = await generateAiCoachPlaybook(roomCode);
      setPlaybook(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate coach playbook.',
      );
    } finally {
      setLoading(false);
    }
  }

  const blueMvp = getHeroById(playbook?.mvpCandidates.blueHeroId);
  const redMvp = getHeroById(playbook?.mvpCandidates.redHeroId);

  return (
    <section className="esports-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-goldAccent" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
              AI Coach Match Playbook
            </h2>
            {playbook && (
              <span className="rounded border border-blueGlow/40 bg-blueTeam/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-blueGlow">
                {playbook.source === 'gemini'
                  ? `Gemini (${playbook.model ?? 'AI'})`
                  : 'Tactical Rule Engine'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Generate gameplan rotasi menit 0–5, kontrol Turtle/Lord, eksekusi
            teamfight, dan MVP watch dari komposisi final.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-goldAccent px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-obsidian transition hover:brightness-110 disabled:opacity-60"
        >
          <Sparkles className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          {loading
            ? 'Analyzing Matchup...'
            : playbook
              ? 'Regenerate Playbook'
              : 'Generate AI Coach Playbook'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {playbook && (
        <div className="space-y-4 border-t border-borderline pt-4">
          <p className="rounded-lg border border-goldAccent/30 bg-goldAccent/5 px-3.5 py-2.5 text-sm font-medium text-slate-100">
            {playbook.overview}
          </p>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {[
              {
                title: 'Early Game (0–5m)',
                icon: Clock,
                blue: playbook.earlyGamePlan.blue,
                red: playbook.earlyGamePlan.red,
              },
              {
                title: 'Mid & Late Scaling',
                icon: Sparkles,
                blue: playbook.midLatePlan.blue,
                red: playbook.midLatePlan.red,
              },
              {
                title: 'Teamfight Execution',
                icon: Swords,
                blue: playbook.teamfightExecution.blue,
                red: playbook.teamfightExecution.red,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-borderline bg-obsidian/70 p-4 space-y-3"
                >
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-goldAccent">
                    <Icon className="h-4 w-4" />
                    {card.title}
                  </div>
                  <div className="space-y-2 text-xs leading-relaxed">
                    <div>
                      <span className="font-mono font-semibold text-blueGlow">
                        {blueTeamName}:{' '}
                      </span>
                      <span className="text-slate-300">{card.blue}</span>
                    </div>
                    <div className="border-t border-borderline/60 pt-2">
                      <span className="font-mono font-semibold text-redGlow">
                        {redTeamName}:{' '}
                      </span>
                      <span className="text-slate-300">{card.red}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* MVP Watch */}
          <div className="flex flex-col gap-3 rounded-xl border border-borderline bg-obsidian/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Award className="h-4 w-4 shrink-0 text-goldAccent" />
              <div>
                <span className="font-mono font-semibold uppercase text-goldAccent">
                  MVP Watch:{' '}
                </span>
                <span>{playbook.mvpCandidates.reason}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {blueMvp && (
                <div className="flex items-center gap-1.5 rounded-lg border border-blueTeam/40 bg-blueTeam/10 px-2.5 py-1">
                  <HeroBadge hero={blueMvp} size="xs" priority />
                  <span className="font-display text-xs font-bold text-blueGlow">
                    {blueMvp.name}
                  </span>
                </div>
              )}
              {redMvp && (
                <div className="flex items-center gap-1.5 rounded-lg border border-redTeam/40 bg-redTeam/10 px-2.5 py-1">
                  <HeroBadge hero={redMvp} size="xs" priority />
                  <span className="font-display text-xs font-bold text-redGlow">
                    {redMvp.name}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
