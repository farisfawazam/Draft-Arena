'use client';

import {
  getHeroById,
  type AiCoachPlaybook,
} from '@draft-arena/shared';
import { Award, Bot, Clock, RefreshCw, Shield, Swords } from 'lucide-react';
import { useState } from 'react';
import { HeroBadge } from './HeroBadge';
import { Skeleton } from './Skeleton';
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
    <section className="broadcast-panel overflow-hidden rounded-[6px]">
      <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Bot className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F4F6FA]">
              AI Coach Match Playbook
            </h2>
            {playbook && (
              <span className="rounded-[3px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#7BB2FF]">
                {playbook.source === 'gemini'
                  ? `Gemini (${playbook.model ?? 'AI'})`
                  : 'Tactical Rule Engine'}
              </span>
            )}
          </div>
          <p className="max-w-[70ch] text-xs text-[#B4BAC6]">
            Generate 0–5m rotation gameplans, Turtle/Lord objective setups, teamfight execution, and MVP watch from the final rosters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-[4px] bg-[#E5A93C] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#0A0B0E] transition-colors duration-150 hover:bg-[#F2C05E] active:scale-[0.98] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {loading
            ? 'Analyzing Matchup...'
            : playbook
              ? 'Regenerate Playbook'
              : 'Generate AI Coach Playbook'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="border-t border-[#E5484D]/35 bg-[#E5484D]/12 px-5 py-2.5 text-xs text-[#FF8A8E]"
        >
          {error}
        </div>
      )}

      {loading && !playbook && (
        <div
          aria-busy="true"
          aria-label="Generating AI Coach Playbook"
          className="space-y-4 border-t border-white/[0.09] p-5"
        >
          <Skeleton className="h-5 w-3/4" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      )}

      {playbook && (
        <div className="divide-y divide-white/[0.09] border-t border-white/[0.09]">
          <p className="bg-[#0B0D11]/60 px-5 py-3 text-sm font-medium text-[#F4F6FA]">
            {playbook.overview}
          </p>

          <div className="grid grid-cols-1 divide-y divide-white/[0.09] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {[
              {
                title: 'Early Game (0–5m)',
                icon: Clock,
                blue: playbook.earlyGamePlan.blue,
                red: playbook.earlyGamePlan.red,
              },
              {
                title: 'Mid & Late Scaling',
                icon: Shield,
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
                <div key={card.title} className="space-y-3 p-4">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-[#F2C05E]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {card.title}
                  </div>
                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <div>
                      <span className="font-semibold text-[#7BB2FF]">
                        {blueTeamName}:{' '}
                      </span>
                      <span className="text-[#B4BAC6]">{card.blue}</span>
                    </div>
                    <div className="border-t border-white/[0.07] pt-2">
                      <span className="font-semibold text-[#FF8A8E]">
                        {redTeamName}:{' '}
                      </span>
                      <span className="text-[#B4BAC6]">{card.red}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* MVP Watch */}
          <div className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-[#B4BAC6]">
              <Award className="h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
              <div>
                <span className="font-mono font-semibold uppercase text-[#F2C05E]">
                  MVP Watch:{' '}
                </span>
                <span className="text-[#F4F6FA]">{playbook.mvpCandidates.reason}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {blueMvp && (
                <div className="flex items-center gap-1.5 rounded-[4px] border border-[#2E7CF6]/40 bg-[#0B0D11] px-2.5 py-1">
                  <HeroBadge hero={blueMvp} size="xs" priority />
                  <span className="text-xs font-bold text-[#7BB2FF]">
                    {blueMvp.name}
                  </span>
                </div>
              )}
              {redMvp && (
                <div className="flex items-center gap-1.5 rounded-[4px] border border-[#E5484D]/40 bg-[#0B0D11] px-2.5 py-1">
                  <HeroBadge hero={redMvp} size="xs" priority />
                  <span className="text-xs font-bold text-[#FF8A8E]">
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
