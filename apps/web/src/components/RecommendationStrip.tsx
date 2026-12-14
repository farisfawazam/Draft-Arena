import { getHeroById, type HeroRecommendation, type Side } from '@draft-arena/shared';
import { Sparkles } from 'lucide-react';
import { HeroBadge } from './HeroBadge';

interface RecommendationStripProps {
  recommendations: HeroRecommendation[];
  activeSide: Side;
  actionType: 'ban' | 'pick';
  canAct: boolean;
  selectedHeroId: string | null;
  onSelectHero: (heroId: string) => void;
  onQuickLockHero?: (heroId: string) => void;
}

export function RecommendationStrip({
  recommendations,
  activeSide,
  actionType,
  canAct,
  selectedHeroId,
  onSelectHero,
  onQuickLockHero,
}: RecommendationStripProps) {
  if (recommendations.length === 0) return null;

  return (
    <div className="rounded-[4px] border border-white/[0.09] bg-[#0B0D11] p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#F2C05E]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {actionType === 'ban'
              ? `Priority Ban Targets (${activeSide.toUpperCase()})`
              : `Smart Counter & Synergy Picks (${activeSide.toUpperCase()})`}
          </span>
        </span>
        <span className="hidden text-[11px] text-[#8B92A0] sm:inline">
          {canAct ? 'Click to preview · 2× click to lock' : 'Live engine radar'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {recommendations.slice(0, 4).map((rec) => {
          const hero = getHeroById(rec.heroId);
          if (!hero) return null;
          const isSelected = selectedHeroId === hero.id;

          return (
            <button
              key={rec.heroId}
              type="button"
              disabled={!canAct}
              aria-pressed={isSelected}
              onClick={() => onSelectHero(hero.id)}
              onDoubleClick={() => {
                if (canAct && onQuickLockHero) {
                  onQuickLockHero(hero.id);
                }
              }}
              className={`flex min-w-0 items-center gap-2 rounded-[4px] border p-1.5 text-left transition-colors duration-150 sm:gap-2.5 sm:p-2 ${
                isSelected
                  ? 'border-[#E5A93C] bg-[#E5A93C]/12 ring-1 ring-[#E5A93C]/40'
                  : 'border-white/[0.08] bg-[#12141A] hover:border-white/[0.2] hover:bg-[#1A1E27]'
              } ${!canAct ? 'cursor-default opacity-80' : 'cursor-pointer active:scale-[0.98]'}`}
            >
              <HeroBadge hero={hero} size="sm" selected={isSelected} priority />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-bold text-[#F4F6FA] sm:text-sm">
                    {hero.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-1 tabular-nums">
                    <span className="hidden rounded-[2px] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#B4BAC6] sm:inline">
                      {hero.meta.tier}
                    </span>
                    <span className="rounded-[2px] bg-[#E5A93C]/18 px-1 py-0.5 font-mono text-[10px] font-semibold text-[#F2C05E] sm:px-1.5">
                      {Math.round(rec.score)}
                    </span>
                  </div>
                </div>
                <p className="truncate text-[10px] text-[#B4BAC6] sm:text-[11px]">
                  {rec.reasons[0] ??
                    (actionType === 'ban'
                      ? `${hero.meta.banRate}% BR`
                      : `${hero.meta.winRate}% WR`)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
