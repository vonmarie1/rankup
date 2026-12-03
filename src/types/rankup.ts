export type ScreenId = 'targets' | 'squad' | 'rank' | 'comms' | 'log';

export type LockedStationId =
  | 'support'
  | 'checker'
  | 'anchor'
  | 'entry'
  | 'intel'
  | 'squad_leader';

export type StationId = ScreenId | LockedStationId;

export type RarityTier = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export type TargetStatus =
  | 'target_spotted'
  | 'locked_in'
  | 'dodged'
  | 'match_played'
  | 'ping_sent'
  | 'gone_dark'
  | 'clutch_round'
  | 'round_lost'
  | 'match_won';

export type AgentId =
  | 'scout'
  | 'sentinel'
  | 'support'
  | 'checker'
  | 'anchor'
  | 'entry'
  | 'intel'
  | 'squad_leader';

export interface SquadAgent {
  id: AgentId;
  name: string;
  shortCode: string;
  role: string;
  liveInV1: boolean;
  model: string;
}

export type SentinelPartKey = 'skills' | 'seniority' | 'schedule' | 'pay' | 'track';

export interface SentinelPart {
  score: number;
  quote: string;
}

export interface SentinelDetail {
  version: number;
  band: 'Low' | 'Good' | 'Strong' | 'Top Match';
  summary: string;
  reasons: string[];
  gaps: string[];
  hidden_instructions: string[];
  red_flags: string[];
  parts: Record<SentinelPartKey, SentinelPart>;
  model: string;
  scored_at: string;
}

export interface TargetItem {
  id: string;
  dbId: number;
  code: string;
  company: string;
  role: string;
  location: string;
  source: string;
  jobUrl?: string | null;
  jobDescription?: string | null;
  postedAt?: string | null;
  daysSincePosted?: number | null;
  matchRating: number | null;
  status: TargetStatus;
  spottedAt: string;
  updatedAt: string;
  sentinelSummary: string;
  sentinelDetail: SentinelDetail | null;
  daysSinceLastActivity: number;
  pingsSent: number;
  anchorHold?: boolean;
}

export interface AgentRequestItem {
  id: number;
  requestType: 'scout_now' | 'lock_in' | 'dodge' | 'release_anchor_halt' | 'score_target';
  targetId: number | null;
  status: 'pending' | 'processing' | 'done' | 'failed';
  errorMessage: string | null;
  createdAt: string;
  processedAt: string | null;
}

export type SeasonZeroStatus =
  | 'match_played'
  | 'gone_dark'
  | 'round_lost'
  | 'clutch_round'
  | 'dodged';

export interface SeasonZeroRow {
  company: string;
  role: string;
  source: string;
  jobUrl: string | null;
  oldStatus: string;
  status: SeasonZeroStatus;
  applied: number;
  reachedInterview: number;
  pingsSent: number;
  lastActivityAt: string;
  dedupeKey: string;
}

export interface SeasonZeroPreview {
  fileName: string;
  rows: SeasonZeroRow[];
  rowCount: number;
  applied: number;
  interviews: number;
  pings: number;
  rejections: number;
  seasonZeroXp: number;
}

export interface MatchLogEntry {
  id: string;
  time: string;
  manilaTime: string;
  agentId: AgentId;
  agentName: string;
  model: string;
  costUsd: number;
  result: string;
  reason: string;
  targetCode?: string;
}

export interface RankTier {
  tier: number;
  name: string;
  minXp: number;
}

export interface SeasonZeroImport {
  imported: boolean;
  recordsImported: number;
  xpAwarded: number;
  countedOnce: true;
}

export interface PlayerProgress {
  season: number;
  xp: number;
  weeklyMatchesPlayed: number;
  weeklyQuestTarget: number;
  weekStartDate: string;
  streakWeeks: number;
  armorShards: number;
  rejectionArmorBadges: number;
  seasonZero: SeasonZeroImport;
  clutchRoundsLogged: number;
  pingsLogged: number;
  seasonComplete: boolean;
}

export interface CommsItem {
  id: string;
  kind: 'decision' | 'gone_dark' | 'anchor_halt';
  urgent: boolean;
  label: string;
  targetId: string;
  targetCode: string;
  title: string;
  detail: string;
}

export type StageActionKind =
  | 'idle'
  | 'visit'
  | 'scout_run'
  | 'lock_in'
  | 'dodge'
  | 'match_played'
  | 'ping_sent'
  | 'gone_dark'
  | 'clutch_round'
  | 'round_lost'
  | 'anchor_halt'
  | 'match_won';

export interface CampusDirective {
  seq: number;
  kind: StageActionKind;
  station: StationId;
  headline: string;
  scoutLine?: string;
  sentinelLine?: string;
}

export interface SquadCallout {
  id: string;
  speaker: 'Scout' | 'Sentinel';
  time: string;
  line: string;
  highlight?: boolean;
}
