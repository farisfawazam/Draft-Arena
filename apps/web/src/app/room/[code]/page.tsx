'use client';

import {
  ALL_LANES,
  analyzeDraft,
  getCurrentStep,
  getHeroById,
  getUnavailableHeroIds,
  HEROES,
  searchHeroes,
  type ClientRole,
  type DraftAnalysisReport,
  type DraftRoomState,
  type Hero,
  type HeroRole,
  type Lane,
} from '@draft-arena/shared';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  ExternalLink,
  Lock,
  Play,
  RotateCcw,
  Search,
  Share2,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { DraftAnalysisPanel } from '@/components/DraftAnalysisPanel';
import { DraftSlotColumn } from '@/components/DraftSlotColumn';
import { HeroBadge } from '@/components/HeroBadge';
import { RecommendationStrip } from '@/components/RecommendationStrip';
import { fetchHeroesSnapshot, getRoom } from '@/lib/api';
import { createDraftSocket, type TypedDraftSocket } from '@/lib/socket';
import {
  isSoundMuted,
  playBanSound,
  playDraftCompleteSound,
  playLockSound,
  playTickSound,
  setSoundMuted,
} from '@/lib/soundEffects';

const ROLES: (HeroRole | 'ALL')[] = [
  'ALL',
  'Tank',
  'Fighter',
  'Assassin',
  'Mage',
  'Marksman',
  'Support',
];

interface StoredTokens {
  blueToken?: string;
  redToken?: string;
  soloToken?: string;
}

