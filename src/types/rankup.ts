export type PlaceId = 'jobs' | 'inbox' | 'week' | 'history' | 'team';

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

export type SentinelPartKey = 'skills' | 'seniority' | 'schedule' | 'pay' | 'track';

export interface SentinelPart {
  score: number;
  quote: string;
}

/** What the post asks for, copied out of it by Scorer. Jobs scored before v7 don't have this. */
export interface PostLists {
  qualifications: string[];
  nice_to_have: string[];
  requirements: string[];
  how_to_apply: string[];
}

export interface SentinelDetail {
  version: number;
  band: string;
  summary: string;
  reasons: string[];
  gaps: string[];
  hidden_instructions: string[];
  red_flags: string[];
  post?: PostLists | null;
  /** Where the work is done, in the post's own words. Jobs scored before v9 don't have this. */
  work_setup?: { kind: string; quote: string } | null;
  parts: Partial<Record<SentinelPartKey, SentinelPart>>;
  model: string;
  /** Why the main model wasn't used. Empty when it was. */
  backup_reason?: string;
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
  /** True when you told Rankup how old the post is. Until then the date is only when the alert email arrived. */
  postedConfirmed?: boolean;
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
  requestType: 'scout_now' | 'lock_in' | 'dodge' | 'release_anchor_halt' | 'score_target' | 'make_pack';
  targetId: number | null;
  status: 'pending' | 'processing' | 'done' | 'failed';
  errorMessage: string | null;
  createdAt: string;
  createdMs: number;
  processedAt: string | null;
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

export interface NewJobInput {
  company: string;
  role: string;
  source: string;
  jobUrl: string;
  jobDescription: string;
  /** About how many days old the post is, when you know. */
  postAge: number | null;
}

/** Everything a button on a job can do. */
export type JobActions = Record<
  | 'approve'
  | 'skip'
  | 'clearHold'
  | 'applied'
  | 'followedUp'
  | 'noReply'
  | 'interview'
  | 'rejected'
  | 'offer'
  | 'restore'
  | 'remove',
  (id: string) => void
>;
