'use client';

import {
  getHeroById,
  HEROES,
  META_SNAPSHOT_INFO,
  type BotDifficulty,
  type DraftMode,
  type DraftRoomState,
  type RoomControlMode,
  type Side,
} from '@draft-arena/shared';
import { Play, Shield, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { HeroBadge } from '@/components/HeroBadge';
import { createRoom, listRecentDrafts } from '@/lib/api';

export default function LobbyPage() {
  const router = useRouter();
  const [mode, setMode] = useState<DraftMode>('tournament_10ban');
  const [controlMode, setControlMode] = useState<RoomControlMode>('bot');
  const [humanSide, setHumanSide] = useState<Side>('blue');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('pro');
  const [turnSeconds, setTurnSeconds] = useState<number>(30);
  const [blueTeamName, setBlueTeamName] = useState('ONIC Esports');
  const [redTeamName, setRedTeamName] = useState('DraftBot Pro');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [recentDrafts, setRecentDrafts] = useState<DraftRoomState[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  const priorityWatch = useMemo(
    () =>
      [...HEROES]
        .sort((a, b) => b.meta.banRate - a.meta.banRate)
        .slice(0, 4),
    [],
  );

  useEffect(() => {
    let mounted = true;
    listRecentDrafts(8)
      .then((drafts) => {
        if (mounted) setRecentDrafts(drafts);
      })
      .catch(() => {
        // Ignore if backend is offline on initial render
      })
      .finally(() => {
        if (mounted) setLoadingRecent(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const botSide: Side = humanSide === 'blue' ? 'red' : 'blue';
      const { room, tokens } = await createRoom({
        mode,
        controlMode,
        botSide,
        botDifficulty,
        turnSeconds,
        blueTeamName: blueTeamName.trim() || 'Blue Squad',
        redTeamName: redTeamName.trim() || 'Red Squad',
      });

      if (typeof window !== 'undefined') {
        sessionStorage.setItem(
          `draftarena:${room.code}:tokens`,
          JSON.stringify(tokens),
        );
      }

      if (controlMode === 'solo') {
        router.push(`/room/${room.code}?role=solo&token=${tokens.soloToken}`);
      } else if (controlMode === 'bot') {
        router.push(
          `/room/${room.code}?role=${humanSide}&token=${tokens.soloToken}`,
        );
      } else {
        router.push(`/room/${room.code}?role=blue&token=${tokens.blueToken}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create draft room.',
      );
    } finally {
      setCreating(false);
    }
  }

  function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/room/${cleaned}?role=spectator`);
  }

  return (
    <div className="space-y-6">
      {/* Broadcast Masthead */}
      <section className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-[0.02em] text-[#F3F4F6] sm:text-4xl">
            5v5 Tactical Draft Desk
          </h1>
          <p className="max-w-[68ch] text-sm leading-relaxed text-[#A1A7B3]">
            Run server-authoritative MPL 10-Ban or Ranked 6-Ban simulations against an adaptive counter-pick bot, two-captain WebSocket rooms, and real-time composition scoring.
          </p>
        </div>

        {/* Live S+ Ban Radar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4 text-xs text-[#A1A7B3]">
            <span className="font-medium text-[#F3F4F6]">
              Glory Ban Priority (Patch {META_SNAPSHOT_INFO.patchVersion})
            </span>
            <Link
              href="/heroes"
              className="text-xs font-medium text-[#7BB2FF] hover:underline"
            >
              All {HEROES.length} heroes
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {priorityWatch.map((hero) => (
              <Link
                key={hero.id}
                href="/heroes"
                className="flex items-center gap-2 rounded-[4px] border border-white/[0.08] bg-[#14161A] px-2.5 py-1.5 transition-colors duration-150 hover:border-white/[0.18]"
              >
                <HeroBadge hero={hero} size="xs" priority />
                <div className="min-w-0 leading-tight">
                  <p className="truncate font-display text-xs font-bold text-[#F3F4F6]">
                    {hero.name}
                  </p>
                  <p className="font-mono text-[10px] text-[#FF8A8E] tabular-nums">
                    {hero.meta.banRate}% BR
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Unified Flush Broadcast Console */}
      <section className="grid grid-cols-1 overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A] lg:grid-cols-12 lg:divide-x lg:divide-white/[0.08]">
        {/* Create Draft Room */}
        <form
          onSubmit={handleCreateRoom}
          className="space-y-5 p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Create Draft Room
              </h2>
              <p className="text-xs text-[#A1A7B3]">
                Configure ruleset, captain seats, and turn clock.
              </p>
            </div>
            <Shield className="h-4 w-4 text-[#7BB2FF]" />
          </div>

          {error && (
            <div className="rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/10 px-3.5 py-2.5 text-sm text-[#FF8A8E]">
              {error}
            </div>
          )}

          {/* Segmented Tracks: Format + Control Mode */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">
                Draft Format
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-1">
                <button
                  type="button"
                  onClick={() => setMode('tournament_10ban')}
                  className={`rounded-[3px] px-3 py-2 text-left transition-colors duration-150 active:scale-[0.98] ${
                    mode === 'tournament_10ban'
                      ? 'bg-[#1B1E24] text-[#F3F4F6] ring-1 ring-[#E5A93C]/70'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  <div className="font-display text-sm font-bold leading-tight">
                    Tournament 10-Ban
                  </div>
                  <div className="text-[11px] text-[#6E7480]">
                    MPL 20-step order
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('ranked_6ban')}
                  className={`rounded-[3px] px-3 py-2 text-left transition-colors duration-150 active:scale-[0.98] ${
                    mode === 'ranked_6ban'
                      ? 'bg-[#1B1E24] text-[#F3F4F6] ring-1 ring-[#E5A93C]/70'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  <div className="font-display text-sm font-bold leading-tight">
                    Ranked 6-Ban
                  </div>
                  <div className="text-[11px] text-[#6E7480]">
                    Fast 16-step ranked
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">
                Control Mode
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setControlMode('bot');
                    if (redTeamName === 'RRQ Hoshi') setRedTeamName('DraftBot Pro');
                  }}
                  className={`rounded-[3px] px-2.5 py-2 text-left transition-colors duration-150 active:scale-[0.98] ${
                    controlMode === 'bot'
                      ? 'bg-[#1B1E24] text-[#F3F4F6] ring-1 ring-[#E5A93C]/70'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  <div className="font-display text-sm font-bold leading-tight">
                    vs Smart Bot
                  </div>
                  <div className="text-[11px] text-[#6E7480]">AI counter</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControlMode('solo');
                    if (redTeamName === 'DraftBot Pro') setRedTeamName('RRQ Hoshi');
                  }}
                  className={`rounded-[3px] px-2.5 py-2 text-left transition-colors duration-150 active:scale-[0.98] ${
                    controlMode === 'solo'
                      ? 'bg-[#1B1E24] text-[#F3F4F6] ring-1 ring-[#2E7CF6]/80'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  <div className="font-display text-sm font-bold leading-tight">
                    Solo Sandbox
                  </div>
                  <div className="text-[11px] text-[#6E7480]">Both sides</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControlMode('versus');
                    if (redTeamName === 'DraftBot Pro') setRedTeamName('RRQ Hoshi');
                  }}
                  className={`rounded-[3px] px-2.5 py-2 text-left transition-colors duration-150 active:scale-[0.98] ${
                    controlMode === 'versus'
                      ? 'bg-[#1B1E24] text-[#F3F4F6] ring-1 ring-[#2E7CF6]/80'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  <div className="font-display text-sm font-bold leading-tight">
                    2-Captain Live
                  </div>
                  <div className="text-[11px] text-[#6E7480]">Invite Red</div>
                </button>
              </div>
            </div>
          </div>

          {/* Bot Settings Strip */}
          {controlMode === 'bot' && (
            <div className="grid grid-cols-1 gap-4 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A1A7B3]">
                  Your Side
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHumanSide('blue')}
                    className={`rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      humanSide === 'blue'
                        ? 'border-[#2E7CF6] bg-[#2E7CF6]/15 text-[#7BB2FF]'
                        : 'border-white/[0.08] bg-[#14161A] text-[#A1A7B3] hover:text-[#F3F4F6]'
                    }`}
                  >
                    Play Blue (1st)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHumanSide('red')}
                    className={`rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      humanSide === 'red'
                        ? 'border-[#E5484D] bg-[#E5484D]/15 text-[#FF8A8E]'
                        : 'border-white/[0.08] bg-[#14161A] text-[#A1A7B3] hover:text-[#F3F4F6]'
                    }`}
                  >
                    Play Red (2nd)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A1A7B3]">
                  Bot Difficulty
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBotDifficulty('pro')}
                    className={`rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      botDifficulty === 'pro'
                        ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]'
                        : 'border-white/[0.08] bg-[#14161A] text-[#A1A7B3] hover:text-[#F3F4F6]'
                    }`}
                  >
                    Pro Bot (Optimal)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBotDifficulty('normal')}
                    className={`rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      botDifficulty === 'normal'
                        ? 'border-[#2E7CF6] bg-[#2E7CF6]/15 text-[#7BB2FF]'
                        : 'border-white/[0.08] bg-[#14161A] text-[#A1A7B3] hover:text-[#F3F4F6]'
                    }`}
                  >
                    Normal Bot
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Team Names & Turn Clock */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#7BB2FF]">
                <span className="h-2 w-2 rounded-[1px] bg-[#2E7CF6]" />
                Blue Team Name
              </label>
              <input
                type="text"
                maxLength={32}
                value={blueTeamName}
                onChange={(e) => setBlueTeamName(e.target.value)}
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-3 py-2 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#2E7CF6] focus:outline-none"
                placeholder="Blue Squad"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#FF8A8E]">
                <span className="h-2 w-2 rounded-[1px] bg-[#E5484D]" />
                Red Team Name
              </label>
              <input
                type="text"
                maxLength={32}
                value={redTeamName}
                onChange={(e) => setRedTeamName(e.target.value)}
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-3 py-2 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#E5484D] focus:outline-none"
                placeholder="Red Squad"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">
                Turn Timer
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-1">
                {[30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTurnSeconds(sec)}
                    className={`rounded-[3px] py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors duration-150 active:scale-[0.98] ${
                      turnSeconds === sec
                        ? 'bg-[#1B1E24] text-[#E5A93C] ring-1 ring-[#E5A93C]/70'
                        : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#2E7CF6] px-6 py-2.5 font-display text-lg font-bold uppercase tracking-wider text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            {creating ? 'Creating Arena...' : 'Launch Draft Room'}
          </button>
        </form>

        {/* Right Rail: Spectate + Live Protocol Note */}
        <div className="flex flex-col divide-y divide-white/[0.08] lg:col-span-4">
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                  Spectate Room
                </h2>
                <p className="text-xs text-[#A1A7B3]">
                  Enter a 6-character code to watch live.
                </p>
              </div>
              <Users className="h-4 w-4 text-[#FF8A8E]" />
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-2.5">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. ML7K2P"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] px-4 py-2.5 text-center font-mono text-lg font-bold uppercase tracking-[0.22em] text-[#F3F4F6] placeholder:tracking-normal placeholder:text-[#6E7480] focus:border-[#E5A93C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="inline-flex w-full items-center justify-center rounded-[4px] border border-white/[0.12] bg-[#1B1E24] px-4 py-2 font-display text-base font-bold uppercase tracking-wider text-[#F3F4F6] transition-transform duration-150 hover:border-white/[0.24] active:scale-[0.98] disabled:opacity-50"
              >
                Join as Spectator
              </button>
            </form>
          </div>

          <div className="flex-1 space-y-3 p-5 sm:p-6">
            <h3 className="font-display text-base font-bold uppercase tracking-wide text-[#F3F4F6]">
              2-Captain Match Protocol
            </h3>
            <p className="text-xs leading-relaxed text-[#A1A7B3]">
              Creating a <strong className="text-[#F3F4F6]">2-Captain Live</strong> room issues signed links for Blue Captain, Red Captain, and Spectators. Both captains ready up before the server starts authoritative turn countdowns.
            </p>
            <div className="grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3 text-xs">
              <div>
                <p className="text-[#6E7480]">Catalog</p>
                <p className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                  {HEROES.length} Heroes
                </p>
              </div>
              <div>
                <p className="text-[#6E7480]">Scope</p>
                <p className="font-mono font-semibold text-[#E5A93C]">
                  {META_SNAPSHOT_INFO.rankScope}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Match Log Table: Recent Completed Drafts */}
      <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F3F4F6]">
            Recent Completed Drafts
          </h2>
          <Link
            href="/heroes"
            className="text-xs font-medium text-[#7BB2FF] hover:underline"
          >
            Browse {HEROES.length} Heroes Meta
          </Link>
        </div>

        {loadingRecent ? (
          <p className="px-5 py-6 text-sm text-[#A1A7B3]">
            Loading recent drafts...
          </p>
        ) : recentDrafts.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#A1A7B3]">
            No completed drafts yet. Launch a{' '}
            <strong className="text-[#F3F4F6]">Solo Sandbox</strong> or{' '}
            <strong className="text-[#F3F4F6]">vs Smart Bot</strong> room above to record your first draft.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentDrafts.map((draft) => (
              <Link
                key={draft.code}
                href={`/draft/${draft.code}`}
                className="flex flex-col gap-3 px-5 py-3 transition-colors duration-150 hover:bg-[#1B1E24] md:flex-row md:items-center md:justify-between"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-[3px] border border-white/[0.1] bg-[#0D0E10] px-2 py-0.5 font-mono text-xs font-semibold text-[#E5A93C] tabular-nums">
                    #{draft.code}
                  </span>
                  <div className="flex items-center gap-2 font-display text-base font-bold">
                    <span className="text-[#7BB2FF]">{draft.blueTeamName}</span>
                    <span className="text-xs font-normal text-[#6E7480]">
                      vs
                    </span>
                    <span className="text-[#FF8A8E]">{draft.redTeamName}</span>
                  </div>
                  <span className="font-mono text-[11px] uppercase text-[#6E7480]">
                    {draft.mode === 'tournament_10ban' ? '10-BAN' : '6-BAN'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 md:justify-end">
                  <div className="flex items-center gap-1">
                    {draft.bluePicks.map((id, i) => {
                      const hero = getHeroById(id);
                      return hero ? (
                        <HeroBadge key={`b-${i}`} hero={hero} size="xs" />
                      ) : null;
                    })}
                  </div>
                  <span className="font-mono text-[10px] text-[#6E7480]">
                    /
                  </span>
                  <div className="flex items-center gap-1">
                    {draft.redPicks.map((id, i) => {
                      const hero = getHeroById(id);
                      return hero ? (
                        <HeroBadge key={`r-${i}`} hero={hero} size="xs" />
                      ) : null;
                    })}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
