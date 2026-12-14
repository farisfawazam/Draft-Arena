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

const PLAYBACK_SPEEDS = [0.75, 1, 1.5] as const;

export function DraftReplayPlayer({ room }: DraftReplayPlayerProps) {
  const totalSteps = room.actions.length;
  const [stepCount, setStepCount] = useState<number>(totalSteps);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.5>(1);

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

    const delayMs = Math.round(1050 / speed);
    const id = setTimeout(() => {
      const nextStep = stepCount + 1;
      const action = room.actions[nextStep - 1];
      if (action?.type === 'ban') playBanSound();
      else if (action?.type === 'pick') playLockSound();
      setStepCount(nextStep);
    }, delayMs);

    return () => clearTimeout(id);
  }, [isPlaying, stepCount, totalSteps, room.actions, speed]);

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
    <section className="broadcast-panel overflow-hidden rounded-[6px]">
      {/* Header & Transport Controls */}
      <div className="flex flex-col justify-between gap-3 border-b border-white/[0.09] px-5 py-3.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-[#7BB2FF]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F4F6FA] tabular-nums">
            Draft Replay ({stepCount}/{totalSteps})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Speed Selector */}
          <div className="mr-1 flex items-center rounded-[4px] border border-white/[0.09] bg-[#0B0D11] p-0.5 font-mono text-[11px]">
            {PLAYBACK_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={speed === s}
                onClick={() => setSpeed(s)}
                className={`rounded-[3px] px-2 py-1 transition-colors duration-150 ${
                  speed === s
                    ? 'bg-[#1A1E27] font-bold text-[#F2C05E]'
                    : 'text-[#8B92A0] hover:text-[#F4F6FA]'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStepCount(0);
            }}
            aria-label="Reset replay to start"
            title="Reset to start"
            className="rounded-[4px] border border-white/[0.09] bg-[#0B0D11] p-2 text-[#B4BAC6] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F4F6FA] active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={stepCount <= 0}
            onClick={() => {
              setIsPlaying(false);
              setStepCount((c) => Math.max(0, c - 1));
            }}
            aria-label="Previous step"
            title="Previous step"
            className="rounded-[4px] border border-white/[0.09] bg-[#0B0D11] p-2 text-[#B4BAC6] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F4F6FA] active:scale-[0.98] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] bg-[#2E7CF6] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white transition-colors duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />{' '}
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
            aria-label="Next step"
            title="Next step"
            className="rounded-[4px] border border-white/[0.09] bg-[#0B0D11] p-2 text-[#B4BAC6] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F4F6FA] active:scale-[0.98] disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrub Slider & Current Step Spotlight */}
      <div className="space-y-3 border-b border-white/[0.09] p-4">
        <label htmlFor="draft-replay-scrubber" className="sr-only">
          Draft step scrubber
        </label>
        <input
          id="draft-replay-scrubber"
          type="range"
          min={0}
          max={totalSteps}
          value={stepCount}
          onChange={(e) => {
            setIsPlaying(false);
            setStepCount(Number(e.target.value));
          }}
          className="broadcast-slider"
        />

        <div className="flex items-center justify-between rounded-[4px] border border-white/[0.09] bg-[#0B0D11] px-4 py-2.5">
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
                <div className="flex h-9 w-9 items-center justify-center rounded-[3px] border border-white/[0.09] bg-[#12141A]">
                  <Ban className="h-4 w-4 text-[#8B92A0]" aria-hidden="true" />
                </div>
              )}
              <div>
                <p className="font-mono text-[11px] uppercase text-[#B4BAC6] tabular-nums">
                  Step #{latestAction.stepIndex + 1} · {latestStep.phaseLabel}
                </p>
                <p className="text-sm font-bold text-[#F4F6FA]">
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
                  <span className="text-[#F2C05E]">
                    {latestHero ? latestHero.name : 'Skipped Ban'}
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#B4BAC6]">
              Step 0 / {totalSteps} — Press Play to replay the draft step by step.
            </p>
          )}
        </div>
      </div>

      {/* Flush 2-Column Compact Board */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.09] md:grid-cols-2 md:divide-x md:divide-y-0">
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
                  const isHighlightedBan =
                    latestStep?.side === col.side &&
                    latestStep.type === 'ban' &&
                    latestStep.slotIndex === i;

                  return h ? (
                    <div
                      key={i}
                      className={
                        isHighlightedBan
                          ? 'rounded-[3px] ring-1 ring-[#E5A93C]'
                          : undefined
                      }
                    >
                      <HeroBadge hero={h} size="xs" banned priority />
                    </div>
                  ) : (
                    <div
                      key={i}
                      className={`h-7 w-7 rounded-[2px] border bg-[#0B0D11] ${
                        isHighlightedBan
                          ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]'
                          : 'border-white/[0.08]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
              {col.picks.map((id, i) => {
                const h = getHeroById(id);
                const isHighlightedPick =
                  latestStep?.side === col.side &&
                  latestStep.type === 'pick' &&
                  latestStep.slotIndex === i;

                return (
                  <div
                    key={i}
                    className={`flex flex-col items-center gap-1 rounded-[4px] border bg-[#0B0D11] p-1 transition-colors duration-150 sm:p-1.5 ${
                      isHighlightedPick
                        ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]/70'
                        : 'border-white/[0.08]'
                    }`}
                  >
                    {h ? (
                      <>
                        <HeroBadge hero={h} size="sm" priority />
                        <span className="w-full truncate text-center font-mono text-[9px] text-[#F4F6FA] sm:text-[10px]">
                          {h.name}
                        </span>
                      </>
                    ) : (
                      <div className="flex h-12 items-center justify-center font-mono text-[9px] text-[#8B92A0] sm:text-[10px]">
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
      <div className="flex flex-wrap gap-1.5 border-t border-white/[0.09] bg-[#0B0D11]/60 px-4 py-3">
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
                  ? 'border-[#E5A93C] bg-[#E5A93C]/20 font-bold text-[#F2C05E]'
                  : isPast
                    ? 'border-white/[0.12] bg-[#1A1E27] text-[#F4F6FA]'
                    : 'border-white/[0.07] bg-[#0B0D11] text-[#8B92A0]'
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
