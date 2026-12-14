'use client';

import {
  getDraftSequence,
  getHeroById,
  type DraftRoomState,
} from '@draft-arena/shared';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { HeroBadge } from './HeroBadge';
import { playBanSound, playLockSound } from '@/lib/soundEffects';

interface DraftReplayPlayerProps {
  room: DraftRoomState;
}

export function DraftReplayPlayer({ room }: DraftReplayPlayerProps) {
  const totalSteps = room.actions.length;
  const [stepCount, setStepCount] = useState<number>(totalSteps);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setStepCount(room.actions.length);
    setIsPlaying(false);
  }, [room.code, room.actions.length]);

  useEffect(() => {
    if (!isPlaying) return;
    if (stepCount >= totalSteps) {
      setIsPlaying(false);
      return;
    }

    const id = setTimeout(() => {
      const nextStep = stepCount + 1;
      const action = room.actions[nextStep - 1];
      if (action?.type === 'ban') playBanSound();
      else if (action?.type === 'pick') playLockSound();
      setStepCount(nextStep);
    }, 1050);

    return () => clearTimeout(id);
  }, [isPlaying, stepCount, totalSteps, room.actions]);

  const sequence = useMemo(() => getDraftSequence(room.mode), [room.mode]);
  const banCount = room.mode === 'ranked_6ban' ? 3 : 5;

  const board = useMemo(() => {
    const blueBans = Array<string | null>(banCount).fill(null);
    const redBans = Array<string | null>(banCount).fill(null);
    const bluePicks = Array<string | null>(5).fill(null);
    const redPicks = Array<string | null>(5).fill(null);

    for (const action of room.actions.slice(0, stepCount)) {
      const step = sequence[action.stepIndex];
      if (!step) continue;
      if (step.type === 'ban') {
        if (step.side === 'blue') blueBans[step.slotIndex] = action.heroId;
        else redBans[step.slotIndex] = action.heroId;
      } else {
        if (step.side === 'blue') bluePicks[step.slotIndex] = action.heroId;
        else redPicks[step.slotIndex] = action.heroId;
      }
    }

    return { blueBans, redBans, bluePicks, redPicks };
  }, [room.actions, stepCount, sequence, banCount]);

  if (totalSteps === 0) return null;

  const latestAction = stepCount > 0 ? room.actions[stepCount - 1] : null;
  const latestStep = latestAction ? sequence[latestAction.stepIndex] : null;
  const latestHero = latestAction ? getHeroById(latestAction.heroId) : null;

  function handleTogglePlay() {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (stepCount >= totalSteps) {
      setStepCount(0);
    }
    setIsPlaying(true);
  }

  return (
    <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A]">
      {/* Header & Transport Controls */}
      <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-[#7BB2FF]" />
          <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F3F4F6] tabular-nums">
            Draft Replay ({stepCount}/{totalSteps})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStepCount(0);
            }}
            title="Reset to start"
            className="rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-2 text-[#A1A7B3] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F3F4F6] active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={stepCount <= 0}
            onClick={() => {
              setIsPlaying(false);
              setStepCount((c) => Math.max(0, c - 1));
            }}
            title="Previous step"
            className="rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-2 text-[#A1A7B3] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F3F4F6] active:scale-[0.98] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#2E7CF6] px-3.5 py-1.5 font-display text-sm font-bold uppercase tracking-wider text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />{' '}
                {stepCount >= totalSteps ? 'Replay' : 'Play'}
              </>
            )}
          </button>
          <button
            type="button"
            disabled={stepCount >= totalSteps}
            onClick={() => {
              setIsPlaying(false);
              setStepCount((c) => Math.min(totalSteps, c + 1));
            }}
            title="Next step"
            className="rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-2 text-[#A1A7B3] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F3F4F6] active:scale-[0.98] disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrub Slider & Current Step Spotlight */}
      <div className="space-y-3 border-b border-white/[0.08] p-4">
        <input
          type="range"
          min={0}
          max={totalSteps}
          value={stepCount}
          onChange={(e) => {
            setIsPlaying(false);
            setStepCount(Number(e.target.value));
          }}
          className="w-full cursor-pointer accent-[#E5A93C]"
        />

        <div className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0D0E10] px-4 py-2.5">
          {latestAction && latestStep ? (
            <div className="flex items-center gap-3">
              {latestHero ? (
                <HeroBadge
                  hero={latestHero}
                  size="sm"
                  banned={latestAction.type === 'ban'}
                  priority
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-[3px] border border-white/[0.08] bg-[#14161A]">
                  <Ban className="h-4 w-4 text-[#6E7480]" />
                </div>
              )}
              <div>
                <p className="font-mono text-[11px] uppercase text-[#A1A7B3] tabular-nums">
                  Step #{latestAction.stepIndex + 1} · {latestStep.phaseLabel}
                </p>
                <p className="font-display text-base font-bold text-[#F3F4F6]">
                  <span
                    className={
                      latestAction.side === 'blue'
                        ? 'text-[#7BB2FF]'
                        : 'text-[#FF8A8E]'
                    }
                  >
                    {latestAction.side === 'blue'
                      ? room.blueTeamName
                      : room.redTeamName}
                  </span>{' '}
                  {latestAction.type === 'ban' ? 'banned' : 'picked'}{' '}
                  <span className="text-[#E5A93C]">
                    {latestHero ? latestHero.name : 'Skipped Ban'}
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#A1A7B3]">
              Step 0 / {totalSteps} — Press Play to replay the draft step by step.
            </p>
          )}
        </div>
      </div>

      {/* Flush 2-Column Compact Board */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.08] md:grid-cols-2 md:divide-x md:divide-y-0">
        {(
          [
            {
              side: 'blue' as const,
              name: room.blueTeamName,
              bans: board.blueBans,
              picks: board.bluePicks,
            },
            {
              side: 'red' as const,
              name: room.redTeamName,
              bans: board.redBans,
              picks: board.redPicks,
            },
          ] as const
        ).map((col) => (
          <div key={col.side} className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <span
                className={`font-display text-sm font-bold uppercase tracking-wide ${
                  col.side === 'blue' ? 'text-[#7BB2FF]' : 'text-[#FF8A8E]'
                }`}
              >
                {col.name}
              </span>
              <div className="flex gap-1">
                {col.bans.map((id, i) => {
                  const h = getHeroById(id);
                  return h ? (
                    <HeroBadge key={i} hero={h} size="xs" banned priority />
                  ) : (
                    <div
                      key={i}
                      className="h-7 w-7 rounded-[2px] border border-white/[0.08] bg-[#0D0E10]"
                    />
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {col.picks.map((id, i) => {
                const h = getHeroById(id);
                return (
                  <div
                    key={i}
                    className="flex flex-col items-center gap-1 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-1.5"
                  >
                    {h ? (
                      <>
                        <HeroBadge hero={h} size="sm" priority />
                        <span className="w-full truncate text-center font-mono text-[10px] text-[#F3F4F6]">
                          {h.name}
                        </span>
                      </>
                    ) : (
                      <div className="flex h-12 items-center justify-center font-mono text-[10px] text-[#6E7480]">
                        {col.side === 'blue' ? `B${i + 1}` : `R${i + 1}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Clickable Step Timeline Pills */}
      <div className="flex flex-wrap gap-1.5 border-t border-white/[0.08] bg-[#0D0E10]/50 px-4 py-3">
        {room.actions.map((act, idx) => {
          const hero = getHeroById(act.heroId);
          const isCurrent = idx === stepCount - 1;
          const isPast = idx < stepCount;
          return (
            <button
              key={act.stepIndex}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepCount(idx + 1);
              }}
              className={`rounded-[3px] border px-2 py-0.5 font-mono text-[10px] tabular-nums transition-colors duration-150 ${
                isCurrent
                  ? 'border-[#E5A93C] bg-[#E5A93C]/20 font-bold text-[#E5A93C]'
                  : isPast
                    ? 'border-white/[0.12] bg-[#1B1E24] text-[#F3F4F6]'
                    : 'border-white/[0.06] bg-[#0D0E10] text-[#6E7480]'
              }`}
            >
              #{act.stepIndex + 1} {hero ? hero.name : 'Skip'}
            </button>
          );
        })}
      </div>
    </section>
  );
}
