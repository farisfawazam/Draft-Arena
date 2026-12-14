'use client';

import {
  getHeroById,
  type AiCoachPlaybook,
} from '@draft-arena/shared';
import { Award, Bot, Clock, RefreshCw, Shield, Swords } from 'lucide-react';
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
    <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A]">
      <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#E5A93C]" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F3F4F6]">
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
          <p className="max-w-[70ch] text-xs text-[#A1A7B3]">
            Generate gameplan rotasi menit 0–5, kontrol Turtle/Lord, eksekusi teamfight, dan MVP watch dari komposisi final.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-[4px] bg-[#E5A93C] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#0D0E10] transition-transform duration-150 hover:bg-[#EEB64E] active:scale-[0.98] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading
            ? 'Analyzing Matchup...'
            : playbook
              ? 'Regenerate Playbook'
              : 'Generate AI Coach Playbook'}
        </button>
      </div>

      {error && (
        <div className="border-t border-[#E5484D]/30 bg-[#E5484D]/10 px-5 py-2.5 text-xs text-[#FF8A8E]">
          {error}
        </div>
      )}

      {playbook && (
        <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
          <p className="bg-[#0D0E10]/50 px-5 py-3 text-sm font-medium text-[#F3F4F6]">
            {playbook.overview}
          </p>

          <div className="grid grid-cols-1 divide-y divide-white/[0.08] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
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
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-[#E5A93C]">
                    <Icon className="h-4 w-4" />
                    {card.title}
                  </div>
                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <div>
                      <span className="font-semibold text-[#7BB2FF]">
                        {blueTeamName}:{' '}
                      </span>
                      <span className="text-[#A1A7B3]">{card.blue}</span>
                    </div>
                    <div className="border-t border-white/[0.06] pt-2">
                      <span className="font-semibold text-[#FF8A8E]">
                        {redTeamName}:{' '}
                      </span>
                      <span className="text-[#A1A7B3]">{card.red}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* MVP Watch */}
          <div className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-[#A1A7B3]">
              <Award className="h-4 w-4 shrink-0 text-[#E5A93C]" />
              <div>
                <span className="font-mono font-semibold uppercase text-[#E5A93C]">
                  MVP Watch:{' '}
                </span>
                <span className="text-[#F3F4F6]">{playbook.mvpCandidates.reason}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {blueMvp && (
                <div className="flex items-center gap-1.5 rounded-[4px] border border-[#2E7CF6]/40 bg-[#0D0E10] px-2.5 py-1">
                  <HeroBadge hero={blueMvp} size="xs" priority />
                  <span className="font-display text-xs font-bold text-[#7BB2FF]">
                    {blueMvp.name}
                  </span>
                </div>
              )}
              {redMvp && (
                <div className="flex items-center gap-1.5 rounded-[4px] border border-[#E5484D]/40 bg-[#0D0E10] px-2.5 py-1">
                  <HeroBadge hero={redMvp} size="xs" priority />
                  <span className="font-display text-xs font-bold text-[#FF8A8E]">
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
