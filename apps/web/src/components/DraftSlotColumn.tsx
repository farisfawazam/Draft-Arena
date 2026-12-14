import { getHeroById, type DraftStep, type Side } from '@draft-arena/shared';
import { Bot, CheckCircle2 } from 'lucide-react';
import { HeroBadge } from './HeroBadge';

interface DraftSlotColumnProps {
  side: Side;
  teamName: string;
  ready: boolean;
  picks: (string | null)[];
  currentStep: DraftStep | null;
  hoveredHeroId: string | null;
  isRoomWaiting: boolean;
  isBot?: boolean;
}

export function DraftSlotColumn({
  side,
  teamName,
  ready,
  picks,
  currentStep,
  hoveredHeroId,
  isRoomWaiting,
  isBot = false,
}: DraftSlotColumnProps) {
  const isBlue = side === 'blue';
  const accentText = isBlue ? 'text-[#7BB2FF]' : 'text-[#FF8A8E]';
  const topBarClass = isBlue ? 'bg-[#2E7CF6]' : 'bg-[#E5484D]';
  const hoveredHero = getHeroById(hoveredHeroId);

  return (
    <section className="broadcast-panel overflow-hidden rounded-[6px]">
      <div className={`h-[2px] w-full ${topBarClass}`} />

      {/* Team Header */}
      <div
        className={`flex items-center justify-between border-b border-white/[0.09] px-3.5 py-2.5 ${
          isBlue ? '' : 'flex-row-reverse text-right'
        }`}
      >
        <div className="min-w-0">
          <p
            className={`text-[11px] font-semibold uppercase tracking-wider ${accentText}`}
          >
            {isBlue ? 'First Pick · Blue' : 'Second Pick · Red'}
          </p>
          <div
            className={`flex items-center gap-2 ${
              isBlue ? '' : 'flex-row-reverse'
            }`}
          >
            <h2 className="truncate font-display text-xl font-bold uppercase tracking-wide text-[#F4F6FA]">
              {teamName}
            </h2>
            {isBot && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-[#E5A93C]/40 bg-[#E5A93C]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F2C05E]">
                <Bot className="h-3 w-3" aria-hidden="true" /> AI BOT
              </span>
            )}
          </div>
        </div>

        {isRoomWaiting && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-[3px] border px-2 py-0.5 font-mono text-[11px] font-medium ${
              ready
                ? 'border-[#2ECC71]/40 bg-[#2ECC71]/12 text-[#2ECC71]'
                : 'border-white/[0.1] bg-[#1A1E27] text-[#B4BAC6]'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            {ready ? 'READY' : 'WAITING'}
          </span>
        )}
      </div>

      {/* 5 Mirrored In-Game MLBB Pick Rows */}
      <div className="divide-y divide-white/[0.07]">
        {picks.map((heroId, idx) => {
          const hero = getHeroById(heroId);
          const isActivePickSlot =
            currentStep?.side === side &&
            currentStep.type === 'pick' &&
            currentStep.slotIndex === idx;
          const ghostHero =
            isActivePickSlot && !hero ? hoveredHero : undefined;

          return (
            <div
              key={`pick-${side}-${idx}`}
              className={`relative flex min-h-[76px] items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 ${
                isBlue ? '' : 'flex-row-reverse text-right'
              } ${
                isActivePickSlot
                  ? 'bg-[#E5A93C]/[0.1] ring-1 ring-inset ring-[#E5A93C]/70'
                  : hero
                    ? isBlue
                      ? 'bg-[#2E7CF6]/[0.06]'
                      : 'bg-[#E5484D]/[0.06]'
                    : 'bg-transparent'
              }`}
            >
              {/* Slot Index Tag */}
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border font-mono text-xs font-bold tabular-nums ${
                  isActivePickSlot
                    ? 'border-[#E5A93C] bg-[#E5A93C]/20 text-[#F2C05E]'
                    : 'border-white/[0.1] bg-[#0B0D11] text-[#B4BAC6]'
                }`}
              >
                {isBlue ? `B${idx + 1}` : `R${idx + 1}`}
              </div>

              {hero ? (
                <>
                  <HeroBadge hero={hero} size="md" showTier priority />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`flex items-center justify-between gap-1.5 ${
                        isBlue ? '' : 'flex-row-reverse'
                      }`}
                    >
                      <p className="truncate text-sm font-bold leading-tight text-[#F4F6FA]">
                        {hero.name}
                      </p>
                      <span className="shrink-0 rounded-[2px] border border-white/[0.09] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F4F6FA]">
                        {hero.lanes[0]}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#B4BAC6]">
                      {hero.primaryRole}{' '}
                      <span className="capitalize text-[#8B92A0]">
                        · {hero.damageType}
                      </span>
                    </p>
                  </div>
                </>
              ) : ghostHero ? (
                <>
                  <div className="opacity-90">
                    <HeroBadge hero={ghostHero} size="md" priority />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#F2C05E]">
                      {ghostHero.name}
                    </p>
                    <p className="truncate text-[11px] text-[#E5A93C]/90">
                      Hovering {ghostHero.lanes[0]}
                    </p>
                  </div>
                </>
              ) : (
                <div
                  className={`flex flex-1 items-center justify-between py-1 ${
                    isBlue ? '' : 'flex-row-reverse'
                  }`}
                >
                  <span className="text-xs font-semibold uppercase tracking-wide text-[#8B92A0]">
                    {isActivePickSlot ? 'Picking Hero...' : 'Open Slot'}
                  </span>
                  {isActivePickSlot && (
                    <span className="rounded-[2px] border border-[#E5A93C]/45 bg-[#E5A93C]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#F2C05E]">
                      Selecting
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
