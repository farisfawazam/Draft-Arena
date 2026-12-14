'use client';

import {
  ALL_LANES,
  analyzeDraft,
  getCurrentStep,
  getDraftSequence,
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
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DraftAnalysisPanel } from '@/components/DraftAnalysisPanel';
import { DraftSlotColumn } from '@/components/DraftSlotColumn';
import { HeroBadge } from '@/components/HeroBadge';
import { RecommendationStrip } from '@/components/RecommendationStrip';
import { RoomArenaSkeleton } from '@/components/Skeleton';
import { fetchHeroesSnapshot, getHealth, getRoom } from '@/lib/api';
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

function getPhaseShortLabel(label: string): string {
  if (label === 'BAN PHASE') return 'BAN';
  if (label === 'PICK PHASE') return 'PICK';
  return label.replace(' PHASE ', ' ');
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
  const [aiBotEnabled, setAiBotEnabled] = useState(false);

  const socketRef = useRef<TypedDraftSocket | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const prevActionCountRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number>(0);

  useEffect(() => {
    setMuted(isSoundMuted());
    let active = true;
    getHealth()
      .then((h) => {
        if (active) setAiBotEnabled(Boolean(h.aiBotEnabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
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

  const sequence = useMemo(
    () => (room ? getDraftSequence(room.mode) : []),
    [room],
  );
  const currentStep = useMemo(() => (room ? getCurrentStep(room) : null), [room]);
  const nextStep = useMemo(() => {
    if (!room || room.status !== 'active') return null;
    return sequence[room.currentStepIndex + 1] ?? null;
  }, [room, sequence]);

  const phaseOrder = useMemo(() => {
    if (!room) return [];
    return room.mode === 'ranked_6ban'
      ? ['BAN PHASE', 'PICK PHASE']
      : ['BAN PHASE 1', 'PICK PHASE 1', 'BAN PHASE 2', 'PICK PHASE 2'];
  }, [room]);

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

  const hasActiveFilters =
    query.trim().length > 0 || laneFilter !== 'ALL' || roleFilter !== 'ALL';

  const canAct = useMemo(() => {
    if (!room || room.status !== 'active' || !currentStep) return false;
    if (role === 'solo') return true;
    return role === currentStep.side;
  }, [room, currentStep, role]);

  const activeReport = useMemo(
    () => analysis ?? (room ? analyzeDraft(room) : null),
    [analysis, room],
  );

  const handleLockIn = useCallback(() => {
    if (!canAct || !selectedHeroId) return;
    socketRef.current?.emit('room:lock', { code, heroId: selectedHeroId });
  }, [canAct, selectedHeroId, code]);

  // Keyboard productivity: "/" focuses hero search; "Enter" locks selected hero when focus is outside interactive inputs
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      const isTextField =
        tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === '/' && !isTextField && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (
        e.key === 'Enter' &&
        canAct &&
        selectedHeroId &&
        !isTextField &&
        tag !== 'button' &&
        tag !== 'a'
      ) {
        e.preventDefault();
        handleLockIn();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAct, selectedHeroId, handleLockIn]);

  function handleSelectHero(heroId: string) {
    if (!canAct || unavailableIds.has(heroId)) return;
    setSelectedHeroId(heroId);
    socketRef.current?.emit('room:hover', { code, heroId });
  }

  function handleQuickLockHero(heroId: string) {
    if (!canAct || unavailableIds.has(heroId)) return;
    socketRef.current?.emit('room:lock', { code, heroId });
  }

  function handleReadyUp() {
    socketRef.current?.emit('room:ready', { code });
  }

  function handleRematch() {
    socketRef.current?.emit('room:rematch', { code });
  }

  function resetFilters() {
    setQuery('');
    setLaneFilter('ALL');
    setRoleFilter('ALL');
  }

  async function copyLink(key: string, url: string) {
    if (typeof navigator === 'undefined') return;
    await navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  if (loading) {
    return <RoomArenaSkeleton />;
  }

  if (!room || !activeReport) {
    return (
      <div className="broadcast-panel mx-auto max-w-lg space-y-4 rounded-[6px] p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F4F6FA]">
          Room Not Found
        </h1>
        <p className="text-sm text-[#B4BAC6]">
          {error ?? `Draft room #${code} does not exist or has expired.`}
        </p>
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center rounded-[4px] bg-[#2E7CF6] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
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
  const currentPhaseIdx = currentStep
    ? phaseOrder.indexOf(currentStep.phaseLabel)
    : room.status === 'completed'
      ? phaseOrder.length
      : -1;

  return (
    <div className="space-y-4">
      {/* In-Game MLBB Broadcast Header + Ban Stage */}
      <section className="broadcast-panel overflow-hidden rounded-[6px]">
        {/* Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.09] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[3px] border border-white/[0.1] bg-[#0B0D11] px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-[#E5A93C] tabular-nums">
              #{room.code}
            </span>
            <span className="rounded-[3px] border border-white/[0.08] bg-[#0B0D11] px-2 py-0.5 font-mono text-[11px] uppercase text-[#B4BAC6]">
              {room.mode === 'tournament_10ban' ? 'MPL 10-BAN' : 'RANKED 6-BAN'}
            </span>
            <span className="rounded-[3px] border border-[#2E7CF6]/35 bg-[#2E7CF6]/12 px-2 py-0.5 font-mono text-[11px] uppercase text-[#7BB2FF]">
              Role: {role}
            </span>
            {room.status === 'active' && sequence.length > 0 && (
              <span className="hidden rounded-[3px] border border-white/[0.08] bg-[#0B0D11] px-2 py-0.5 font-mono text-[11px] text-[#B4BAC6] tabular-nums sm:inline-block">
                STEP {Math.min(room.currentStepIndex + 1, sequence.length)}/
                {sequence.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute SFX' : 'Mute SFX'}
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
              className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-white/[0.09] bg-[#0B0D11] px-2.5 font-mono text-xs text-[#B4BAC6] transition-colors duration-150 hover:border-white/[0.2] hover:text-[#F4F6FA] active:scale-[0.98]"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#8B92A0]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
              )}
            </button>
            <span
              title="Live spectators"
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.09] bg-[#0B0D11] px-2.5 font-mono text-xs text-[#B4BAC6] tabular-nums"
            >
              <Eye className="h-3.5 w-3.5 text-[#8B92A0]" aria-hidden="true" />
              {spectatorCount}
            </span>
            <button
              type="button"
              aria-expanded={shareOpen}
              onClick={() => setShareOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1A1E27] px-3 text-xs font-semibold text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.24] active:scale-[0.98]"
            >
              <Share2 className="h-3.5 w-3.5 text-[#7BB2FF]" aria-hidden="true" />
              Share Links
            </button>
          </div>
        </div>

        {/* 3-Zone MLBB Ban & Turn Stage */}
        <div className="grid grid-cols-2 items-center gap-3 px-3 py-3 sm:px-4 lg:grid-cols-12 lg:gap-4 lg:py-3.5">
          {/* Blue Bans */}
          <div className="order-2 flex flex-col gap-1.5 lg:order-1 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-display text-xs font-bold uppercase tracking-wider text-[#7BB2FF] sm:text-sm">
                {room.blueTeamName} Bans
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[#8B92A0] tabular-nums sm:text-[11px]">
                {room.blueBans.filter(Boolean).length}/{room.blueBans.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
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
                    className={`flex h-9 w-9 items-center justify-center rounded-[4px] border transition-colors duration-150 sm:h-11 sm:w-11 ${
                      isActiveBan
                        ? 'border-[#E5A93C] bg-[#E5A93C]/12 ring-1 ring-[#E5A93C]/60'
                        : 'border-white/[0.09] bg-[#0B0D11]'
                    }`}
                  >
                    {hero ? (
                      <HeroBadge hero={hero} size="sm" banned priority />
                    ) : ghost ? (
                      <div className="opacity-80">
                        <HeroBadge hero={ghost} size="sm" priority />
                      </div>
                    ) : (
                      <Ban
                        className="h-3.5 w-3.5 text-[#8B92A0]/60"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Countdown Plate & Phase Readout */}
          <div className="order-1 col-span-2 flex flex-col items-center justify-center gap-1.5 lg:order-2 lg:col-span-4 lg:gap-2">
            {room.status === 'active' && currentStep ? (
              <div className="flex items-center gap-3">
                <span
                  className={`font-display text-sm font-bold uppercase tracking-wider ${
                    currentStep.side === 'blue'
                      ? 'text-[#7BB2FF]'
                      : 'text-[#8B92A0]'
                  }`}
                >
                  BLUE
                </span>
                <div
                  className={`min-w-[82px] rounded-[4px] border-2 px-3.5 py-0.5 text-center font-mono text-2xl font-bold tabular-nums ${
                    secondsLeft <= 7
                      ? 'animate-urgent-pulse border-[#E5484D] bg-[#E5484D]/15 text-[#FF8A8E]'
                      : 'border-[#E5A93C] bg-[#0B0D11] text-[#F2C05E]'
                  }`}
                >
                  {secondsLeft}s
                </div>
                <span
                  className={`font-display text-sm font-bold uppercase tracking-wider ${
                    currentStep.side === 'red'
                      ? 'text-[#FF8A8E]'
                      : 'text-[#8B92A0]'
                  }`}
                >
                  RED
                </span>
              </div>
            ) : room.status === 'waiting' ? (
              <span className="font-display text-lg font-bold uppercase tracking-wider text-[#F2C05E]">
                Waiting for Start
              </span>
            ) : (
              <span className="font-display text-lg font-bold uppercase tracking-wider text-[#2ECC71]">
                Draft Completed
              </span>
            )}

            {room.status === 'active' && currentStep && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-[2px] bg-[#1A1E27] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F4F6FA]">
                  {currentStep.phaseLabel}
                </span>
                <span
                  className={`font-display text-xs font-bold uppercase tracking-wider ${
                    currentStep.side === 'blue'
                      ? 'text-[#7BB2FF]'
                      : 'text-[#FF8A8E]'
                  }`}
                >
                  {currentStep.side === 'blue'
                    ? room.blueTeamName
                    : room.redTeamName}{' '}
                  {currentStep.type}
                </span>
              </div>
            )}

            {/* Phase Pipeline + Next Turn Preview */}
            {phaseOrder.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                {phaseOrder.map((pLabel, idx) => {
                  const isCurrentPhase = idx === currentPhaseIdx;
                  const isPastPhase = currentPhaseIdx > idx;
                  return (
                    <span
                      key={pLabel}
                      className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                        isCurrentPhase
                          ? 'border-[#E5A93C]/70 bg-[#E5A93C]/15 text-[#F2C05E]'
                          : isPastPhase
                            ? 'border-white/[0.08] bg-[#1A1E27] text-[#8B92A0]'
                            : 'border-white/[0.06] bg-[#0B0D11] text-[#8B92A0]/70'
                      }`}
                    >
                      {getPhaseShortLabel(pLabel)}
                    </span>
                  );
                })}
                {nextStep && (
                  <span className="ml-1 font-mono text-[10px] text-[#8B92A0]">
                    Next:{' '}
                    <span
                      className={
                        nextStep.side === 'blue'
                          ? 'text-[#7BB2FF]'
                          : 'text-[#FF8A8E]'
                      }
                    >
                      {nextStep.side.toUpperCase()} {nextStep.type.toUpperCase()}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Red Bans */}
          <div className="order-3 flex flex-col items-end gap-1.5 lg:col-span-4">
            <div className="flex w-full flex-row-reverse items-center justify-between gap-2">
              <span className="truncate font-display text-xs font-bold uppercase tracking-wider text-[#FF8A8E] sm:text-sm">
                {room.redTeamName} Bans
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[#8B92A0] tabular-nums sm:text-[11px]">
                {room.redBans.filter(Boolean).length}/{room.redBans.length}
              </span>
            </div>
            <div className="flex flex-row-reverse flex-wrap items-center gap-1 sm:gap-1.5">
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
                    className={`flex h-9 w-9 items-center justify-center rounded-[4px] border transition-colors duration-150 sm:h-11 sm:w-11 ${
                      isActiveBan
                        ? 'border-[#E5A93C] bg-[#E5A93C]/12 ring-1 ring-[#E5A93C]/60'
                        : 'border-white/[0.09] bg-[#0B0D11]'
                    }`}
                  >
                    {hero ? (
                      <HeroBadge hero={hero} size="sm" banned priority />
                    ) : ghost ? (
                      <div className="opacity-80">
                        <HeroBadge hero={ghost} size="sm" priority />
                      </div>
                    ) : (
                      <Ban
                        className="h-3.5 w-3.5 text-[#8B92A0]/60"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Countdown Progress Bar */}
        {room.status === 'active' && (
          <div className="h-[3px] w-full bg-[#0B0D11]">
            <div
              className={`h-full transition-all duration-150 ${
                secondsLeft <= 7
                  ? 'bg-[#E5484D]'
                  : currentStep?.side === 'blue'
                    ? 'bg-[#2E7CF6]'
                    : 'bg-[#E5484D]'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}

        {/* Share Links Drawer */}
        {shareOpen && (
          <div className="grid grid-cols-1 gap-2 border-t border-white/[0.09] bg-[#0B0D11] p-3 sm:grid-cols-3">
            {blueLink && (
              <button
                type="button"
                onClick={() => void copyLink('blue', blueLink)}
                className="flex min-h-[40px] items-center justify-between rounded-[4px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/12 px-3 py-2 text-xs font-medium text-[#7BB2FF] transition-colors duration-150 hover:bg-[#2E7CF6]/20 active:scale-[0.98]"
              >
                <span>Copy Blue Captain Link</span>
                {copiedKey === 'blue' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
            {redLink && (
              <button
                type="button"
                onClick={() => void copyLink('red', redLink)}
                className="flex min-h-[40px] items-center justify-between rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/12 px-3 py-2 text-xs font-medium text-[#FF8A8E] transition-colors duration-150 hover:bg-[#E5484D]/20 active:scale-[0.98]"
              >
                <span>Copy Red Captain Link</span>
                {copiedKey === 'red' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => void copyLink('spec', spectatorLink)}
              className="flex min-h-[40px] items-center justify-between rounded-[4px] border border-white/[0.1] bg-[#1A1E27] px-3 py-2 text-xs font-medium text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.22] active:scale-[0.98]"
            >
              <span>Copy Spectator Link</span>
              {copiedKey === 'spec' ? (
                <Check className="h-3.5 w-3.5 text-[#2ECC71]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="border-t border-[#E5484D]/35 bg-[#E5484D]/12 px-4 py-2 text-xs text-[#FF8A8E]"
          >
            {error}
          </div>
        )}
      </section>

      {/* Ready-Up or Completed Banner */}
      {room.status === 'waiting' && (
        <div className="broadcast-panel flex flex-col items-center justify-between gap-4 rounded-[6px] border-[#E5A93C]/45 px-5 py-4 sm:flex-row">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold uppercase text-[#F4F6FA]">
              {room.controlMode === 'bot'
                ? `Ready to Face DraftBot (${room.botDifficulty === 'normal' ? 'Normal' : 'Pro'})`
                : room.controlMode === 'solo'
                  ? 'Solo Sandbox Ready to Launch'
                  : 'Waiting for Both Captains to Ready Up'}
            </h3>
            <p className="text-xs text-[#B4BAC6]">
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
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-[4px] bg-[#E5A93C] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#0A0B0E] transition-colors duration-150 hover:bg-[#F2C05E] active:scale-[0.98] disabled:opacity-50"
            >
              {room.controlMode === 'solo' || room.controlMode === 'bot' ? (
                <>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Start Draft
                </>
              ) : (role === 'blue' && room.blueReady) ||
                (role === 'red' && room.redReady) ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Ready Confirmed
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Ready Up (
                  {role.toUpperCase()})
                </>
              )}
            </button>
          )}
        </div>
      )}

      {room.status === 'completed' && (
        <div className="broadcast-panel flex flex-col items-center justify-between gap-4 rounded-[6px] border-[#2ECC71]/45 px-5 py-4 sm:flex-row">
          <div>
            <h3 className="font-display text-xl font-bold uppercase text-[#2ECC71]">
              Draft Locked & Saved
            </h3>
            <p className="text-xs text-[#B4BAC6]">
              Review the full counter breakdown below or open the permanent match report.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/draft/${room.code}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] bg-[#2ECC71] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#0A0B0E] transition-all duration-150 hover:brightness-105 active:scale-[0.98]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              View Shareable Draft Summary
            </Link>
            {role !== 'spectator' && (
              <button
                type="button"
                onClick={handleRematch}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1A1E27] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.24] active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Rematch
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact 5v5 Pick Tracker on Mobile/Tablet (< xl) */}
      {room.status !== 'waiting' && (
        <div className="broadcast-panel flex items-center justify-between gap-2 rounded-[6px] px-3 py-2 xl:hidden">
          <div className="flex min-w-0 items-center gap-1">
            {room.bluePicks.map((heroId, idx) => {
              const hero = getHeroById(heroId);
              const isActiveSlot =
                currentStep?.side === 'blue' &&
                currentStep.type === 'pick' &&
                currentStep.slotIndex === idx;
              return hero ? (
                <HeroBadge key={`m-b-${idx}`} hero={hero} size="xs" />
              ) : (
                <span
                  key={`m-b-${idx}`}
                  className={`flex h-7 w-7 items-center justify-center rounded-[3px] border font-mono text-[9px] font-bold ${
                    isActiveSlot
                      ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F2C05E]'
                      : 'border-white/[0.08] bg-[#0B0D11] text-[#8B92A0]'
                  }`}
                >
                  B{idx + 1}
                </span>
              );
            })}
          </div>
          <span className="shrink-0 font-mono text-[10px] font-bold text-[#8B92A0]">
            VS
          </span>
          <div className="flex min-w-0 flex-row-reverse items-center gap-1">
            {room.redPicks.map((heroId, idx) => {
              const hero = getHeroById(heroId);
              const isActiveSlot =
                currentStep?.side === 'red' &&
                currentStep.type === 'pick' &&
                currentStep.slotIndex === idx;
              return hero ? (
                <HeroBadge key={`m-r-${idx}`} hero={hero} size="xs" />
              ) : (
                <span
                  key={`m-r-${idx}`}
                  className={`flex h-7 w-7 items-center justify-center rounded-[3px] border font-mono text-[9px] font-bold ${
                    isActiveSlot
                      ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F2C05E]'
                      : 'border-white/[0.08] bg-[#0B0D11] text-[#8B92A0]'
                  }`}
                >
                  R{idx + 1}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* 3-Column Draft Arena (Hero Pool first on < xl, 3-6-3 on xl+) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Blue Column */}
        <div className="order-2 md:col-span-6 xl:order-1 xl:col-span-3">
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
        <div className="broadcast-panel order-1 flex flex-col gap-3 rounded-[6px] p-3 sm:p-4 md:col-span-12 xl:order-2 xl:col-span-6">
          {/* Lock-In Action Bar: top of Center Console on lg+, sticky bottom thumb bar on mobile */}
          <div className="order-4 sticky bottom-2 z-30 flex flex-col items-stretch justify-between gap-2.5 rounded-[4px] border border-white/[0.14] bg-[#0B0D11]/95 p-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md sm:flex-row sm:items-center sm:p-3 lg:order-1 lg:static lg:border-white/[0.09] lg:bg-[#0B0D11] lg:shadow-none lg:backdrop-blur-none">
            <div className="flex min-w-0 items-center gap-3">
              {selectedHero ? (
                <>
                  <HeroBadge hero={selectedHero} size="sm" selected priority />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-[#F4F6FA]">
                        {selectedHero.name}
                      </p>
                      <span className="shrink-0 rounded-[2px] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F2C05E]">
                        {selectedHero.meta.tier}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#B4BAC6] tabular-nums">
                      {selectedHero.lanes.join(' / ')} ·{' '}
                      {selectedHero.primaryRole} · WR {selectedHero.meta.winRate}%
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#B4BAC6]">
                  {room.status !== 'active'
                    ? 'Draft is not currently active.'
                    : canAct
                      ? `Select a hero to ${currentStep?.type ?? 'lock'}. Press / to search.`
                      : room.controlMode === 'bot' &&
                          currentStep?.side === room.botSide
                        ? aiBotEnabled && room.botDifficulty !== 'normal'
                          ? 'DraftBot (Gemini AI) is analyzing counters & thinking...'
                          : 'DraftBot is analyzing counters & thinking...'
                        : `Waiting for ${currentStep?.side.toUpperCase()} captain...`}
                </p>
              )}
            </div>

            <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
              {canAct && selectedHero && (
                <span className="hidden font-mono text-[10px] text-[#8B92A0] lg:inline">
                  2× click / Enter
                </span>
              )}
              <button
                type="button"
                disabled={!canAct || !selectedHeroId}
                onClick={handleLockIn}
                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[4px] px-5 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-150 active:scale-[0.98] sm:w-auto ${
                  currentStep?.type === 'ban'
                    ? 'bg-[#E5484D] text-white hover:bg-[#EE565B] disabled:bg-[#1A1E27] disabled:text-[#8B92A0]'
                    : 'bg-[#E5A93C] text-[#0A0B0E] hover:bg-[#F2C05E] disabled:bg-[#1A1E27] disabled:text-[#8B92A0]'
                }`}
              >
                {currentStep?.type === 'ban' ? (
                  <>
                    <Ban className="h-4 w-4" aria-hidden="true" /> Lock In Ban
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" /> Lock In Pick
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Smart Recommendation Strip */}
          {room.status === 'active' && currentStep && (
            <div className="order-1 lg:order-2">
              <RecommendationStrip
                recommendations={activeReport.nextRecommendations}
                activeSide={currentStep.side}
                actionType={currentStep.type}
                canAct={canAct}
                selectedHeroId={selectedHeroId}
                onSelectHero={handleSelectHero}
                onQuickLockHero={handleQuickLockHero}
              />
            </div>
          )}

          {/* Filters */}
          <div className="order-2 flex flex-col gap-2 border-b border-white/[0.09] pb-3 lg:order-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="relative min-w-[180px] flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B92A0]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && query) {
                      setQuery('');
                    }
                  }}
                  aria-label="Search hero"
                  placeholder="Search hero..."
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0B0D11] py-2 pl-9 pr-12 text-sm text-[#F4F6FA] placeholder:text-[#8B92A0] focus:border-[#2E7CF6] focus:outline-none sm:py-1.5"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[3px] p-1 text-[#8B92A0] hover:text-[#F4F6FA]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[2px] border border-white/[0.1] bg-[#1A1E27] px-1.5 py-0.5 font-mono text-[10px] text-[#8B92A0]"
                  >
                    /
                  </kbd>
                )}
              </div>

              <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {(['ALL', ...ALL_LANES] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={laneFilter === l}
                    onClick={() => setLaneFilter(l)}
                    className={`min-h-[34px] shrink-0 rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      laneFilter === l
                        ? 'bg-[#2E7CF6] text-white'
                        : 'bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={roleFilter === r}
                    onClick={() => setRoleFilter(r)}
                    className={`min-h-[30px] shrink-0 rounded-[3px] px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                      roleFilter === r
                        ? 'border border-[#E5A93C]/65 bg-[#E5A93C]/15 text-[#F2C05E]'
                        : 'bg-[#0B0D11] text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    {r === 'ALL' ? 'All Roles' : r}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[#8B92A0] tabular-nums">
                    {filteredHeroes.length}/{catalogHeroes.length}
                  </span>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-[3px] border border-white/[0.1] bg-[#0B0D11] px-2 py-0.5 text-[11px] font-medium text-[#7BB2FF] hover:border-white/[0.2]"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-0.5 rounded-[3px] border border-white/[0.08] bg-[#0B0D11] p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    aria-pressed={sortBy === 'meta'}
                    onClick={() => setSortBy('meta')}
                    className={`rounded-[2px] px-2 py-0.5 transition-colors duration-150 ${
                      sortBy === 'meta'
                        ? 'bg-[#1A1E27] text-[#F2C05E]'
                        : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    Meta
                  </button>
                  <button
                    type="button"
                    aria-pressed={sortBy === 'name'}
                    onClick={() => setSortBy('name')}
                    className={`rounded-[2px] px-2 py-0.5 transition-colors duration-150 ${
                      sortBy === 'name'
                        ? 'bg-[#1A1E27] text-[#F4F6FA]'
                        : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
                    }`}
                  >
                    A–Z
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Hero Grid */}
          <div className="order-3 lg:order-4">
            {filteredHeroes.length === 0 ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-[4px] border border-white/[0.06] bg-[#0B0D11] p-6 text-center">
                <p className="text-sm text-[#B4BAC6]">
                  No heroes match the active search or lane/role filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-[4px] border border-white/[0.12] bg-[#1A1E27] px-3.5 py-1.5 text-xs font-semibold text-[#F4F6FA] hover:border-white/[0.24]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid max-h-[360px] grid-cols-3 gap-1.5 overflow-y-auto pr-1 min-[420px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:max-h-[400px]">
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
                      aria-pressed={isSelected}
                      onClick={() => handleSelectHero(hero.id)}
                      onDoubleClick={() => handleQuickLockHero(hero.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-[4px] border p-2 transition-colors duration-150 active:scale-[0.98] ${
                        isSelected
                          ? 'border-[#E5A93C] bg-[#E5A93C]/12 ring-1 ring-[#E5A93C]/50'
                          : isHoveredByEnemy
                            ? 'border-[#7BB2FF]/65 bg-[#2E7CF6]/12'
                            : isUnavailable
                              ? 'cursor-not-allowed border-white/[0.05] bg-[#0B0D11]/55'
                              : 'border-white/[0.08] bg-[#0B0D11] hover:border-white/[0.22] hover:bg-[#1A1E27]/60'
                      }`}
                    >
                      <HeroBadge
                        hero={hero}
                        size="md"
                        disabled={isUnavailable}
                        selected={isSelected}
                        showTier
                      />
                      <span className="w-full truncate text-center text-xs font-semibold text-[#F4F6FA]">
                        {hero.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Red Column */}
        <div className="order-3 md:col-span-6 xl:order-3 xl:col-span-3">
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
        <section className="broadcast-panel rounded-[6px] p-4">
          <div className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[#B4BAC6]">
            <Swords className="h-4 w-4 text-[#7BB2FF]" aria-hidden="true" />
            Draft Action Timeline
          </div>
          <div className="flex flex-wrap gap-1.5">
            {room.actions.map((act) => {
              const hero = getHeroById(act.heroId);
              return (
                <div
                  key={act.stepIndex}
                  className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-1 text-xs ${
                    act.side === 'blue'
                      ? 'border-[#2E7CF6]/35 bg-[#2E7CF6]/10 text-[#7BB2FF]'
                      : 'border-[#E5484D]/35 bg-[#E5484D]/10 text-[#FF8A8E]'
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums opacity-85">
                    #{act.stepIndex + 1}
                  </span>
                  <span className="font-semibold uppercase">{act.type}</span>
                  <span className="text-[#F4F6FA]">
                    {hero ? hero.name : 'Skipped'}
                  </span>
                  {act.isAuto && (
                    <span className="font-mono text-[9px] text-[#F2C05E]">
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
    <Suspense fallback={<RoomArenaSkeleton />}>
      <LiveDraftArenaInner />
    </Suspense>
  );
}
