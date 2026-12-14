'use client';

import {
  getHeroById,
  META_SNAPSHOT_INFO,
  type DraftAnalysisReport,
  type DraftRoomState,
} from '@draft-arena/shared';
import { ArrowLeft, Check, Copy, Download, Plus, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AiCoachPanel } from '@/components/AiCoachPanel';
import { DraftAnalysisPanel } from '@/components/DraftAnalysisPanel';
import { DraftReplayPlayer } from '@/components/DraftReplayPlayer';
import { HeroBadge } from '@/components/HeroBadge';
import { getRoom } from '@/lib/api';
import { downloadDraftCardPng } from '@/lib/exportDraftCard';

export default function DraftSummaryPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? '').toUpperCase();

  const [room, setRoom] = useState<DraftRoomState | null>(null);
  const [analysis, setAnalysis] = useState<DraftAnalysisReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) return;
    getRoom(code)
      .then((res) => {
        setRoom(res.room);
        setAnalysis(res.analysis);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Draft not found.');
      })
      .finally(() => setLoading(false));
  }, [code]);

  async function handleCopyShareLink() {
    if (typeof window === 'undefined') return;
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (loading) {
    return (
      <div className="esports-panel rounded-2xl p-12 text-center text-slate-300">
        Loading Draft Summary #{code}...
      </div>
    );
  }

  if (!room || !analysis) {
    return (
      <div className="esports-panel mx-auto max-w-lg rounded-2xl p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">
          Draft Summary Not Found
        </h1>
        <p className="text-sm text-slate-400">{error ?? 'Invalid draft code.'}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg bg-blueTeam px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Lobby
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="esports-panel flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-goldAccent">
            <Trophy className="h-4 w-4" />
            Match Draft Report • #{room.code}
          </div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
            <span className="text-blueGlow">{room.blueTeamName}</span>{' '}
            <span className="text-slate-500">vs</span>{' '}
            <span className="text-redGlow">{room.redTeamName}</span>
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadDraftCardPng(
                room,
                analysis,
                META_SNAPSHOT_INFO.patchVersion,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-goldAccent/40 bg-goldAccent/15 px-4 py-2 text-xs font-semibold text-goldAccent hover:bg-goldAccent/25"
          >
            <Download className="h-3.5 w-3.5" /> Download PNG Card
          </button>
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-elevated px-4 py-2 text-xs font-semibold text-white hover:border-slate-500"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied Link
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-blueGlow" /> Copy Summary Link
              </>
            )}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blueTeam px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" /> New Draft
          </Link>
        </div>
      </div>

      {/* Side-by-Side Lineups & Bans */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {(
          [
            {
              side: 'blue' as const,
              name: room.blueTeamName,
              picks: room.bluePicks,
              bans: room.blueBans,
            },
            {
              side: 'red' as const,
              name: room.redTeamName,
              picks: room.redPicks,
              bans: room.redBans,
            },
          ] as const
        ).map((team) => (
          <div
            key={team.side}
            className={`esports-panel rounded-2xl p-5 space-y-4 ${
              team.side === 'blue' ? 'border-blueTeam/40' : 'border-redTeam/40'
            }`}
          >
            <div className="flex items-center justify-between border-b border-borderline pb-2">
              <h2
                className={`font-display text-xl font-bold uppercase ${
                  team.side === 'blue' ? 'text-blueGlow' : 'text-redGlow'
                }`}
              >
                {team.name}
              </h2>
              <span className="font-mono text-xs uppercase text-slate-400">
                {team.side} Side
              </span>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Final Squad
              </p>
              {team.picks.map((id, idx) => {
                const hero = getHeroById(id);
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-lg border border-borderline bg-obsidian/70 px-3 py-2"
                  >
                    {hero ? (
                      <>
                        <HeroBadge hero={hero} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-base font-bold text-white">
                            {hero.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {hero.primaryRole} • {hero.lanes.join(' / ')}
                          </p>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-slate-500">Empty Slot</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Bans
              </p>
              <div className="flex flex-wrap gap-2">
                {team.bans.map((id, idx) => {
                  const hero = getHeroById(id);
                  return hero ? (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 rounded border border-borderline bg-obsidian px-2 py-1 text-xs text-slate-300"
                    >
                      <HeroBadge hero={hero} size="xs" banned />
                      <span>{hero.name}</span>
                    </div>
                  ) : (
                    <span
                      key={idx}
                      className="rounded border border-borderline bg-obsidian px-2 py-1 text-xs text-slate-500"
                    >
                      Skipped
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>

      <AiCoachPanel
        roomCode={room.code}
        blueTeamName={room.blueTeamName}
        redTeamName={room.redTeamName}
      />

      <DraftReplayPlayer room={room} />

      <DraftAnalysisPanel
        analysis={analysis}
        blueTeamName={room.blueTeamName}
        redTeamName={room.redTeamName}
      />
    </div>
  );
}
