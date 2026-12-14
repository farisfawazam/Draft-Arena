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
import { ArrowUpRight, Play, Shield, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { HeroBadge } from '@/components/HeroBadge';
import { LobbyRecentSkeleton } from '@/components/Skeleton';
import { createRoom, getHealth, listRecentDrafts } from '@/lib/api';

const SEGMENT_TRACK =
  'grid gap-1 rounded-[4px] border border-white/[0.08] bg-[#0B0D11] p-1';
const SEGMENT_BTN_BASE =
  'rounded-[3px] text-left transition-colors duration-150 active:scale-[0.98]';
const SEGMENT_ACTIVE =
  'bg-[#1A1E27] text-[#F4F6FA] ring-1 ring-[#E5A93C]/70';
const SEGMENT_IDLE =
  'text-[#B4BAC6] hover:bg-[#12141A] hover:text-[#F4F6FA]';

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
  const [aiBotEnabled, setAiBotEnabled] = useState(false);

  const priorityWatch = useMemo(
    () =>
      [...HEROES]
        .sort((a, b) => b.meta.banRate - a.meta.banRate)
        .slice(0, 4),
    [],
  );

  useEffect(() => {
    let mounted = true;
    getHealth()
      .then((h) => {
        if (mounted) setAiBotEnabled(Boolean(h.aiBotEnabled));
      })
      .catch(() => {
        // Ignore if backend is offline on initial render
      });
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

  function handleSelectSide(nextSide: Side) {
    setHumanSide(nextSide);
    if (controlMode !== 'bot') return;
    if (
      nextSide === 'red' &&
      blueTeamName === 'ONIC Esports' &&
      redTeamName === 'DraftBot Pro'
    ) {
      setBlueTeamName('DraftBot Pro');
      setRedTeamName('ONIC Esports');
    } else if (
      nextSide === 'blue' &&
      blueTeamName === 'DraftBot Pro' &&
      redTeamName === 'ONIC Esports'
    ) {
      setBlueTeamName('ONIC Esports');
      setRedTeamName('DraftBot Pro');
    }
  }

  function handleSelectControlMode(nextMode: RoomControlMode) {
    setControlMode(nextMode);
    if (nextMode === 'bot') {
      if (humanSide === 'blue' && redTeamName === 'RRQ Hoshi') {
        setRedTeamName('DraftBot Pro');
      } else if (humanSide === 'red' && blueTeamName === 'ONIC Esports') {
        setBlueTeamName('DraftBot Pro');
        if (redTeamName === 'RRQ Hoshi') setRedTeamName('ONIC Esports');
      }
    } else {
      if (redTeamName === 'DraftBot Pro') setRedTeamName('RRQ Hoshi');
      if (blueTeamName === 'DraftBot Pro') setBlueTeamName('ONIC Esports');
    }
  }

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
      <section className="flex flex-col justify-between gap-5 border-b border-white/[0.09] pb-5 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-[0.02em] text-[#F4F6FA] sm:text-4xl">
            5v5 Tactical Draft Desk
          </h1>
          <p className="max-w-[68ch] text-sm leading-relaxed text-[#B4BAC6]">
            Run server-authoritative MPL 10-Ban or Ranked 6-Ban simulations against an adaptive counter-pick bot, two-captain WebSocket rooms, and real-time composition scoring.
          </p>
        </div>

        {/* Live Glory Ban Priority Radar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4 text-xs text-[#B4BAC6]">
            <span className="font-semibold text-[#F4F6FA]">
              Glory Ban Priority (Patch {META_SNAPSHOT_INFO.patchVersion})
            </span>
            <Link
              href="/heroes"
              className="text-xs font-medium text-[#7BB2FF] transition-colors duration-150 hover:text-[#A3CAFF] hover:underline"
            >
              All {HEROES.length} heroes
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {priorityWatch.map((hero) => {
              const barPct = Math.min(100, Math.round(hero.meta.banRate));
              return (
                <Link
                  key={hero.id}
                  href={`/heroes?hero=${hero.id}`}
                  className="group flex flex-col gap-1.5 rounded-[4px] border border-white/[0.09] bg-[#12141A] px-2.5 py-2 transition-colors duration-150 hover:border-white/[0.2] hover:bg-[#1A1E27]"
                >
                  <div className="flex items-center gap-2">
                    <HeroBadge hero={hero} size="xs" priority />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-xs font-semibold text-[#F4F6FA] group-hover:text-white">
                        {hero.name}
                      </p>
                      <p className="font-mono text-[10px] font-medium text-[#FF8A8E] tabular-nums">
                        {hero.meta.banRate}% BR
                      </p>
                    </div>
                  </div>
                  <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#0B0D11]">
                    <div
                      className="h-full bg-[#E5484D]/80"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Unified Flush Broadcast Console */}
      <section className="broadcast-panel grid grid-cols-1 overflow-hidden rounded-[6px] lg:grid-cols-12 lg:divide-x lg:divide-white/[0.09]">
        {/* Create Draft Room */}
        <form
          onSubmit={handleCreateRoom}
          className="space-y-5 p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex items-center justify-between border-b border-white/[0.09] pb-3.5">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F4F6FA]">
                Create Draft Room
              </h2>
              <p className="text-xs text-[#B4BAC6]">
                Configure ruleset, captain seats, and turn clock.
              </p>
            </div>
            <Shield className="h-4 w-4 text-[#7BB2FF]" aria-hidden="true" />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/12 px-3.5 py-2.5 text-sm text-[#FF8A8E]"
            >
              {error}
            </div>
          )}

          {/* Segmented Tracks: Format + Control Mode */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#B4BAC6]">
                Draft Format
              </span>
              <div className={`${SEGMENT_TRACK} grid-cols-2`}>
                <button
                  type="button"
                  aria-pressed={mode === 'tournament_10ban'}
                  onClick={() => setMode('tournament_10ban')}
                  className={`${SEGMENT_BTN_BASE} px-3 py-2 ${
                    mode === 'tournament_10ban' ? SEGMENT_ACTIVE : SEGMENT_IDLE
                  }`}
                >
                  <div className="text-sm font-semibold leading-tight">
                    Tournament 10-Ban
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8B92A0]">
                    MPL 20-step order
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'ranked_6ban'}
                  onClick={() => setMode('ranked_6ban')}
                  className={`${SEGMENT_BTN_BASE} px-3 py-2 ${
                    mode === 'ranked_6ban' ? SEGMENT_ACTIVE : SEGMENT_IDLE
                  }`}
                >
                  <div className="text-sm font-semibold leading-tight">
                    Ranked 6-Ban
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8B92A0]">
                    Fast 16-step ranked
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#B4BAC6]">
                Control Mode
              </span>
              <div className={`${SEGMENT_TRACK} grid-cols-1 sm:grid-cols-3`}>
                <button
                  type="button"
                  aria-pressed={controlMode === 'bot'}
                  onClick={() => handleSelectControlMode('bot')}
                  className={`${SEGMENT_BTN_BASE} px-2.5 py-2 ${
                    controlMode === 'bot' ? SEGMENT_ACTIVE : SEGMENT_IDLE
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight sm:text-sm">
                    vs Smart Bot
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8B92A0]">
                    AI counter
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={controlMode === 'solo'}
                  onClick={() => handleSelectControlMode('solo')}
                  className={`${SEGMENT_BTN_BASE} px-2.5 py-2 ${
                    controlMode === 'solo' ? SEGMENT_ACTIVE : SEGMENT_IDLE
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight sm:text-sm">
                    Solo Sandbox
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8B92A0]">
                    Both sides
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={controlMode === 'versus'}
                  onClick={() => handleSelectControlMode('versus')}
                  className={`${SEGMENT_BTN_BASE} px-2.5 py-2 ${
                    controlMode === 'versus' ? SEGMENT_ACTIVE : SEGMENT_IDLE
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight sm:text-sm">
                    2-Captain Live
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8B92A0]">
                    Invite Red
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Bot Settings Strip */}
          {controlMode === 'bot' && (
            <div className="grid grid-cols-1 gap-4 rounded-[4px] border border-white/[0.08] bg-[#0B0D11] p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[#B4BAC6]">
                  Your Side
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={humanSide === 'blue'}
                    onClick={() => handleSelectSide('blue')}
                    className={`min-h-[38px] rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      humanSide === 'blue'
                        ? 'border-[#2E7CF6] bg-[#2E7CF6]/18 text-[#7BB2FF]'
                        : 'border-white/[0.09] bg-[#12141A] text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    Play Blue (1st)
                  </button>
                  <button
                    type="button"
                    aria-pressed={humanSide === 'red'}
                    onClick={() => handleSelectSide('red')}
                    className={`min-h-[38px] rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      humanSide === 'red'
                        ? 'border-[#E5484D] bg-[#E5484D]/18 text-[#FF8A8E]'
                        : 'border-white/[0.09] bg-[#12141A] text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    Play Red (2nd)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-[#B4BAC6]">
                    Bot Difficulty
                  </span>
                  {aiBotEnabled && (
                    <span className="rounded-[2px] border border-[#E5A93C]/40 bg-[#E5A93C]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F2C05E]">
                      Gemini AI Active
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={botDifficulty === 'pro'}
                    onClick={() => setBotDifficulty('pro')}
                    className={`min-h-[38px] rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      botDifficulty === 'pro'
                        ? 'border-[#E5A93C] bg-[#E5A93C]/18 text-[#F2C05E]'
                        : 'border-white/[0.09] bg-[#12141A] text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    Pro Bot (Optimal)
                  </button>
                  <button
                    type="button"
                    aria-pressed={botDifficulty === 'normal'}
                    onClick={() => setBotDifficulty('normal')}
                    className={`min-h-[38px] rounded-[3px] border py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
                      botDifficulty === 'normal'
                        ? 'border-[#2E7CF6] bg-[#2E7CF6]/18 text-[#7BB2FF]'
                        : 'border-white/[0.09] bg-[#12141A] text-[#B4BAC6] hover:text-[#F4F6FA]'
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
              <label
                htmlFor="blue-team-name"
                className="flex items-center justify-between gap-1.5 text-xs font-semibold text-[#7BB2FF]"
              >
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[1px] bg-[#2E7CF6]" />
                  Blue Team Name
                </span>
                {controlMode === 'bot' && (
                  <span className="font-mono text-[10px] uppercase text-[#8B92A0]">
                    {humanSide === 'blue' ? '(You)' : '(Bot)'}
                  </span>
                )}
              </label>
              <input
                id="blue-team-name"
                type="text"
                maxLength={32}
                value={blueTeamName}
                onChange={(e) => setBlueTeamName(e.target.value)}
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#2E7CF6] focus:outline-none"
                placeholder="Blue Squad"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="red-team-name"
                className="flex items-center justify-between gap-1.5 text-xs font-semibold text-[#FF8A8E]"
              >
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[1px] bg-[#E5484D]" />
                  Red Team Name
                </span>
                {controlMode === 'bot' && (
                  <span className="font-mono text-[10px] uppercase text-[#8B92A0]">
                    {humanSide === 'red' ? '(You)' : '(Bot)'}
                  </span>
                )}
              </label>
              <input
                id="red-team-name"
                type="text"
                maxLength={32}
                value={redTeamName}
                onChange={(e) => setRedTeamName(e.target.value)}
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#E5484D] focus:outline-none"
                placeholder="Red Squad"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#B4BAC6]">
                Turn Timer
              </span>
              <div className={`${SEGMENT_TRACK} grid-cols-1 sm:grid-cols-3`}>
                {[30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={turnSeconds === sec}
                    onClick={() => setTurnSeconds(sec)}
                    className={`rounded-[3px] py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors duration-150 active:scale-[0.98] ${
                      turnSeconds === sec
                        ? 'bg-[#1A1E27] text-[#F2C05E] ring-1 ring-[#E5A93C]/70'
                        : 'text-[#B4BAC6] hover:bg-[#12141A] hover:text-[#F4F6FA]'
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
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#2E7CF6] px-6 py-2.5 text-sm font-bold uppercase tracking-wider text-white transition-all duration-150 hover:bg-[#3B87FF] active:scale-[0.98] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            {creating ? 'Creating Arena...' : 'Launch Draft Room'}
          </button>
        </form>

        {/* Right Rail: Spectate + Live Protocol Note */}
        <div className="flex flex-col divide-y divide-white/[0.09] lg:col-span-4">
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-white/[0.09] pb-3.5">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F4F6FA]">
                  Spectate Room
                </h2>
                <p className="text-xs text-[#B4BAC6]">
                  Enter a 6-character code to watch live.
                </p>
              </div>
              <Users className="h-4 w-4 text-[#FF8A8E]" aria-hidden="true" />
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-2.5">
              <label htmlFor="spectate-room-code" className="sr-only">
                Room Code
              </label>
              <input
                id="spectate-room-code"
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. ML7K2P"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] px-4 py-2.5 text-center font-mono text-lg font-bold uppercase tracking-[0.22em] text-[#F4F6FA] placeholder:tracking-normal placeholder:text-[#8B92A0] focus:border-[#E5A93C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-[4px] border border-white/[0.12] bg-[#1A1E27] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.24] active:scale-[0.98] disabled:opacity-50"
              >
                Join as Spectator
              </button>
            </form>
          </div>

          <div className="flex-1 space-y-3 p-5 sm:p-6">
            <h3 className="font-display text-base font-bold uppercase tracking-wide text-[#F4F6FA]">
              2-Captain Match Protocol
            </h3>
            <p className="text-xs leading-relaxed text-[#B4BAC6]">
              Creating a <strong className="text-[#F4F6FA]">2-Captain Live</strong> room issues signed links for Blue Captain, Red Captain, and Spectators. Both captains ready up before the server starts authoritative turn countdowns.
            </p>
            <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3 text-xs">
              <div>
                <p className="text-[#8B92A0]">Catalog</p>
                <p className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
                  {HEROES.length} Heroes
                </p>
              </div>
              <div>
                <p className="text-[#8B92A0]">Scope</p>
                <p className="font-mono font-semibold text-[#E5A93C]">
                  {META_SNAPSHOT_INFO.rankScope}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Match Log Table: Recent Completed Drafts */}
      <section className="broadcast-panel overflow-hidden rounded-[6px]">
        <div className="flex items-center justify-between border-b border-white/[0.09] px-5 py-3.5">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F4F6FA]">
            Recent Completed Drafts
          </h2>
          <Link
            href="/heroes"
            className="text-xs font-medium text-[#7BB2FF] transition-colors duration-150 hover:text-[#A3CAFF] hover:underline"
          >
            Browse {HEROES.length} Heroes Meta
          </Link>
        </div>

        {loadingRecent ? (
          <LobbyRecentSkeleton />
        ) : recentDrafts.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#B4BAC6]">
            No completed drafts yet. Launch a{' '}
            <strong className="text-[#F4F6FA]">Solo Sandbox</strong> or{' '}
            <strong className="text-[#F4F6FA]">vs Smart Bot</strong> room above to record your first draft.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {recentDrafts.map((draft) => (
              <Link
                key={draft.code}
                href={`/draft/${draft.code}`}
                className="group flex flex-col gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-[#1A1E27] md:flex-row md:items-center md:justify-between"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-[3px] border border-white/[0.1] bg-[#0B0D11] px-2 py-0.5 font-mono text-xs font-semibold text-[#E5A93C] tabular-nums">
                    #{draft.code}
                  </span>
                  <div className="flex items-center gap-2 font-display text-base font-bold">
                    <span className="text-[#7BB2FF]">{draft.blueTeamName}</span>
                    <span className="font-sans text-xs font-normal text-[#8B92A0]">
                      vs
                    </span>
                    <span className="text-[#FF8A8E]">{draft.redTeamName}</span>
                  </div>
                  <span className="font-mono text-[11px] uppercase text-[#8B92A0]">
                    {draft.mode === 'tournament_10ban' ? '10-BAN' : '6-BAN'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:gap-4 md:justify-end">
                  <div className="flex items-center gap-1">
                    {draft.bluePicks.map((id, i) => {
                      const hero = getHeroById(id);
                      return hero ? (
                        <HeroBadge key={`b-${i}`} hero={hero} size="xs" />
                      ) : null;
                    })}
                  </div>
                  <span className="font-mono text-[10px] text-[#8B92A0]">/</span>
                  <div className="flex items-center gap-1">
                    {draft.redPicks.map((id, i) => {
                      const hero = getHeroById(id);
                      return hero ? (
                        <HeroBadge key={`r-${i}`} hero={hero} size="xs" />
                      ) : null;
                    })}
                  </div>
                  <ArrowUpRight
                    className="hidden h-4 w-4 text-[#8B92A0] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F4F6FA] sm:block"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
