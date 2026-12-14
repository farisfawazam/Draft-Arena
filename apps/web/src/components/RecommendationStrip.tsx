import { getHeroById, type HeroRecommendation, type Side } from '@draft-arena/shared';
import { HeroBadge } from './HeroBadge';

interface RecommendationStripProps {
  recommendations: HeroRecommendation[];
  activeSide: Side;
  actionType: 'ban' | 'pick';
  canAct: boolean;
  selectedHeroId: string | null;
  onSelectHero: (heroId: string) => void;
}

export function RecommendationStrip({
  recommendations,
  activeSide,
  actionType,
  canAct,
  selectedHeroId,
  onSelectHero,
}: RecommendationStripProps) {
  if (recommendations.length === 0) return null;

  return (
    <div className="rounded-[4px] border border-white/[0.08] bg-[#1B1E24] p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-[#E5A93C]">
          {actionType === 'ban'
            ? `Priority Ban Targets (${activeSide.toUpperCase()})`
            : `Smart Counter & Synergy Picks (${activeSide.toUpperCase()})`}
        </span>
        <span className="text-[11px] text-[#A1A7B3]">
          Click to preview
        </span>
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {recommendations.slice(0, 4).map((rec) => {
          const hero = getHeroById(rec.heroId);
          if (!hero) return null;
          const isSelected = selectedHeroId === hero.id;

          return (
            <button
              key={rec.heroId}
              type="button"
              disabled={!canAct}
              onClick={() => onSelectHero(hero.id)}
              className={`flex items-center gap-2.5 rounded-[4px] border p-2 text-left transition-colors duration-150 ${
                isSelected
                  ? 'border-[#E5A93C] bg-[#E5A93C]/12'
                  : 'border-white/[0.08] bg-[#14161A] hover:border-white/[0.18]'
              } ${!canAct ? 'cursor-default opacity-80' : 'cursor-pointer active:scale-[0.98]'}`}
            >
              <HeroBadge hero={hero} size="sm" selected={isSelected} priority />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-display text-sm font-bold text-[#F3F4F6]">
                    {hero.name}
                  </span>
                  <div className="flex items-center gap-1 tabular-nums">
                    <span className="rounded-[2px] bg-[#1B1E24] px-1 py-0.5 font-mono text-[9px] font-bold text-[#A1A7B3]">
                      {hero.meta.tier}
                    </span>
                    <span className="rounded-[2px] bg-[#E5A93C]/18 px-1 py-0.5 font-mono text-[10px] font-semibold text-[#E5A93C]">
                      {Math.round(rec.score)}
                    </span>
                  </div>
                </div>
                <p className="truncate text-[11px] text-[#A1A7B3]">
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
