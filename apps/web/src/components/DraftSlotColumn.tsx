import { getHeroById, type DraftStep, type Side } from '@draft-arena/shared';
import { Bot, CheckCircle2, ShieldAlert } from 'lucide-react';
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
  const accentText = isBlue ? 'text-blueGlow' : 'text-redGlow';
  const accentBorder = isBlue ? 'border-blueTeam/50' : 'border-redTeam/50';
  const bannerGradient = isBlue
    ? 'bg-gradient-to-r from-blueTeam/20 via-obsidian/80 to-obsidian/90'
    : 'bg-gradient-to-l from-redTeam/20 via-obsidian/80 to-obsidian/90';
  const activeRing = isBlue
    ? 'border-goldAccent ring-1 ring-goldAccent/70 bg-gradient-to-r from-blueTeam/30 to-goldAccent/10'
    : 'border-goldAccent ring-1 ring-goldAccent/70 bg-gradient-to-l from-redTeam/30 to-goldAccent/10';

  const hoveredHero = getHeroById(hoveredHeroId);

  return (
    <section
      className={`esports-panel flex flex-col gap-3 rounded-xl p-3.5 ${accentBorder}`}
    >
      {/* Team Header */}
      <div
        className={`flex items-center justify-between border-b border-borderline pb-2.5 ${
          isBlue ? '' : 'flex-row-reverse text-right'
        }`}
      >
        <div>
          <span
            className={`font-mono text-[10px] font-semibold uppercase tracking-widest ${accentText}`}
          >
            {isBlue ? 'FIRST PICK • BLUE' : 'SECOND PICK • RED'}
          </span>
          <div
            className={`flex items-center gap-2 ${
              isBlue ? '' : 'flex-row-reverse'
            }`}
          >
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              {teamName}
            </h2>
            {isBot && (
              <span className="inline-flex items-center gap-1 rounded border border-goldAccent/40 bg-goldAccent/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-goldAccent">
                <Bot className="h-3 w-3" /> AI BOT
              </span>
            )}
          </div>
        </div>

        {isRoomWaiting && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
              ready
                ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border border-slate-700 bg-slate-800/70 text-slate-400'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            {ready ? 'READY' : 'WAITING'}
          </span>
        )}
      </div>

      {/* 5 Mirrored In-Game MLBB Pick Banners */}
      <div className="flex flex-col gap-2.5">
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
              className={`relative flex min-h-[76px] items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5 transition ${
                isBlue ? '' : 'flex-row-reverse text-right'
              } ${
                isActivePickSlot
                  ? activeRing
                  : hero
                    ? `border-slate-700/80 ${bannerGradient}`
                    : 'border-borderline/70 bg-obsidian/50'
              }`}
            >
              {/* Slot Index Tag */}
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold ${
                  isActivePickSlot
                    ? 'border-goldAccent bg-goldAccent/20 text-goldAccent'
                    : 'border-borderline bg-obsidian/80 text-slate-400'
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
                      <p className="truncate font-display text-lg font-bold leading-tight text-white">
                        {hero.name}
                      </p>
                      <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                        {hero.lanes[0]}
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-400">
                      {hero.primaryRole} •{' '}
                      <span className="capitalize">{hero.damageType}</span>
                    </p>
                  </div>
                </>
              ) : ghostHero ? (
                <>
                  <div className="opacity-80">
                    <HeroBadge hero={ghostHero} size="md" priority />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-bold text-goldAccent">
                      {ghostHero.name}
                    </p>
                    <p className="truncate font-mono text-[11px] text-amber-200/80">
                      Hovering • {ghostHero.lanes[0]}
                    </p>
                  </div>
                </>
              ) : (
                <div
                  className={`flex flex-1 items-center justify-between py-1 ${
                    isBlue ? '' : 'flex-row-reverse'
                  }`}
                >
                  <span className="font-display text-sm font-semibold uppercase tracking-wide text-slate-500">
                    {isActivePickSlot ? 'Picking Hero...' : 'Open Slot'}
                  </span>
                  {isActivePickSlot && (
                    <span className="inline-flex items-center gap-1 rounded border border-goldAccent/40 bg-goldAccent/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-goldAccent animate-pulse">
                      <ShieldAlert className="h-3 w-3" /> Selecting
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
