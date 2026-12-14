import {
  ALL_LANES,
  getHeroById,
  type DraftAnalysisReport,
  type DraftGrade,
  type ItemCounterAdvice,
  type TeamAnalysis,
} from '@draft-arena/shared';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Shield,
  Swords,
  Target,
  TrendingUp,
} from 'lucide-react';

interface DraftAnalysisPanelProps {
  analysis: DraftAnalysisReport;
  blueTeamName: string;
  redTeamName: string;
}

function StatComparisonRow({
  label,
  blueValue,
  redValue,
  max = 10,
}: {
  label: string;
  blueValue: number;
  redValue: number;
  max?: number;
}) {
  const bluePct = Math.min(100, Math.round((blueValue / max) * 100));
  const redPct = Math.min(100, Math.round((redValue / max) * 100));
  const blueLeads = blueValue > redValue + 0.05;
  const redLeads = redValue > blueValue + 0.05;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span
          className={`font-mono font-semibold ${
            blueLeads
              ? 'text-[#7BB2FF]'
              : redLeads
                ? 'text-[#7BB2FF]/65'
                : 'text-[#B4BAC6]'
          }`}
        >
          {blueValue.toFixed(1)}
        </span>
        <span className="font-medium text-[#B4BAC6]">{label}</span>
        <span
          className={`font-mono font-semibold ${
            redLeads
              ? 'text-[#FF8A8E]'
              : blueLeads
                ? 'text-[#FF8A8E]/65'
                : 'text-[#B4BAC6]'
          }`}
        >
          {redValue.toFixed(1)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex h-1.5 justify-end overflow-hidden rounded-[2px] bg-[#0B0D11]">
          <div
            className={`h-full transition-all duration-300 ${
              blueLeads ? 'bg-[#2E7CF6]' : 'bg-[#2E7CF6]/55'
            }`}
            style={{ width: `${bluePct}%` }}
          />
        </div>
        <div className="flex h-1.5 justify-start overflow-hidden rounded-[2px] bg-[#0B0D11]">
          <div
            className={`h-full transition-all duration-300 ${
              redLeads ? 'bg-[#E5484D]' : 'bg-[#E5484D]/55'
            }`}
            style={{ width: `${redPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function TeamDiagnosticsCell({
  teamName,
  team,
  side,
}: {
  teamName: string;
  team: TeamAnalysis;
  side: 'blue' | 'red';
}) {
  const isBlue = side === 'blue';

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h4
          className={`font-display text-base font-bold uppercase tracking-wide ${
            isBlue ? 'text-[#7BB2FF]' : 'text-[#FF8A8E]'
          }`}
        >
          {teamName} Diagnostics
        </h4>
        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span className="rounded-[2px] bg-[#F59E0B]/15 px-1.5 py-0.5 text-[#FBBF24]">
            PHY {team.physicalCount}
          </span>
          <span className="rounded-[2px] bg-[#22D3EE]/15 px-1.5 py-0.5 text-[#67E8F9]">
            MAG {team.magicCount}
          </span>
          {team.hybridCount > 0 && (
            <span className="rounded-[2px] bg-[#34D399]/15 px-1.5 py-0.5 text-[#34D399]">
              HYB {team.hybridCount}
            </span>
          )}
        </div>
      </div>

      {/* Lane Coverage */}
      <div className="flex flex-wrap gap-1.5">
        {ALL_LANES.map((lane) => {
          const covered = team.coveredLanes.includes(lane);
          return (
            <span
              key={`${side}-${lane}`}
              className={`rounded-[3px] border px-2 py-0.5 font-mono text-[10px] font-medium ${
                covered
                  ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#2ECC71]'
                  : 'border-white/[0.08] bg-[#0B0D11] text-[#8B92A0]'
              }`}
            >
              {lane}
            </span>
          );
        })}
      </div>

      {/* Strengths & Warnings */}
      <div className="space-y-1.5 text-xs">
        {team.strengths.map((str) => (
          <div key={str} className="flex items-start gap-1.5 text-[#2ECC71]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{str}</span>
          </div>
        ))}
        {team.warnings.map((warn) => (
          <div key={warn} className="flex items-start gap-1.5 text-[#F2C05E]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{warn}</span>
          </div>
        ))}
        {team.strengths.length === 0 && team.warnings.length === 0 && (
          <p className="text-[#8B92A0]">Pick heroes to inspect lineup balance.</p>
        )}
      </div>
    </div>
  );
}

const GRADE_STYLE: Record<DraftGrade, string> = {
  S: 'border-[#E5A93C] bg-[#E5A93C] text-[#0A0B0E]',
  A: 'border-[#2ECC71]/50 bg-[#2ECC71]/15 text-[#2ECC71]',
  B: 'border-[#2E7CF6]/50 bg-[#2E7CF6]/15 text-[#7BB2FF]',
  C: 'border-white/[0.16] bg-[#1A1E27] text-[#B4BAC6]',
};

export function DraftAnalysisPanel({
  analysis,
  blueTeamName,
  redTeamName,
}: DraftAnalysisPanelProps) {
  const advantagePct = Math.round(50 + analysis.blueAdvantageScore / 2);
  const { verdict } = analysis;

  return (
    <section className="broadcast-panel overflow-hidden rounded-[6px] divide-y divide-white/[0.09]">
      {/* Section 1: Executive Draft Verdict */}
      <div>
        <div className="flex flex-col gap-3 border-b border-white/[0.09] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-[#F2C05E]">
                <Award className="h-4 w-4" aria-hidden="true" />
                Draft Verdict
              </span>
              <span
                className={`rounded-[3px] border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  verdict.winnerSide === 'blue'
                    ? 'border-[#2E7CF6]/45 bg-[#2E7CF6]/12 text-[#7BB2FF]'
                    : verdict.winnerSide === 'red'
                      ? 'border-[#E5484D]/45 bg-[#E5484D]/12 text-[#FF8A8E]'
                      : 'border-white/[0.12] bg-[#1A1E27] text-[#B4BAC6]'
                }`}
              >
                {verdict.confidence}
              </span>
            </div>
            <h3 className="font-display text-xl font-bold text-[#F4F6FA]">
              {verdict.headline}
            </h3>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-[4px] border border-[#2E7CF6]/35 bg-[#0B0D11] px-3 py-1.5">
              <span className="text-xs font-medium text-[#7BB2FF]">
                {blueTeamName}
              </span>
              <span
                className={`rounded-[3px] border px-2 py-0.5 font-display text-base font-bold leading-none ${GRADE_STYLE[verdict.draftGrades.blue]}`}
              >
                {verdict.draftGrades.blue}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-[4px] border border-[#E5484D]/35 bg-[#0B0D11] px-3 py-1.5">
              <span className="text-xs font-medium text-[#FF8A8E]">
                {redTeamName}
              </span>
              <span
                className={`rounded-[3px] border px-2 py-0.5 font-display text-base font-bold leading-none ${GRADE_STYLE[verdict.draftGrades.red]}`}
              >
                {verdict.draftGrades.red}
              </span>
            </div>
          </div>
        </div>

        {/* Win Conditions Split */}
        <div className="grid grid-cols-1 divide-y divide-white/[0.09] md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="space-y-2 p-4">
            <p className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wide text-[#7BB2FF]">
              <Target className="h-3.5 w-3.5" aria-hidden="true" /> {blueTeamName}{' '}
              Win Condition
            </p>
            <ul className="space-y-1 text-xs leading-relaxed text-[#F4F6FA]">
              {verdict.winConditions.blue.map((c) => (
                <li key={c}>- {c}</li>
              ))}
            </ul>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#F2C05E]">
              <span className="font-semibold">Watch Out:</span>{' '}
              {verdict.biggestThreats.blueWatchOut[0]}
            </p>
          </div>

          <div className="space-y-2 p-4">
            <p className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wide text-[#FF8A8E]">
              <Target className="h-3.5 w-3.5" aria-hidden="true" /> {redTeamName}{' '}
              Win Condition
            </p>
            <ul className="space-y-1 text-xs leading-relaxed text-[#F4F6FA]">
              {verdict.winConditions.red.map((c) => (
                <li key={c}>- {c}</li>
              ))}
            </ul>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#F2C05E]">
              <span className="font-semibold">Watch Out:</span>{' '}
              {verdict.biggestThreats.redWatchOut[0]}
            </p>
          </div>
        </div>

        {/* Actionable Takeaways */}
        {verdict.takeaways.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-white/[0.09] bg-[#0B0D11]/60 px-4 py-3">
            {verdict.takeaways.map((t) => (
              <span
                key={t}
                className="rounded-[3px] border border-white/[0.09] bg-[#12141A] px-2.5 py-1 text-xs text-[#B4BAC6]"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Win Advantage Meter + 3-Column Diagnostics */}
      <div>
        <div className="space-y-3 border-b border-white/[0.09] p-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold uppercase tracking-wider text-[#F4F6FA]">
                Live Counter & Composition Analyzer
              </h3>
            </div>
            <p className="text-xs text-[#B4BAC6]">{analysis.summary}</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between gap-2 font-mono text-xs font-semibold tabular-nums">
              <span className="truncate text-[#7BB2FF]">
                {blueTeamName} ({advantagePct}%)
              </span>
              <span className="hidden font-sans font-medium text-[#8B92A0] sm:inline">
                Draft Advantage Meter
              </span>
              <span className="truncate text-[#FF8A8E]">
                {redTeamName} ({100 - advantagePct}%)
              </span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-[2px] border border-white/[0.09] bg-[#0B0D11]">
              <div
                className="bg-[#2E7CF6] transition-all duration-300"
                style={{ width: `${advantagePct}%` }}
              />
              <div
                className="bg-[#E5484D] transition-all duration-300"
                style={{ width: `${100 - advantagePct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-white/[0.09] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <TeamDiagnosticsCell
            teamName={blueTeamName}
            team={analysis.blue}
            side="blue"
          />

          <div className="space-y-2.5 p-4">
            <h4 className="text-center font-display text-sm font-bold uppercase tracking-wider text-[#B4BAC6]">
              Team Power Profile
            </h4>
            <div className="space-y-2">
              <StatComparisonRow
                label="Durability"
                blueValue={analysis.blue.durabilityAvg}
                redValue={analysis.red.durabilityAvg}
              />
              <StatComparisonRow
                label="Crowd Control"
                blueValue={analysis.blue.ccAvg}
                redValue={analysis.red.ccAvg}
              />
              <StatComparisonRow
                label="Mobility"
                blueValue={analysis.blue.mobilityAvg}
                redValue={analysis.red.mobilityAvg}
              />
              <StatComparisonRow
                label="Burst"
                blueValue={analysis.blue.burstAvg}
                redValue={analysis.red.burstAvg}
              />
              <StatComparisonRow
                label="Early Game"
                blueValue={analysis.blue.earlyAvg}
                redValue={analysis.red.earlyAvg}
              />
              <StatComparisonRow
                label="Late Scaling"
                blueValue={analysis.blue.lateAvg}
                redValue={analysis.red.lateAvg}
              />
            </div>
          </div>

          <TeamDiagnosticsCell
            teamName={redTeamName}
            team={analysis.red}
            side="red"
          />
        </div>
      </div>

      {/* Section 3: Key Counter Matchups */}
      {analysis.keyMatchups.length > 0 && (
        <div className="p-4">
          <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#B4BAC6]">
            <Swords className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
            Key Counter Matchups Detected
          </div>
          <div className="flex flex-wrap gap-1.5">
            {analysis.keyMatchups.map((m, idx) => {
              const b = getHeroById(m.blueHeroId);
              const r = getHeroById(m.redHeroId);
              if (!b || !r) return null;
              return (
                <span
                  key={`${m.blueHeroId}-${m.redHeroId}-${idx}`}
                  className={`rounded-[3px] border px-2.5 py-1 text-xs font-medium ${
                    m.winner === 'blue'
                      ? 'border-[#2E7CF6]/35 bg-[#2E7CF6]/10 text-[#7BB2FF]'
                      : 'border-[#E5484D]/35 bg-[#E5484D]/10 text-[#FF8A8E]'
                  }`}
                >
                  {m.reason}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 4: Recommended Counter Items Ledger */}
      {(analysis.blueCounterItems.length > 0 ||
        analysis.redCounterItems.length > 0) && (
        <div className="grid grid-cols-1 divide-y divide-white/[0.09] md:grid-cols-2 md:divide-x md:divide-y-0">
          {(
            [
              {
                label: `${blueTeamName} Build vs ${redTeamName}`,
                items: analysis.blueCounterItems,
                accent: 'text-[#7BB2FF]',
              },
              {
                label: `${redTeamName} Build vs ${blueTeamName}`,
                items: analysis.redCounterItems,
                accent: 'text-[#FF8A8E]',
              },
            ] as {
              label: string;
              items: ItemCounterAdvice[];
              accent: string;
            }[]
          ).map((col) => (
            <div key={col.label}>
              <div
                className={`flex items-center gap-1.5 border-b border-white/[0.09] bg-[#0B0D11]/60 px-4 py-2.5 font-display text-xs font-bold uppercase tracking-wider ${col.accent}`}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                {col.label}
              </div>
              {col.items.length === 0 ? (
                <p className="p-4 text-xs text-[#8B92A0]">
                  Waiting for enemy hero picks to suggest counter items.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {col.items.map((item) => (
                    <div key={item.itemName} className="space-y-1 px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-sm font-bold text-[#F4F6FA]">
                          {item.itemName}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="rounded-[2px] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[10px] text-[#B4BAC6]">
                            {item.category}
                          </span>
                          <span
                            className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              item.priority === 'High'
                                ? 'bg-[#E5484D]/20 text-[#FF8A8E]'
                                : 'bg-[#E5A93C]/15 text-[#F2C05E]'
                            }`}
                          >
                            {item.priority}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-[#B4BAC6]">{item.reason}</p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {item.targetHeroIds.map((id) => {
                          const target = getHeroById(id);
                          return target ? (
                            <span
                              key={id}
                              className="rounded-[2px] border border-white/[0.07] bg-[#0B0D11] px-1.5 py-0.5 font-mono text-[10px] text-[#B4BAC6]"
                            >
                              vs {target.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
