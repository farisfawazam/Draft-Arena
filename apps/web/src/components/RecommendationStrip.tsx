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
    <div className="rounded-lg border border-goldAccent/30 bg-goldAccent/5 p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-goldAccent">
          <Sparkles className="h-3.5 w-3.5" />
          <span className="font-display uppercase tracking-wider">
            {actionType === 'ban'
              ? `Top Meta / Priority Targets (${activeSide.toUpperCase()})`
              : `Smart Counter & Synergy Picks (${activeSide.toUpperCase()})`}
          </span>
        </div>
        <span className="font-mono text-[10px] text-slate-400">
          Click to preview
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
              className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition ${
                isSelected
                  ? 'border-goldAccent bg-goldAccent/15'
                  : 'border-borderline bg-surface/90 hover:border-slate-600'
              } ${!canAct ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
            >
              <HeroBadge hero={hero} size="sm" selected={isSelected} priority />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-display text-sm font-bold text-white">
                    {hero.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="rounded bg-elevated px-1 py-0.5 font-mono text-[9px] font-bold text-slate-200">
                      {hero.meta.tier}
                    </span>
                    <span className="rounded bg-goldAccent/20 px-1 py-0.5 font-mono text-[10px] font-semibold text-goldAccent">
                      {Math.round(rec.score)}
                    </span>
                  </div>
                </div>
                <p className="truncate text-[10px] text-slate-400">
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