function LiveDraftArenaInner() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = (params.code ?? '').toUpperCase();

  const [room, setRoom] = useState<DraftRoomState | null>(null);
  const [analysis, setAnalysis] = useState<DraftAnalysisReport | null>(null);
  const [role, setRole] = useState<ClientRole>('spectator');
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(null);
  const [liveHover, setLiveHover] = useState<{
    heroId: string | null;
    side: 'blue' | 'red';
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [catalogHeroes, setCatalogHeroes] = useState<Hero[]>(HEROES);
  const [query, setQuery] = useState('');
  const [laneFilter, setLaneFilter] = useState<Lane | 'ALL'>('ALL');
  const [roleFilter, setRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<'meta' | 'name'>('meta');

  const [shareOpen, setShareOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [storedTokens, setStoredTokens] = useState<StoredTokens>({});
  const [muted, setMuted] = useState(false);

  const socketRef = useRef<TypedDraftSocket | null>(null);
  const prevActionCountRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number>(0);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  // Resolve token from URL or sessionStorage
  useEffect(() => {
    if (!code || typeof window === 'undefined') return;

    const urlToken = searchParams.get('token') ?? undefined;
    const urlRole = searchParams.get('role') ?? undefined;

    const savedTokensRaw = sessionStorage.getItem(`draftarena:${code}:tokens`);
    if (savedTokensRaw) {
      try {
        setStoredTokens(JSON.parse(savedTokensRaw) as StoredTokens);
      } catch {
        // ignore invalid storage
      }
    }

    let resolvedToken = urlToken;
    if (urlToken) {
      sessionStorage.setItem(`draftarena:${code}:myToken`, urlToken);
    } else if (urlRole === 'spectator') {
      resolvedToken = 'spectator';
    } else {
      resolvedToken =
        sessionStorage.getItem(`draftarena:${code}:myToken`) ?? undefined;
    }

    // Hydrate live hero catalog (e.g. newly auto-synced patches)
    fetchHeroesSnapshot()
      .then((res) => setCatalogHeroes(res.heroes))
      .catch(() => {
        // Keep bundled catalog if request fails
      });

    // Fetch initial REST snapshot first
    getRoom(code)
      .then((res) => {
        setRoom(res.room);
        setAnalysis(res.analysis);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Room not found.');
        setLoading(false);
      });

    // Connect Socket.IO
    const socket = createDraftSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { code, token: resolvedToken });
    });

    socket.on('room:joined', (payload) => {
      setRoom(payload.room);
      setAnalysis(payload.analysis);
      setRole(payload.role);
      setSpectatorCount(payload.spectatorCount);
      setError(null);
      setLoading(false);
    });

    socket.on('room:state', (payload) => {
      setRoom(payload.room);
      setAnalysis(payload.analysis);
      setSpectatorCount(payload.spectatorCount);
      setLiveHover(null);
      setSelectedHeroId(null);
    });

    socket.on('room:hover', (payload) => {
      setLiveHover(payload);
    });

    socket.on('room:error', (payload) => {
      setError(payload.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [code, searchParams]);

  // Smooth countdown timer synchronized with server stepDeadlineAt
  useEffect(() => {
    if (!room || room.status !== 'active' || !room.stepDeadlineAt) {
      setSecondsLeft(0);
      return;
    }

    const update = () => {
      const diff = new Date(room.stepDeadlineAt!).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(diff / 1000)));
    };

    update();
    const id = setInterval(update, 150);
    return () => clearInterval(id);
  }, [room?.status, room?.stepDeadlineAt]);

  // Trigger Web Audio SFX on new draft actions, 5s countdown ticks, and completion
  useEffect(() => {
    if (!room) return;
    const count = room.actions.length;
    if (prevActionCountRef.current !== null && count > prevActionCountRef.current) {
      const latest = room.actions[count - 1];
      if (latest?.type === 'ban') playBanSound();
      else if (latest?.type === 'pick') playLockSound();
    }
    prevActionCountRef.current = count;

    if (
      prevStatusRef.current === 'active' &&
      room.status === 'completed'
    ) {
      playDraftCompleteSound();
    }
    prevStatusRef.current = room.status;
  }, [room]);

  useEffect(() => {
    if (room?.status === 'active' && secondsLeft > 0 && secondsLeft <= 5) {
      if (lastTickSecRef.current !== secondsLeft) {
        lastTickSecRef.current = secondsLeft;
        playTickSound();
      }
    } else {
      lastTickSecRef.current = 0;
    }
  }, [room?.status, secondsLeft]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  }

  const currentStep = useMemo(() => (room ? getCurrentStep(room) : null), [room]);
  const unavailableIds = useMemo(
    () => (room ? getUnavailableHeroIds(room) : new Set<string>()),
    [room],
  );
  const filteredHeroes = useMemo(
    () =>
      searchHeroes({
        q: query,
        lane: laneFilter,
        role: roleFilter,
        sortBy,
        sourceHeroes: catalogHeroes,
      }),
    [query, laneFilter, roleFilter, sortBy, catalogHeroes],
  );

  const canAct = useMemo(() => {
    if (!room || room.status !== 'active' || !currentStep) return false;
    if (role === 'solo') return true;
    return role === currentStep.side;
  }, [room, currentStep, role]);

  const activeReport = useMemo(
    () => analysis ?? (room ? analyzeDraft(room) : null),
    [analysis, room],
  );

  function handleSelectHero(heroId: string) {
    if (!canAct || unavailableIds.has(heroId)) return;
    setSelectedHeroId(heroId);
    socketRef.current?.emit('room:hover', { code, heroId });
  }

  function handleLockIn() {
    if (!canAct || !selectedHeroId) return;
    socketRef.current?.emit('room:lock', { code, heroId: selectedHeroId });
  }

  function handleReadyUp() {
    socketRef.current?.emit('room:ready', { code });
  }

  function handleRematch() {
    socketRef.current?.emit('room:rematch', { code });
  }

  async function copyLink(key: string, url: string) {
    if (typeof navigator === 'undefined') return;
    await navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  if (loading) {
    return (
      <div className="esports-panel rounded-2xl p-12 text-center text-slate-300">
        Connecting to Draft Arena #{code}...
      </div>
    );
  }

  if (!room || !activeReport) {
    return (
      <div className="esports-panel mx-auto max-w-lg rounded-2xl p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">
          Room Not Found
        </h1>
        <p className="text-sm text-slate-400">
          {error ?? `Draft room #${code} does not exist or has expired.`}
        </p>
        <Link
          href="/"
          className="inline-flex items-center rounded-lg bg-blueTeam px-4 py-2 text-sm font-semibold text-white"
        >
          Return to Lobby
        </Link>
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const spectatorLink = `${origin}/room/${room.code}?role=spectator`;
  const blueLink = storedTokens.blueToken
    ? `${origin}/room/${room.code}?role=blue&token=${storedTokens.blueToken}`
    : null;
  const redLink = storedTokens.redToken
    ? `${origin}/room/${room.code}?role=red&token=${storedTokens.redToken}`
    : null;

  const timerPct =
    room.status === 'active'
      ? Math.min(100, Math.round((secondsLeft / room.turnSeconds) * 100))
      : 0;

  const selectedHero = getHeroById(selectedHeroId);

  return (
    <div className="space-y-5">
      {/* In-Game MLBB Broadcast Header + Ban Stage */}
      <section className="esports-panel rounded-2xl p-4 space-y-3">
        {/* Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderline pb-2.5">
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-borderline bg-obsidian px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-goldAccent">
              #{room.code}
            </span>
            <span className="rounded-md border border-borderline bg-obsidian px-2.5 py-1 font-mono text-[11px] uppercase text-slate-300">
              {room.mode === 'tournament_10ban' ? 'MPL 10-BAN' : 'RANKED 6-BAN'}
            </span>
            <span className="rounded-md border border-blueGlow/30 bg-blueTeam/10 px-2.5 py-1 font-mono text-[11px] uppercase text-blueGlow">
              Role: {role}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
              className="inline-flex items-center gap-1 rounded-md border border-borderline bg-obsidian px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-slate-500"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-goldAccent" />
              )}
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-borderline bg-obsidian px-2.5 py-1 font-mono text-xs text-slate-300">
              <Eye className="h-3.5 w-3.5 text-slate-400" />
              {spectatorCount}
            </span>
            <button
              type="button"
              onClick={() => setShareOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-elevated px-3 py-1.5 text-xs font-semibold text-white hover:border-slate-500"
            >
              <Share2 className="h-3.5 w-3.5 text-blueGlow" />
              Share Links
            </button>
          </div>
        </div>

        {/* 3-Zone MLBB Ban & Turn Stage */}
        <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
          {/* Blue Bans */}
          <div className="flex flex-col gap-1.5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-blueGlow">
                {room.blueTeamName} Bans
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {room.blueBans.filter(Boolean).length}/{room.blueBans.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {room.blueBans.map((heroId, idx) => {
                const hero = getHeroById(heroId);
                const isActiveBan =
                  currentStep?.side === 'blue' &&
                  currentStep.type === 'ban' &&
                  currentStep.slotIndex === idx;
                const ghost =
                  isActiveBan && !hero && liveHover?.side === 'blue'
                    ? getHeroById(liveHover.heroId)
                    : undefined;

                return (
                  <div
                    key={`top-blue-ban-${idx}`}
                    title={hero ? `Banned: ${hero.name}` : `Blue Ban ${idx + 1}`}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border transition ${
                      isActiveBan
                        ? 'border-goldAccent bg-goldAccent/15 ring-1 ring-goldAccent/60 animate-pulse'
                        : 'border-borderline bg-obsidian/80'
                    }`}
                  >
                    {hero ? (
                      <HeroBadge hero={hero} size="sm" banned priority />
                    ) : ghost ? (
                      <div className="opacity-70">
                        <HeroBadge hero={ghost} size="sm" priority />
                      </div>
                    ) : (
                      <Ban className="h-3.5 w-3.5 text-slate-600" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Hexagonal Timer & Turn Direction */}
          <div className="flex flex-col items-center justify-center gap-1.5 lg:col-span-4">
            {room.status === 'active' && currentStep ? (
              <div className="flex items-center gap-3">
                <span
                  className={`font-display text-sm font-bold uppercase tracking-wider ${
                    currentStep.side === 'blue' ? 'text-blueGlow' : 'text-slate-600'
                  }`}
                >
                  ◄ BLUE
                </span>
                <div
                  className={`min-w-[74px] rounded-xl border-2 px-3.5 py-1 text-center font-mono text-2xl font-bold shadow-lg ${
                    secondsLeft <= 7
                      ? 'border-red-500 bg-red-500/20 text-red-300 animate-pulse'
                      : 'border-goldAccent bg-obsidian text-goldAccent'
                  }`}
                >
                  {secondsLeft}s
                </div>
                <span
                  className={`font-display text-sm font-bold uppercase tracking-wider ${
                    currentStep.side === 'red' ? 'text-redGlow' : 'text-slate-600'
                  }`}
                >
                  RED ►
                </span>
              </div>
            ) : room.status === 'waiting' ? (
              <span className="font-display text-lg font-bold uppercase tracking-wider text-goldAccent">
                Waiting for Start
              </span>
            ) : (
              <span className="font-display text-lg font-bold uppercase tracking-wider text-emerald-400">
                Draft Completed
              </span>
            )}

            {room.status === 'active' && currentStep && (
              <div className="flex items-center gap-2">
                <span className="rounded bg-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                  {currentStep.phaseLabel}
                </span>
                <span
                  className={`font-display text-xs font-bold uppercase tracking-wider ${
                    currentStep.side === 'blue' ? 'text-blueGlow' : 'text-redGlow'
                  }`}
                >
                  {currentStep.side === 'blue'
                    ? room.blueTeamName
                    : room.redTeamName}{' '}
                  {currentStep.type}
                </span>
              </div>
            )}
          </div>

          {/* Red Bans */}
          <div className="flex flex-col gap-1.5 lg:col-span-4 lg:items-end">
            <div className="flex w-full items-center justify-between lg:flex-row-reverse">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-redGlow">
                {room.redTeamName} Bans
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {room.redBans.filter(Boolean).length}/{room.redBans.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5 lg:flex-row-reverse">
              {room.redBans.map((heroId, idx) => {
                const hero = getHeroById(heroId);
                const isActiveBan =
                  currentStep?.side === 'red' &&
                  currentStep.type === 'ban' &&
                  currentStep.slotIndex === idx;
                const ghost =
                  isActiveBan && !hero && liveHover?.side === 'red'
                    ? getHeroById(liveHover.heroId)
                    : undefined;

                return (
                  <div
                    key={`top-red-ban-${idx}`}
                    title={hero ? `Banned: ${hero.name}` : `Red Ban ${idx + 1}`}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border transition ${
                      isActiveBan
                        ? 'border-goldAccent bg-goldAccent/15 ring-1 ring-goldAccent/60 animate-pulse'
                        : 'border-borderline bg-obsidian/80'
                    }`}
                  >
                    {hero ? (
                      <HeroBadge hero={hero} size="sm" banned priority />
                    ) : ghost ? (
                      <div className="opacity-70">
                        <HeroBadge hero={ghost} size="sm" priority />
                      </div>
                    ) : (
                      <Ban className="h-3.5 w-3.5 text-slate-600" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Countdown Progress Bar */}
        {room.status === 'active' && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian">
            <div
              className={`h-full transition-all duration-150 ${
                currentStep?.side === 'blue' ? 'bg-blueGlow' : 'bg-redGlow'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}

        {/* Share Links Drawer */}
        {shareOpen && (
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-borderline bg-obsidian/90 p-3 sm:grid-cols-3">
            {blueLink && (
              <button
                type="button"
                onClick={() => void copyLink('blue', blueLink)}
                className="flex items-center justify-between rounded-lg border border-blueTeam/40 bg-blueTeam/10 px-3 py-2 text-xs text-blueGlow hover:bg-blueTeam/20"
              >
                <span>Copy Blue Captain Link</span>
                {copiedKey === 'blue' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            {redLink && (
              <button
                type="button"
                onClick={() => void copyLink('red', redLink)}
                className="flex items-center justify-between rounded-lg border border-redTeam/40 bg-redTeam/10 px-3 py-2 text-xs text-redGlow hover:bg-redTeam/20"
              >
                <span>Copy Red Captain Link</span>
                {copiedKey === 'red' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => void copyLink('spec', spectatorLink)}
              className="flex items-center justify-between rounded-lg border border-borderline bg-elevated px-3 py-2 text-xs text-slate-200 hover:border-slate-500"
            >
              <span>Copy Spectator Link</span>
              {copiedKey === 'spec' ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}
      </section>

      {/* Ready-Up or Completed Banner */}
      {room.status === 'waiting' && (
        <div className="esports-panel flex flex-col items-center justify-between gap-4 rounded-xl border-goldAccent/40 bg-goldAccent/5 p-4 sm:flex-row">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold uppercase text-white">
              {room.controlMode === 'bot'
                ? `Ready to Face DraftBot (${room.botDifficulty === 'normal' ? 'Normal' : 'Pro'})`
                : room.controlMode === 'solo'
                  ? 'Solo Sandbox Ready to Launch'
                  : 'Waiting for Both Captains to Ready Up'}
            </h3>
            <p className="text-xs text-slate-300">
              {room.controlMode === 'bot'
                ? 'You play against the AI DraftBot which bans S+ threats and counter-picks automatically.'
                : room.controlMode === 'solo'
                  ? 'You control both Blue and Red sides. Click Start Draft to begin the timer.'
                  : 'Share the Red Captain invite link above, then both captains click Ready Up.'}
            </p>
          </div>

          {role !== 'spectator' && (
            <button
              type="button"
              onClick={handleReadyUp}
              disabled={
                (role === 'blue' && room.blueReady) ||
                (role === 'red' && room.redReady)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-goldAccent px-5 py-2.5 font-display text-base font-bold uppercase tracking-wider text-obsidian transition hover:brightness-110 disabled:opacity-50"
            >
              {room.controlMode === 'solo' || room.controlMode === 'bot' ? (
                <>
                  <Play className="h-4 w-4 fill-current" /> Start Draft
                </>
              ) : (role === 'blue' && room.blueReady) ||
                (role === 'red' && room.redReady) ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Ready Confirmed
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Ready Up (
                  {role.toUpperCase()})
                </>
              )}
            </button>
          )}
        </div>
      )}

      {room.status === 'completed' && (
        <div className="esports-panel flex flex-col items-center justify-between gap-4 rounded-xl border-emerald-500/40 bg-emerald-500/10 p-4 sm:flex-row">
          <div>
            <h3 className="font-display text-xl font-bold uppercase text-emerald-300">
              Draft Locked & Saved
            </h3>
            <p className="text-xs text-slate-300">
              Review the full counter breakdown below or share the permanent
              match summary link.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/draft/${room.code}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-obsidian hover:brightness-110"
            >
              <ExternalLink className="h-4 w-4" />
              View Shareable Draft Summary
            </Link>
            {role !== 'spectator' && (
              <button
                type="button"
                onClick={handleRematch}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-elevated px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-white hover:border-slate-500"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3-Column Draft Arena */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Blue Column */}
        <div className="xl:col-span-3">
          <DraftSlotColumn
            side="blue"
            teamName={room.blueTeamName}
            ready={room.blueReady}
            picks={room.bluePicks}
            currentStep={currentStep}
            hoveredHeroId={
              liveHover?.side === 'blue' ? liveHover.heroId : null
            }
            isRoomWaiting={room.status === 'waiting'}
            isBot={room.controlMode === 'bot' && room.botSide === 'blue'}
          />
        </div>

        {/* Center Hero Pool */}
        <div className="esports-panel flex flex-col gap-3 rounded-xl p-4 xl:col-span-6">
          {/* Smart Recommendation Strip */}
          {room.status === 'active' && currentStep && (
            <RecommendationStrip
              recommendations={activeReport.nextRecommendations}
              activeSide={currentStep.side}
              actionType={currentStep.type}
              canAct={canAct}
              selectedHeroId={selectedHeroId}
              onSelectHero={handleSelectHero}
            />
          )}

          {/* Filters */}
          <div className="flex flex-col gap-2.5 border-b border-borderline pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search hero..."
                  className="w-full rounded-lg border border-borderline bg-obsidian py-1.5 pl-9 pr-3 text-sm text-white focus:border-blueGlow focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {(['ALL', ...ALL_LANES] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLaneFilter(l)}
                    className={`rounded px-2 py-1 font-mono text-[11px] transition ${
                      laneFilter === l
                        ? 'bg-blueTeam text-white'
                        : 'bg-obsidian text-slate-400 hover:text-white'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] transition ${
                      roleFilter === r
                        ? 'border border-goldAccent/50 bg-goldAccent/15 text-goldAccent'
                        : 'bg-obsidian/70 text-slate-400 hover:text-white'
                    }`}
                  >
                    {r === 'ALL' ? 'All Roles' : r}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded bg-obsidian p-0.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setSortBy('meta')}
                  className={`rounded px-2 py-0.5 transition ${
                    sortBy === 'meta'
                      ? 'bg-elevated text-goldAccent'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Meta
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('name')}
                  className={`rounded px-2 py-0.5 transition ${
                    sortBy === 'name'
                      ? 'bg-elevated text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  A–Z
                </button>
              </div>
            </div>
          </div>

          {/* Hero Grid */}
          <div className="grid max-h-[420px] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-5 md:grid-cols-6">
            {filteredHeroes.map((hero) => {
              const isUnavailable = unavailableIds.has(hero.id);
              const isSelected = selectedHeroId === hero.id;
              const isHoveredByEnemy =
                !isSelected && liveHover?.heroId === hero.id;

              return (
                <button
                  key={hero.id}
                  type="button"
                  disabled={!canAct || isUnavailable}
                  onClick={() => handleSelectHero(hero.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border p-2 transition ${
                    isSelected
                      ? 'border-goldAccent bg-goldAccent/15'
                      : isHoveredByEnemy
                        ? 'border-sky-400/60 bg-sky-500/10'
                        : isUnavailable
                          ? 'border-borderline/40 bg-obsidian/30 cursor-not-allowed'
                          : 'border-borderline bg-obsidian/70 hover:border-slate-500'
                  }`}
                >
                  <HeroBadge
                    hero={hero}
                    size="md"
                    disabled={isUnavailable}
                    selected={isSelected}
                    showTier
                  />
                  <span className="w-full truncate text-center font-display text-xs font-semibold text-slate-200">
                    {hero.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Lock-In Action Bar */}
          <div className="mt-auto flex flex-col items-center justify-between gap-3 rounded-xl border border-borderline bg-obsidian/80 p-3 sm:flex-row">
            <div className="flex items-center gap-3">
              {selectedHero ? (
                <>
                  <HeroBadge hero={selectedHero} size="sm" selected priority />
                  <div>
                    <p className="font-display text-base font-bold text-white">
                      {selectedHero.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {selectedHero.lanes.join(' / ')} •{' '}
                      {selectedHero.primaryRole}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  {room.status !== 'active'
                    ? 'Draft is not currently active.'
                    : canAct
                      ? `Select a hero to ${currentStep?.type ?? 'lock'}.`
                      : room.controlMode === 'bot' &&
                          currentStep?.side === room.botSide
                        ? 'DraftBot is analyzing counters & thinking...'
                        : `Waiting for ${currentStep?.side.toUpperCase()} captain...`}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={!canAct || !selectedHeroId}
              onClick={handleLockIn}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-2.5 font-display text-base font-bold uppercase tracking-wider transition sm:w-auto ${
                currentStep?.type === 'ban'
                  ? 'bg-redTeam text-white hover:brightness-110 disabled:bg-slate-800 disabled:text-slate-500'
                  : 'bg-goldAccent text-obsidian hover:brightness-110 disabled:bg-slate-800 disabled:text-slate-500'
              }`}
            >
              {currentStep?.type === 'ban' ? (
                <>
                  <Ban className="h-4 w-4" /> Lock In Ban
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" /> Lock In Pick
                </>
              )}
            </button>
          </div>
        </div>

        {/* Red Column */}
        <div className="xl:col-span-3">
          <DraftSlotColumn
            side="red"
            teamName={room.redTeamName}
            ready={room.redReady}
            picks={room.redPicks}
            currentStep={currentStep}
            hoveredHeroId={liveHover?.side === 'red' ? liveHover.heroId : null}
            isRoomWaiting={room.status === 'waiting'}
            isBot={room.controlMode === 'bot' && room.botSide === 'red'}
          />
        </div>
      </div>

      {/* Live Counter & Composition Analysis */}
      <DraftAnalysisPanel
        analysis={activeReport}
        blueTeamName={room.blueTeamName}
        redTeamName={room.redTeamName}
      />

      {/* Action Timeline Log */}
      {room.actions.length > 0 && (
        <section className="esports-panel rounded-xl p-4">
          <div className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-slate-300">
            <Swords className="h-4 w-4 text-blueGlow" />
            Draft Action Timeline
          </div>
          <div className="flex flex-wrap gap-2">
            {room.actions.map((act) => {
              const hero = getHeroById(act.heroId);
              return (
                <div
                  key={act.stepIndex}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${
                    act.side === 'blue'
                      ? 'border-blueTeam/30 bg-blueTeam/10 text-blueGlow'
                      : 'border-redTeam/30 bg-redTeam/10 text-redGlow'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-75">
                    #{act.stepIndex + 1}
                  </span>
                  <span className="font-semibold uppercase">{act.type}:</span>
                  <span className="text-white">
                    {hero ? hero.name : 'Skipped'}
                  </span>
                  {act.isAuto && (
                    <span className="font-mono text-[9px] text-goldAccent">
                      (AUTO)
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default function LiveDraftRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="esports-panel rounded-2xl p-12 text-center text-slate-300">
          Loading Draft Arena...
        </div>
      }
    >
      <LiveDraftArenaInner />
    </Suspense>
  );
}
