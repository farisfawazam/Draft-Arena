export type Side = 'blue' | 'red';

export type DraftMode = 'ranked_6ban' | 'tournament_10ban';

export type RoomControlMode = 'versus' | 'solo' | 'bot';

export type BotDifficulty = 'normal' | 'pro';

export type DraftActionType = 'ban' | 'pick';

export type RoomStatus = 'waiting' | 'active' | 'completed';

export type Lane = 'EXP' | 'Jungle' | 'Mid' | 'Gold' | 'Roam';

export type HeroRole =
  | 'Tank'
  | 'Fighter'
  | 'Assassin'
  | 'Mage'
  | 'Marksman'
  | 'Support';

export type DamageType = 'physical' | 'magic' | 'hybrid';

export type ClientRole = 'blue' | 'red' | 'solo' | 'spectator';

export type MetaTier = 'S+' | 'S' | 'A' | 'B' | 'C';

export interface HeroMeta {
  tier: MetaTier;
  winRate: number;
  pickRate: number;
  banRate: number;
  metaScore: number;
  rankSource: string;
}

export interface MetaSnapshotInfo {
  patchVersion: string;
  syncedAt: string;
  rankScope: string;
  source: string;
}

export interface HeroStats {
  early: number;
  mid: number;
  late: number;
  durability: number;
  crowdControl: number;
  mobility: number;
  burst: number;
}

export interface Hero {
  id: string;
  slug: string;
  name: string;
  title: string;
  primaryRole: HeroRole;
  secondaryRole?: HeroRole;
  lanes: Lane[];
  damageType: DamageType;
  accentColor: string;
  imageUrl?: string;
  meta: HeroMeta;
  stats: HeroStats;
  counters: string[];
  counteredBy: string[];
  synergies: string[];
}

export interface DraftStep {
  index: number;
  phaseLabel: string;
  side: Side;
  type: DraftActionType;
  slotIndex: number;
}

export interface DraftActionRecord {
  stepIndex: number;
  side: Side;
  type: DraftActionType;
  heroId: string | null;
  isAuto: boolean;
  timestamp: string;
}

export interface DraftRoomState {
  code: string;
  mode: DraftMode;
  controlMode: RoomControlMode;
  botSide?: Side;
  botDifficulty?: BotDifficulty;
  turnSeconds: number;
  status: RoomStatus;
  blueTeamName: string;
  redTeamName: string;
  blueReady: boolean;
  redReady: boolean;
  currentStepIndex: number;
  stepDeadlineAt: string | null;
  blueBans: (string | null)[];
  redBans: (string | null)[];
  bluePicks: (string | null)[];
  redPicks: (string | null)[];
  hoveredHeroId: string | null;
  actions: DraftActionRecord[];
  createdAt: string;
  completedAt?: string;
  ownerUserId?: string;
}

export interface HeroRecommendation {
  heroId: string;
  score: number;
  reasons: string[];
  counterTargets: string[];
  synergyPartners: string[];
}

export interface TeamAnalysis {
  side: Side;
  physicalCount: number;
  magicCount: number;
  hybridCount: number;
  durabilityAvg: number;
  ccAvg: number;
  mobilityAvg: number;
  burstAvg: number;
  earlyAvg: number;
  midAvg: number;
  lateAvg: number;
  coveredLanes: Lane[];
  missingLanes: Lane[];
  warnings: string[];
  strengths: string[];
}

export interface KeyMatchup {
  blueHeroId: string;
  redHeroId: string;
  winner: Side;
  reason: string;
}

export interface ItemCounterAdvice {
  itemName: string;
  category: 'Anti-Heal' | 'Defense' | 'Utility' | 'Spell';
  priority: 'High' | 'Medium';
  targetHeroIds: string[];
  reason: string;
}

export type DraftGrade = 'S' | 'A' | 'B' | 'C';

export interface DraftVerdict {
  winnerSide: Side | 'even';
  confidence: 'Decisive Edge' | 'Slight Edge' | 'Skill Matchup';
  headline: string;
  draftGrades: { blue: DraftGrade; red: DraftGrade };
  winConditions: { blue: string[]; red: string[] };
  biggestThreats: { blueWatchOut: string[]; redWatchOut: string[] };
  takeaways: string[];
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  favoriteLane: Lane;
  rankTier: string;
  createdAt: string;
}

export interface UserDashboardStats {
  totalDrafts: number;
  completedDrafts: number;
  avgBlueAdvantage: number;
  favoritePickedHeroes: { heroId: string; count: number }[];
  favoriteBannedHeroes: { heroId: string; count: number }[];
}

export interface DraftAnalysisReport {
  blue: TeamAnalysis;
  red: TeamAnalysis;
  blueAdvantageScore: number;
  summary: string;
  verdict: DraftVerdict;
  keyMatchups: KeyMatchup[];
  nextRecommendations: HeroRecommendation[];
  blueCounterItems: ItemCounterAdvice[];
  redCounterItems: ItemCounterAdvice[];
}

export interface AiCoachPlaybook {
  source: 'gemini' | 'rule-engine';
  model?: string;
  generatedAt: string;
  overview: string;
  earlyGamePlan: { blue: string; red: string };
  midLatePlan: { blue: string; red: string };
  teamfightExecution: { blue: string; red: string };
  mvpCandidates: {
    blueHeroId: string | null;
    redHeroId: string | null;
    reason: string;
  };
}
