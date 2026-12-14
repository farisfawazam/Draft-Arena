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
      <div className="rounded-[6px] border border-white/[0.08] bg-[#14161A] p-12 text-center text-[#A1A7B3]">
        Connecting to Draft Arena #{code}...
      </div>
    );
  }

  if (!room || !activeReport) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-[6px] border border-white/[0.08] bg-[#14161A] p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F3F4F6]">
          Room Not Found
        </h1>
        <p className="text-sm text-[#A1A7B3]">
          {error ?? `Draft room #${code} does not exist or has expired.`}
        </p>
        <Link
          href="/"
          className="inline-flex items-center rounded-[4px] bg-[#2E7CF6] px-4 py-2 text-sm font-semibold text-white transition-transform duration-150 hover:bg-[#3B87FF] active:scale-[0.98]"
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
    <div className="space-y-4">
      {/* In-Game MLBB Broadcast Header + Ban Stage */}
      <section className="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#14161A]">
        {/* Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="rounded-[3px] border border-white/[0.1] bg-[#0D0E10] px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-[#E5A93C] tabular-nums">
              #{room.code}
            </span>
            <span className="rounded-[3px] border border-white/[0.08] bg-[#0D0E10] px-2 py-0.5 font-mono text-[11px] uppercase text-[#A1A7B3]">
              {room.mode === 'tournament_10ban' ? 'MPL 10-BAN' : 'RANKED 6-BAN'}
            </span>
            <span className="rounded-[3px] border border-[#2E7CF6]/30 bg-[#2E7CF6]/10 px-2 py-0.5 font-mono text-[11px] uppercase text-[#7BB2FF]">
              Role: {role}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
              className="inline-flex items-center gap-1 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] px-2.5 py-1 font-mono text-xs text-[#A1A7B3] transition-colors duration-150 hover:border-white/[0.2] active:scale-[0.98]"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#6E7480]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#E5A93C]" />
              )}
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] px-2.5 py-1 font-mono text-xs text-[#A1A7B3] tabular-nums">
              <Eye className="h-3.5 w-3.5 text-[#6E7480]" />
              {spectatorCount}
            </span>
            <button
              type="button"
              onClick={() => setShareOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1B1E24] px-3 py-1 text-xs font-semibold text-[#F3F4F6] transition-colors duration-150 hover:border-white/[0.24] active:scale-[0.98]"
            >
              <Share2 className="h-3.5 w-3.5 text-[#7BB2FF]" />
              Share Links
            </button>
          </div>
        </div>

        {/* 3-Zone MLBB Ban & Turn Stage */}
        <div className="grid grid-cols-1 items-center gap-4 px-4 py-3.5 lg:grid-cols-12">
          {/* Blue Bans */}
          <div className="flex flex-col gap-1.5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-[#7BB2FF]">
                {room.blueTeamName} Bans
              </span>
              <span className="font-mono text-[11px] text-[#6E7480] tabular-nums">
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
                    className={`flex h-11 w-11 items-center justify-center rounded-[4px] border transition-colors duration-150 ${
                      isActiveBan
                        ? 'border-[#E5A93C] bg-[#E5A93C]/12 ring-1 ring-[#E5A93C]/60'
                        : 'border-white/[0.08] bg-[#0D0E10]'
                    }`}
                  >
                    {hero ? (
                      <HeroBadge hero={hero} size="sm" banned priority />
                    ) : ghost ? (
                      <div className="opacity-75">
                        <HeroBadge hero={ghost} size="sm" priority />
                      </div>
                    ) : (
                      <Ban className="h-3.5 w-3.5 text-[#6E7480]/70" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Countdown Plate & Phase Readout */}
          <div className="flex flex-col items-center justify-center gap-1.5 lg:col-span-4">
            {room.status === 'active' && currentStep ? (
              <div className="flex items-center gap-3">
                <span
                  className={`font-display text-sm font-bold uppercase tracking-wider ${
                    currentStep.side === 'blue'
                      ? 'text-[#7BB2FF]'
                      : 'text-[#6E7480]'
                  }`}
                >
                  BLUE
                </span>
                <div
                  className={`min-w-[78px] rounded-[4px] border-2 px-3.5 py-0.5 text-center font-mono text-2xl font-bold tabular-nums ${
                    secondsLeft <= 7
                      ? 'border-[#E5484D] bg-[#E5484D]/15 text-[#FF8A8E]'
                      : 'border-[#E5A93C] bg-[#0D0E10] text-[#E5A93C]'
                  }`}
                >
                  {secondsLeft}s
                </div>
                <span
                  className={`font-display text-sm font-bold uppercase tracking-wider ${
                    currentStep.side === 'red'
                      ? 'text-[#FF8A8E]'
                      : 'text-[#6E7480]'
                  }`}
                >
                  RED
                </span>
              </div>
            ) : room.status === 'waiting' ? (
              <span className="font-display text-lg font-bold uppercase tracking-wider text-[#E5A93C]">
                Waiting for Start
              </span>
            ) : (
              <span className="font-display text-lg font-bold uppercase tracking-wider text-[#34C77B]">
                Draft Completed
              </span>
            )}

            {room.status === 'active' && currentStep && (
              <div className="flex items-center gap-2">
                <span className="rounded-[2px] bg-[#1B1E24] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F3F4F6]">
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
          </div>

          {/* Red Bans */}
          <div className="flex flex-col gap-1.5 lg:col-span-4 lg:items-end">
            <div className="flex w-full items-center justify-between lg:flex-row-reverse">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-[#FF8A8E]">
                {room.redTeamName} Bans
              </span>
              <span className="font-mono text-[11px] text-[#6E7480] tabular-nums">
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
                    className={`flex h-11 w-11 items-center justify-center rounded-[4px] border transition-colors duration-150 ${
                      isActiveBan
                        ? 'border-[#E5A93C] bg-[#E5A93C]/12 ring-1 ring-[#E5A93C]/60'
                        : 'border-white/[0.08] bg-[#0D0E10]'
                    }`}
                  >
                    {hero ? (
                      <HeroBadge hero={hero} size="sm" banned priority />
                    ) : ghost ? (
                      <div className="opacity-75">
                        <HeroBadge hero={ghost} size="sm" priority />
                      </div>
                    ) : (
                      <Ban className="h-3.5 w-3.5 text-[#6E7480]/70" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Countdown Progress Bar */}
        {room.status === 'active' && (
          <div className="h-[3px] w-full bg-[#0D0E10]">
            <div
              className={`h-full transition-all duration-150 ${
                currentStep?.side === 'blue' ? 'bg-[#2E7CF6]' : 'bg-[#E5484D]'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}

        {/* Share Links Drawer */}
        {shareOpen && (
          <div className="grid grid-cols-1 gap-2 border-t border-white/[0.08] bg-[#0D0E10] p-3 sm:grid-cols-3">
            {blueLink && (
              <button
                type="button"
                onClick={() => void copyLink('blue', blueLink)}
                className="flex items-center justify-between rounded-[4px] border border-[#2E7CF6]/40 bg-[#2E7CF6]/10 px-3 py-2 text-xs text-[#7BB2FF] transition-colors duration-150 hover:bg-[#2E7CF6]/20 active:scale-[0.98]"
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
                className="flex items-center justify-between rounded-[4px] border border-[#E5484D]/40 bg-[#E5484D]/10 px-3 py-2 text-xs text-[#FF8A8E] transition-colors duration-150 hover:bg-[#E5484D]/20 active:scale-[0.98]"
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
              className="flex items-center justify-between rounded-[4px] border border-white/[0.1] bg-[#1B1E24] px-3 py-2 text-xs text-[#F3F4F6] transition-colors duration-150 hover:border-white/[0.2] active:scale-[0.98]"
            >
              <span>Copy Spectator Link</span>
              {copiedKey === 'spec' ? (
                <Check className="h-3.5 w-3.5 text-[#34C77B]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}

        {error && (
          <div className="border-t border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-2 text-xs text-[#FF8A8E]">
            {error}
          </div>
        )}
      </section>

      {/* Ready-Up or Completed Banner */}
      {room.status === 'waiting' && (
        <div className="flex flex-col items-center justify-between gap-4 rounded-[6px] border border-[#E5A93C]/40 bg-[#14161A] px-5 py-4 sm:flex-row">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold uppercase text-[#F3F4F6]">
              {room.controlMode === 'bot'
                ? `Ready to Face DraftBot (${room.botDifficulty === 'normal' ? 'Normal' : 'Pro'})`
                : room.controlMode === 'solo'
                  ? 'Solo Sandbox Ready to Launch'
                  : 'Waiting for Both Captains to Ready Up'}
            </h3>
            <p className="text-xs text-[#A1A7B3]">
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
              className="inline-flex shrink-0 items-center gap-2 rounded-[4px] bg-[#E5A93C] px-5 py-2 font-display text-base font-bold uppercase tracking-wider text-[#0D0E10] transition-transform duration-150 hover:bg-[#EEB64E] active:scale-[0.98] disabled:opacity-50"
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
        <div className="flex flex-col items-center justify-between gap-4 rounded-[6px] border border-[#34C77B]/40 bg-[#14161A] px-5 py-4 sm:flex-row">
          <div>
            <h3 className="font-display text-xl font-bold uppercase text-[#34C77B]">
              Draft Locked & Saved
            </h3>
            <p className="text-xs text-[#A1A7B3]">
              Review the full counter breakdown below or open the permanent match report.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/draft/${room.code}`}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#34C77B] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#0D0E10] transition-transform duration-150 hover:brightness-105 active:scale-[0.98]"
            >
              <ExternalLink className="h-4 w-4" />
              View Shareable Draft Summary
            </Link>
            {role !== 'spectator' && (
              <button
                type="button"
                onClick={handleRematch}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1B1E24] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#F3F4F6] transition-colors duration-150 hover:border-white/[0.24] active:scale-[0.98]"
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
        <div className="flex flex-col gap-3 rounded-[6px] border border-white/[0.08] bg-[#14161A] p-4 xl:col-span-6">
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
          <div className="flex flex-col gap-2 border-b border-white/[0.08] pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7480]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search hero..."
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0D0E10] py-1.5 pl-9 pr-3 text-sm text-[#F3F4F6] placeholder:text-[#6E7480] focus:border-[#2E7CF6] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {(['ALL', ...ALL_LANES] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLaneFilter(l)}
                    className={`rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      laneFilter === l
                        ? 'bg-[#2E7CF6] text-white'
                        : 'bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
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
                    className={`rounded-[3px] px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                      roleFilter === r
                        ? 'border border-[#E5A93C]/60 bg-[#E5A93C]/15 text-[#E5A93C]'
                        : 'bg-[#0D0E10] text-[#A1A7B3] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {r === 'ALL' ? 'All Roles' : r}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5 rounded-[3px] border border-white/[0.08] bg-[#0D0E10] p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setSortBy('meta')}
                  className={`rounded-[2px] px-2 py-0.5 transition-colors duration-150 ${
                    sortBy === 'meta'
                      ? 'bg-[#1B1E24] text-[#E5A93C]'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  Meta
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('name')}
                  className={`rounded-[2px] px-2 py-0.5 transition-colors duration-150 ${
                    sortBy === 'name'
                      ? 'bg-[#1B1E24] text-[#F3F4F6]'
                      : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                  }`}
                >
                  A–Z
                </button>
              </div>
            </div>
          </div>

          {/* Hero Grid */}
          <div className="grid max-h-[420px] grid-cols-4 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-5 md:grid-cols-6">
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
                  className={`flex flex-col items-center gap-1.5 rounded-[4px] border p-2 transition-colors duration-150 active:scale-[0.98] ${
                    isSelected
                      ? 'border-[#E5A93C] bg-[#E5A93C]/12'
                      : isHoveredByEnemy
                        ? 'border-[#7BB2FF]/60 bg-[#2E7CF6]/10'
                        : isUnavailable
                          ? 'cursor-not-allowed border-white/[0.04] bg-[#0D0E10]/50'
                          : 'border-white/[0.08] bg-[#0D0E10] hover:border-white/[0.2]'
                  }`}
                >
                  <HeroBadge
                    hero={hero}
                    size="md"
                    disabled={isUnavailable}
                    selected={isSelected}
                    showTier
                  />
                  <span className="w-full truncate text-center font-display text-xs font-semibold text-[#F3F4F6]">
                    {hero.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Lock-In Action Bar */}
          <div className="mt-auto flex flex-col items-center justify-between gap-3 rounded-[4px] border border-white/[0.08] bg-[#0D0E10] p-3 sm:flex-row">
            <div className="flex items-center gap-3">
              {selectedHero ? (
                <>
                  <HeroBadge hero={selectedHero} size="sm" selected priority />
                  <div>
                    <p className="font-display text-base font-bold text-[#F3F4F6]">
                      {selectedHero.name}
                    </p>
                    <p className="text-xs text-[#A1A7B3]">
                      {selectedHero.lanes.join(' / ')} ·{' '}
                      {selectedHero.primaryRole}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#A1A7B3]">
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
              className={`inline-flex w-full items-center justify-center gap-2 rounded-[4px] px-6 py-2.5 font-display text-base font-bold uppercase tracking-wider transition-transform duration-150 active:scale-[0.98] sm:w-auto ${
                currentStep?.type === 'ban'
                  ? 'bg-[#E5484D] text-white hover:bg-[#EE565B] disabled:bg-[#1B1E24] disabled:text-[#6E7480]'
                  : 'bg-[#E5A93C] text-[#0D0E10] hover:bg-[#EEB64E] disabled:bg-[#1B1E24] disabled:text-[#6E7480]'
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
        <section className="rounded-[6px] border border-white/[0.08] bg-[#14161A] p-4">
          <div className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[#A1A7B3]">
            <Swords className="h-4 w-4 text-[#7BB2FF]" />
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
                  <span className="font-mono text-[10px] tabular-nums opacity-80">
                    #{act.stepIndex + 1}
                  </span>
                  <span className="font-semibold uppercase">{act.type}</span>
                  <span className="text-[#F3F4F6]">
                    {hero ? hero.name : 'Skipped'}
                  </span>
                  {act.isAuto && (
                    <span className="font-mono text-[9px] text-[#E5A93C]">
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
        <div className="rounded-[6px] border border-white/[0.08] bg-[#14161A] p-12 text-center text-[#A1A7B3]">
          Loading Draft Arena...
        </div>
      }
    >
      <LiveDraftArenaInner />
    </Suspense>
  );
}
