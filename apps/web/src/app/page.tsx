'use client';

import {
  getHeroById,
  HEROES,
  type BotDifficulty,
  type DraftMode,
  type DraftRoomState,
  type RoomControlMode,
  type Side,
} from '@draft-arena/shared';
import {
  ArrowRight,
  Clock,
  Play,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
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
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="esports-panel relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-blueGlow/30 bg-blueTeam/10 px-3 py-1 font-mono text-xs text-blueGlow">
            <Sparkles className="h-3.5 w-3.5" />
            Real-Time MLBB 5v5 Draft Simulator & Counter Engine
          </div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-white sm:text-5xl">
            MASTER THE BAN & PICK PHASE{' '}
            <span className="text-goldAccent">BEFORE THE MATCH BEGINS.</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            Simulate authentic MPL Tournament 10-Ban or Ranked 6-Ban drafts with
            server-synchronized turn timers, two-captain WebSocket rooms,
            spectator links, and live counter-pick & composition scoring.
          </p>
        </div>
      </section>

      {/* Main Grid: Create Room + Join Room */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create Draft Room */}
        <form
          onSubmit={handleCreateRoom}
          className="esports-panel rounded-2xl p-6 lg:col-span-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-borderline pb-3">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Create Draft Room
              </h2>
              <p className="text-xs text-slate-400">
                Configure draft format, control mode, and turn countdown timer.
              </p>
            </div>
            <Shield className="h-5 w-5 text-blueGlow" />
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}

          {/* Mode Selection */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Draft Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('tournament_10ban')}
                  className={`rounded-lg border p-3 text-left transition ${
                    mode === 'tournament_10ban'
                      ? 'border-goldAccent bg-goldAccent/10 text-white'
                      : 'border-borderline bg-obsidian/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-display text-sm font-bold">
                    Tournament 10-Ban
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Authentic MPL 20-step
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('ranked_6ban')}
                  className={`rounded-lg border p-3 text-left transition ${
                    mode === 'ranked_6ban'
                      ? 'border-goldAccent bg-goldAccent/10 text-white'
                      : 'border-borderline bg-obsidian/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-display text-sm font-bold">
                    Ranked 6-Ban
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Fast 16-step ranked
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Control Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setControlMode('bot');
                    if (redTeamName === 'RRQ Hoshi') setRedTeamName('DraftBot Pro');
                  }}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    controlMode === 'bot'
                      ? 'border-goldAccent bg-goldAccent/10 text-white'
                      : 'border-borderline bg-obsidian/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-display text-sm font-bold">
                    vs Smart Bot
                  </div>
                  <div className="text-[11px] text-slate-400">
                    AI counter draft
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControlMode('solo');
                    if (redTeamName === 'DraftBot Pro') setRedTeamName('RRQ Hoshi');
                  }}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    controlMode === 'solo'
                      ? 'border-blueGlow bg-blueTeam/15 text-white'
                      : 'border-borderline bg-obsidian/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-display text-sm font-bold">
                    Solo Sandbox
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Control both sides
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControlMode('versus');
                    if (redTeamName === 'DraftBot Pro') setRedTeamName('RRQ Hoshi');
                  }}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    controlMode === 'versus'
                      ? 'border-blueGlow bg-blueTeam/15 text-white'
                      : 'border-borderline bg-obsidian/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-display text-sm font-bold">
                    2-Captain Live
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Invite Red Captain
                  </div>
                </button>
              </div>
            </div>
          </div>

          {controlMode === 'bot' && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-goldAccent/30 bg-goldAccent/5 p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  Your Side
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHumanSide('blue')}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                      humanSide === 'blue'
                        ? 'border-blueGlow bg-blueTeam/20 text-blueGlow'
                        : 'border-borderline bg-obsidian text-slate-400 hover:text-white'
                    }`}
                  >
                    Play Blue (1st)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHumanSide('red')}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                      humanSide === 'red'
                        ? 'border-redGlow bg-redTeam/20 text-redGlow'
                        : 'border-borderline bg-obsidian text-slate-400 hover:text-white'
                    }`}
                  >
                    Play Red (2nd)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  Bot Difficulty
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBotDifficulty('pro')}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                      botDifficulty === 'pro'
                        ? 'border-goldAccent bg-goldAccent/20 text-goldAccent'
                        : 'border-borderline bg-obsidian text-slate-400 hover:text-white'
                    }`}
                  >
                    Pro Bot (Optimal)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBotDifficulty('normal')}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                      botDifficulty === 'normal'
                        ? 'border-blueGlow bg-blueTeam/20 text-blueGlow'
                        : 'border-borderline bg-obsidian text-slate-400 hover:text-white'
                    }`}
                  >
                    Normal Bot
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Team Names & Timer */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="font-mono text-xs uppercase tracking-wider text-blueGlow">
                Blue Team Name
              </label>
              <input
                type="text"
                maxLength={32}
                value={blueTeamName}
                onChange={(e) => setBlueTeamName(e.target.value)}
                className="w-full rounded-lg border border-borderline bg-obsidian px-3 py-2 text-sm text-white focus:border-blueGlow focus:outline-none"
                placeholder="Blue Squad"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-xs uppercase tracking-wider text-redGlow">
                Red Team Name
              </label>
              <input
                type="text"
                maxLength={32}
                value={redTeamName}
                onChange={(e) => setRedTeamName(e.target.value)}
                className="w-full rounded-lg border border-borderline bg-obsidian px-3 py-2 text-sm text-white focus:border-redGlow focus:outline-none"
                placeholder="Red Squad"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-slate-400">
                <Clock className="h-3.5 w-3.5" /> Turn Timer
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTurnSeconds(sec)}
                    className={`rounded-lg border py-2 font-mono text-xs font-semibold transition ${
                      turnSeconds === sec
                        ? 'border-goldAccent bg-goldAccent/15 text-goldAccent'
                        : 'border-borderline bg-obsidian text-slate-400 hover:text-white'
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
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blueTeam to-sky-500 px-6 py-3 font-display text-lg font-bold uppercase tracking-wider text-white shadow-lg shadow-blueTeam/25 transition hover:brightness-110 disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            {creating ? 'Creating Arena...' : 'Launch Draft Room'}
          </button>
        </form>

        {/* Join Existing Room */}
        <div className="esports-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-4 space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-borderline pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                  Spectate Room
                </h2>
                <p className="text-xs text-slate-400">
                  Enter a 6-character code to watch live.
                </p>
              </div>
              <Users className="h-5 w-5 text-redGlow" />
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-3">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. ML7K2P"
                className="w-full rounded-lg border border-borderline bg-obsidian px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.25em] text-white uppercase placeholder:tracking-normal placeholder:text-slate-600 focus:border-goldAccent focus:outline-none"
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-borderline bg-elevated px-4 py-2.5 font-display text-base font-bold uppercase tracking-wider text-white transition hover:border-slate-500 disabled:opacity-50"
              >
                Join as Spectator
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-borderline bg-obsidian/60 p-4 text-xs text-slate-400 space-y-1.5">
            <p className="font-semibold text-slate-200">
              How 2-Captain Multiplayer Works
            </p>
            <p>
              Create a <strong>2-Captain Live</strong> room to receive dedicated
              signed invite links for Blue Captain, Red Captain, and Spectators.
              Timers run authoritatively on the server.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Completed Drafts */}
      <section className="esports-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-goldAccent" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
              Recent Completed Drafts
            </h2>
          </div>
          <Link
            href="/heroes"
            className="text-xs font-medium text-blueGlow hover:underline"
          >
            Browse {HEROES.length} Heroes Meta →
          </Link>
        </div>

        {loadingRecent ? (
          <p className="text-sm text-slate-400">Loading recent drafts...</p>
        ) : recentDrafts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-borderline bg-obsidian/40 p-6 text-center text-sm text-slate-400">
            No completed drafts yet. Launch a <strong>Solo Sandbox</strong>{' '}
            room above to complete your first draft!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {recentDrafts.map((draft) => (
              <Link
                key={draft.code}
                href={`/draft/${draft.code}`}
                className="flex flex-col gap-3 rounded-xl border border-borderline bg-obsidian/60 p-4 transition hover:border-slate-600"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-display text-base font-bold">
                    <span className="text-blueGlow">{draft.blueTeamName}</span>
                    <span className="text-xs text-slate-500">vs</span>
                    <span className="text-redGlow">{draft.redTeamName}</span>
                  </div>
                  <span className="rounded bg-elevated px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    #{draft.code}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex -space-x-1">
                    {draft.bluePicks.map((id, i) => {
                      const hero = getHeroById(id);
                      return hero ? (
                        <HeroBadge key={`b-${i}`} hero={hero} size="xs" />
                      ) : null;
                    })}
                  </div>
                  <span className="font-mono text-[10px] uppercase text-slate-500">
                    {draft.mode === 'tournament_10ban' ? '10-BAN' : '6-BAN'}
                  </span>
                  <div className="flex -space-x-1">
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
