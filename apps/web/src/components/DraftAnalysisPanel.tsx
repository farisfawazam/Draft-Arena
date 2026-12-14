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

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between font-mono text-[11px]">
        <span className="text-blueGlow">{blueValue.toFixed(1)}</span>
        <span className="text-slate-400">{label}</span>
        <span className="text-redGlow">{redValue.toFixed(1)}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex h-1.5 justify-end overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-blueTeam transition-all duration-300"
            style={{ width: `${bluePct}%` }}
          />
        </div>
        <div className="flex h-1.5 justify-start overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-redTeam transition-all duration-300"
            style={{ width: `${redPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function TeamDiagnosticsCard({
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
    <div className="rounded-lg border border-borderline bg-obsidian/60 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <h4
          className={`font-display text-base font-bold uppercase tracking-wide ${
            isBlue ? 'text-blueGlow' : 'text-redGlow'
          }`}
        >
          {teamName} Diagnostics
        </h4>
        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-orange-300">
            PHY {team.physicalCount}
          </span>
          <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-300">
            MAG {team.magicCount}
          </span>
          {team.hybridCount > 0 && (
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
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
              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${
                covered
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-500'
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
          <div key={str} className="flex items-start gap-1.5 text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{str}</span>
          </div>
        ))}
        {team.warnings.map((warn) => (
          <div key={warn} className="flex items-start gap-1.5 text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{warn}</span>
          </div>
        ))}
        {team.strengths.length === 0 && team.warnings.length === 0 && (
          <p className="text-slate-500">Pick heroes to inspect lineup balance.</p>
        )}
      </div>
    </div>
  );
}

const GRADE_STYLE: Record<DraftGrade, string> = {
  S: 'border-goldAccent/60 bg-goldAccent/20 text-goldAccent',
  A: 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300',
  B: 'border-sky-400/50 bg-sky-500/15 text-sky-300',
  C: 'border-slate-500/50 bg-slate-700/40 text-slate-300',
};

export function DraftAnalysisPanel({
  analysis,
  blueTeamName,
  redTeamName,
}: DraftAnalysisPanelProps) {
  const advantagePct = Math.round(50 + analysis.blueAdvantageScore / 2);
  const { verdict } = analysis;

  return (
    <section className="esports-panel rounded-xl p-4 space-y-5">
      {/* Executive Draft Verdict */}
      <div className="rounded-xl border border-goldAccent/30 bg-gradient-to-br from-elevated/90 to-obsidian/95 p-4 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-goldAccent">
                <Award className="h-4 w-4" />
                Draft Verdict
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                  verdict.winnerSide === 'blue'
                    ? 'border-blueGlow/40 bg-blueTeam/15 text-blueGlow'
                    : verdict.winnerSide === 'red'
                      ? 'border-redGlow/40 bg-redTeam/15 text-redGlow'
                      : 'border-slate-600 bg-slate-800 text-slate-300'
                }`}
              >
                {verdict.confidence}
              </span>
            </div>
            <h3 className="font-display text-xl font-bold text-white">
              {verdict.headline}
            </h3>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 rounded-lg border border-blueTeam/40 bg-blueTeam/10 px-3 py-1.5">
              <span className="font-mono text-xs text-blueGlow">
                {blueTeamName}
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-display text-base font-bold ${GRADE_STYLE[verdict.draftGrades.blue]}`}
              >
                {verdict.draftGrades.blue}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-redTeam/40 bg-redTeam/10 px-3 py-1.5">
              <span className="font-mono text-xs text-redGlow">
                {redTeamName}
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-display text-base font-bold ${GRADE_STYLE[verdict.draftGrades.red]}`}
              >
                {verdict.draftGrades.red}
              </span>
            </div>
          </div>
        </div>

        {/* Win Conditions & Biggest Threats */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-blueTeam/30 bg-obsidian/60 p-3 space-y-2">
            <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-blueGlow">
              <Target className="h-3.5 w-3.5" /> {blueTeamName} Win Condition
            </p>
            <ul className="space-y-1 text-xs text-slate-200">
              {verdict.winConditions.blue.map((c) => (
                <li key={c}>• {c}</li>
              ))}
            </ul>
            <div className="border-t border-borderline pt-1.5 text-[11px] text-amber-300/90">
              <span className="font-semibold">Waspadai:</span>{' '}
              {verdict.biggestThreats.blueWatchOut[0]}
            </div>
          </div>

          <div className="rounded-lg border border-redTeam/30 bg-obsidian/60 p-3 space-y-2">
            <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-redGlow">
              <Target className="h-3.5 w-3.5" /> {redTeamName} Win Condition
            </p>
            <ul className="space-y-1 text-xs text-slate-200">
              {verdict.winConditions.red.map((c) => (
                <li key={c}>• {c}</li>
              ))}
            </ul>
            <div className="border-t border-borderline pt-1.5 text-[11px] text-amber-300/90">
              <span className="font-semibold">Waspadai:</span>{' '}
              {verdict.biggestThreats.redWatchOut[0]}
            </div>
          </div>
        </div>

        {/* Actionable Takeaways */}
        <div className="flex flex-wrap gap-2">
          {verdict.takeaways.map((t) => (
            <span
              key={t}
              className="rounded-md border border-borderline bg-obsidian/70 px-2.5 py-1 text-xs text-slate-300"
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Header + Advantage Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-goldAccent" />
          <h3 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Live Counter & Composition Analyzer
          </h3>
        </div>
        <p className="text-xs text-slate-300">{analysis.summary}</p>
      </div>

      {/* Win Advantage Meter */}
      <div className="space-y-1">
        <div className="flex justify-between font-mono text-xs font-semibold">
          <span className="text-blueGlow">
            {blueTeamName} ({advantagePct}%)
          </span>
          <span className="text-slate-400">Draft Advantage Meter</span>
          <span className="text-redGlow">
            {redTeamName} ({100 - advantagePct}%)
          </span>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full border border-borderline bg-slate-900">
          <div
            className="bg-gradient-to-r from-blueTeam to-blueGlow transition-all duration-500"
            style={{ width: `${advantagePct}%` }}
          />
          <div
            className="bg-gradient-to-r from-redGlow to-redTeam transition-all duration-500"
            style={{ width: `${100 - advantagePct}%` }}
          />
        </div>
      </div>

      {/* 3-Column Diagnostics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TeamDiagnosticsCard
          teamName={blueTeamName}
          team={analysis.blue}
          side="blue"
        />

        {/* Center Stat Bars + Key Matchups */}
        <div className="rounded-lg border border-borderline bg-obsidian/60 p-3.5 space-y-3">
          <h4 className="font-display text-center text-sm font-bold uppercase tracking-wider text-slate-300">
            Team Power Profile
          </h4>
          <div className="space-y-2.5">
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

        <TeamDiagnosticsCard
          teamName={redTeamName}
          team={analysis.red}
          side="red"
        />
      </div>

      {/* Key Counter Matchups */}
      {analysis.keyMatchups.length > 0 && (
        <div className="rounded-lg border border-borderline bg-obsidian/50 p-3">
          <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-slate-300">
            <Swords className="h-3.5 w-3.5 text-goldAccent" />
            Key Counter Matchups Detected
          </div>
          <div className="flex flex-wrap gap-2">
            {analysis.keyMatchups.map((m, idx) => {
              const b = getHeroById(m.blueHeroId);
              const r = getHeroById(m.redHeroId);
              if (!b || !r) return null;
              return (
                <span
                  key={`${m.blueHeroId}-${m.redHeroId}-${idx}`}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    m.winner === 'blue'
                      ? 'border-blueTeam/40 bg-blueTeam/10 text-blueGlow'
                      : 'border-redTeam/40 bg-redTeam/10 text-redGlow'
                  }`}
                >
                  {m.reason}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Recommended Counter Items */}
      {(analysis.blueCounterItems.length > 0 ||
        analysis.redCounterItems.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(
            [
              {
                label: `${blueTeamName} Build vs ${redTeamName}`,
                items: analysis.blueCounterItems,
                accent: 'text-blueGlow',
                border: 'border-blueTeam/30',
              },
              {
                label: `${redTeamName} Build vs ${blueTeamName}`,
                items: analysis.redCounterItems,
                accent: 'text-redGlow',
                border: 'border-redTeam/30',
              },
            ] as {
              label: string;
              items: ItemCounterAdvice[];
              accent: string;
              border: string;
            }[]
          ).map((col) => (
            <div
              key={col.label}
              className={`rounded-lg border bg-obsidian/50 p-3.5 space-y-2.5 ${col.border}`}
            >
              <div
                className={`flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider ${col.accent}`}
              >
                <Shield className="h-3.5 w-3.5" />
                Recommended Counter Items • {col.label}
              </div>
              {col.items.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Waiting for enemy hero picks to suggest counter items.
                </p>
              ) : (
                <div className="space-y-2">
                  {col.items.map((item) => (
                    <div
                      key={item.itemName}
                      className="rounded-md border border-borderline bg-surface/70 p-2.5 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-display text-sm font-bold text-white">
                          {item.itemName}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                            {item.category}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              item.priority === 'High'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {item.priority}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300">{item.reason}</p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {item.targetHeroIds.map((id) => {
                          const target = getHeroById(id);
                          return target ? (
                            <span
                              key={id}
                              className="rounded bg-obsidian px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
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
