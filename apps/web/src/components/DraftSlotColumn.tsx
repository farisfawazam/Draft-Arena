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
    <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A]">
      <div className={`h-[2px] w-full ${topBarClass}`} />

      {/* Team Header */}
      <div
        className={`flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2.5 ${
          isBlue ? '' : 'flex-row-reverse text-right'
        }`}
      >
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold uppercase tracking-wider ${accentText}`}>
            {isBlue ? 'First Pick · Blue' : 'Second Pick · Red'}
          </p>
          <div
            className={`flex items-center gap-2 ${
              isBlue ? '' : 'flex-row-reverse'
            }`}
          >
            <h2 className="truncate font-display text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
              {teamName}
            </h2>
            {isBot && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-[#E5A93C]/40 bg-[#E5A93C]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#E5A93C]">
                <Bot className="h-3 w-3" /> AI BOT
              </span>
            )}
          </div>
        </div>

        {isRoomWaiting && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-[3px] border px-2 py-0.5 font-mono text-[11px] font-medium ${
              ready
                ? 'border-[#34C77B]/40 bg-[#34C77B]/10 text-[#34C77B]'
                : 'border-white/[0.1] bg-[#1B1E24] text-[#A1A7B3]'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            {ready ? 'READY' : 'WAITING'}
          </span>
        )}
      </div>

      {/* 5 Mirrored In-Game MLBB Pick Rows */}
      <div className="divide-y divide-white/[0.06]">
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
                  ? 'bg-[#E5A93C]/[0.11] ring-1 ring-inset ring-[#E5A93C]/70'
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
                    ? 'border-[#E5A93C] bg-[#E5A93C]/20 text-[#E5A93C]'
                    : 'border-white/[0.1] bg-[#0D0E10] text-[#A1A7B3]'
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
                      <p className="truncate font-display text-lg font-bold leading-tight text-[#F3F4F6]">
                        {hero.name}
                      </p>
                      <span className="shrink-0 rounded-[2px] border border-white/[0.08] bg-[#1B1E24] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F3F4F6]">
                        {hero.lanes[0]}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#A1A7B3]">
                      {hero.primaryRole}{' '}
                      <span className="capitalize text-[#6E7480]">
                        {hero.damageType}
                      </span>
                    </p>
                  </div>
                </>
              ) : ghostHero ? (
                <>
                  <div className="opacity-85">
                    <HeroBadge hero={ghostHero} size="md" priority />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-bold text-[#E5A93C]">
                      {ghostHero.name}
                    </p>
                    <p className="truncate text-[11px] text-[#E5A93C]/85">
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
                  <span className="font-display text-sm font-semibold uppercase tracking-wide text-[#6E7480]">
                    {isActivePickSlot ? 'Picking Hero...' : 'Open Slot'}
                  </span>
                  {isActivePickSlot && (
                    <span className="rounded-[2px] border border-[#E5A93C]/40 bg-[#E5A93C]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#E5A93C]">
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
