'use client';

import {
  getHeroById,
  META_SNAPSHOT_INFO,
  type DraftAnalysisReport,
  type DraftRoomState,
} from '@draft-arena/shared';
import { ArrowLeft, Check, Copy, Download, Plus } from 'lucide-react';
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
      <div className="rounded-[6px] border border-white/[0.08] bg-[#14161A] p-12 text-center text-[#A1A7B3]">
        Loading Draft Summary #{code}...
      </div>
    );
  }

  if (!room || !analysis) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-[6px] border border-white/[0.08] bg-[#14161A] p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F3F4F6]">
          Draft Summary Not Found
        </h1>
        <p className="text-sm text-[#A1A7B3]">{error ?? 'Invalid draft code.'}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-[4px] bg-[#2E7CF6] px-4 py-2 text-sm font-semibold text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Lobby
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Match Report Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#F3F4F6]">
            <span className="text-[#7BB2FF]">{room.blueTeamName}</span>{' '}
            <span className="text-xl font-normal text-[#6E7480]">vs</span>{' '}
            <span className="text-[#FF8A8E]">{room.redTeamName}</span>
          </h1>
          <span className="rounded-[3px] border border-white/[0.1] bg-[#14161A] px-2 py-0.5 font-mono text-xs font-semibold text-[#E5A93C] tabular-nums">
            #{room.code}
          </span>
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
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5A93C]/40 bg-[#E5A93C]/12 px-3.5 py-2 text-xs font-semibold text-[#E5A93C] transition-colors duration-150 hover:bg-[#E5A93C]/20 active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" /> Download PNG Card
          </button>
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1B1E24] px-3.5 py-2 text-xs font-semibold text-[#F3F4F6] transition-colors duration-150 hover:border-white/[0.24] active:scale-[0.98]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34C77B]" /> Copied Link
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#7BB2FF]" /> Copy Summary Link
              </>
            )}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#2E7CF6] px-3.5 py-2 text-xs font-semibold text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" /> New Draft
          </Link>
        </div>
      </div>

      {/* Unified Side-by-Side Lineups & Bans Sheet */}
      <div className="grid grid-cols-1 overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A] divide-y divide-white/[0.08] md:grid-cols-2 md:divide-x md:divide-y-0">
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
          <div key={team.side}>
            <div
              className={`h-[2px] w-full ${
                team.side === 'blue' ? 'bg-[#2E7CF6]' : 'bg-[#E5484D]'
              }`}
            />
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
              <h2
                className={`font-display text-xl font-bold uppercase ${
                  team.side === 'blue' ? 'text-[#7BB2FF]' : 'text-[#FF8A8E]'
                }`}
              >
                {team.name}
              </h2>
              <span className="font-mono text-[11px] uppercase text-[#6E7480]">
                {team.side} Side
              </span>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {team.picks.map((id, idx) => {
                const hero = getHeroById(id);
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <span className="w-6 font-mono text-xs font-semibold text-[#6E7480] tabular-nums">
                      {team.side === 'blue' ? `B${idx + 1}` : `R${idx + 1}`}
                    </span>
                    {hero ? (
                      <>
                        <HeroBadge hero={hero} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-base font-bold text-[#F3F4F6]">
                            {hero.name}
                          </p>
                          <p className="text-xs text-[#A1A7B3]">
                            {hero.primaryRole} · {hero.lanes.join(' / ')}
                          </p>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-[#6E7480]">Empty Slot</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.08] bg-[#0D0E10]/50 px-4 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#6E7480]">
                Bans:
              </span>
              {team.bans.map((id, idx) => {
                const hero = getHeroById(id);
                return hero ? (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 rounded-[3px] border border-white/[0.08] bg-[#14161A] px-2 py-0.5 text-xs text-[#A1A7B3]"
                  >
                    <HeroBadge hero={hero} size="xs" banned />
                    <span>{hero.name}</span>
                  </div>
                ) : (
                  <span
                    key={idx}
                    className="rounded-[3px] border border-white/[0.06] bg-[#14161A] px-2 py-0.5 text-xs text-[#6E7480]"
                  >
                    Skipped
                  </span>
                );
              })}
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
