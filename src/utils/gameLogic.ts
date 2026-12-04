import type {
  AgentId,
  MatchLogEntry,
  PlayerProgress,
  RankTier,
  RarityTier,
  TargetItem,
  TargetStatus,
} from '../types/rankup';

export const MAX_SPOTTED_SLOTS = 10;
export const FOLLOW_UP_MIN_DAYS = 14;
export const FOLLOW_UP_MAX_DAYS = 30;

export function isFollowUpDue(target: TargetItem): boolean {
  const silentStatus = target.status === 'gone_dark' || target.status === 'match_played';
  return (
    silentStatus &&
    target.pingsSent === 0 &&
    target.daysSinceLastActivity >= FOLLOW_UP_MIN_DAYS &&
    target.daysSinceLastActivity <= FOLLOW_UP_MAX_DAYS
  );
}

export function isExpiredNoReply(target: TargetItem): boolean {
  const silentStatus = target.status === 'gone_dark' || target.status === 'match_played';
  return silentStatus && target.daysSinceLastActivity > FOLLOW_UP_MAX_DAYS;
}

export const XP_REWARDS = {
  matchPlayed: 10,
  pingSent: 5,
  clutchRound: 50,
  roundLost: 5,
} as const;

export const SHARDS_PER_ARMOR_BADGE = 10;

export const RANK_LADDER: RankTier[] = [
  { tier: 1, name: 'Open Bracket', minXp: 0 },
  { tier: 2, name: 'Qualifier I', minXp: 150 },
  { tier: 3, name: 'Qualifier II', minXp: 300 },
  { tier: 4, name: 'Contender I', minXp: 500 },
  { tier: 5, name: 'Contender II', minXp: 750 },
  { tier: 6, name: 'Main Stage', minXp: 1050 },
  { tier: 7, name: 'Semifinalist', minXp: 1400 },
  { tier: 8, name: 'Grand Finalist', minXp: 1800 },
];

export function getRarity(matchRating: number | null): RarityTier {
  if (matchRating === null) return 'Common';
  if (matchRating >= 90) return 'Legendary';
  if (matchRating >= 80) return 'Epic';
  if (matchRating >= 70) return 'Rare';
  return 'Common';
}

export function getRarityLabel(matchRating: number | null): string {
  if (matchRating === null) return 'Unscored';
  if (matchRating >= 90) return 'Top Match';
  if (matchRating >= 80) return 'Strong';
  if (matchRating >= 70) return 'Good';
  return 'Low';
}

export function formatPostedAgo(days: number | null | undefined): string | null {
  if (days === null || days === undefined || !Number.isFinite(days)) return null;
  if (days <= 0) return 'Posted today';
  if (days === 1) return 'Posted 1 day ago';
  return `Posted ${days} days ago`;
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return '1 day ago';
  return `${diffDays} days ago`;
}

export function formatActivityResult(agentId: AgentId, rawResult: string): string {
  const trimmed = rawResult.trim();
  const foundMatch = /^found_(\d+)$/i.exec(trimmed);
  if (foundMatch) {
    const count = Number(foundMatch[1]);
    return count === 1 ? 'Scout found 1 new job' : `Scout found ${count} new jobs`;
  }
  const scoredMatch = /^scored_(\d+)$/i.exec(trimmed);
  if (scoredMatch) {
    return `Sentinel scored ${scoredMatch[1]}`;
  }
  if (trimmed.toLowerCase() === 'inbox_full') {
    return 'Inbox full';
  }
  if (trimmed.toLowerCase() === 'no_unscored') {
    return 'No unscored jobs';
  }
  if (trimmed.toLowerCase() === 'failed' || trimmed.toLowerCase() === 'error') {
    return agentId === 'scout' ? 'Scout run failed' : 'Sentinel run failed';
  }
  return trimmed.replace(/_/g, ' ');
}

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getStatusLabel(status: TargetStatus): string {
  switch (status) {
    case 'target_spotted':
      return 'New job';
    case 'locked_in':
      return 'Approved';
    case 'dodged':
      return 'Skipped';
    case 'match_played':
      return 'Applied';
    case 'ping_sent':
      return 'Follow-up sent';
    case 'gone_dark':
      return 'No reply (14d)';
    case 'clutch_round':
      return 'Interview';
    case 'round_lost':
      return 'Rejected';
    case 'match_won':
      return 'Offer received';
  }
}

export function getLevelFromXp(xp: number): number {
  return Math.floor(xp / 100) + 1;
}

export function getRankInfo(xp: number): {
  current: RankTier;
  next: RankTier | null;
  progressPct: number;
  xpToNext: number;
} {
  let current = RANK_LADDER[0];
  let next: RankTier | null = null;

  for (let i = 0; i < RANK_LADDER.length; i++) {
    if (xp >= RANK_LADDER[i].minXp) {
      current = RANK_LADDER[i];
      next = RANK_LADDER[i + 1] ?? null;
    }
  }

  if (!next) {
    return { current, next: null, progressPct: 100, xpToNext: 0 };
  }

  const span = next.minXp - current.minXp;
  const gained = xp - current.minXp;
  const progressPct = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));

  return {
    current,
    next,
    progressPct,
    xpToNext: Math.max(0, next.minXp - xp),
  };
}

export interface EarnedBadge {
  id: string;
  name: string;
  earned: boolean;
  progressText: string;
}

export function getBadges(progress: PlayerProgress): EarnedBadge[] {
  const questHit = progress.weeklyMatchesPlayed >= progress.weeklyQuestTarget;
  return [
    {
      id: 'season-zero',
      name: 'Season 0 Import',
      earned: progress.seasonZero.imported,
      progressText: progress.seasonZero.imported
        ? `${progress.seasonZero.recordsImported} records`
        : 'Not imported yet',
    },
    {
      id: 'rejection-armor',
      name: 'Rejection Armor',
      earned: progress.rejectionArmorBadges > 0,
      progressText:
        progress.rejectionArmorBadges > 0
          ? `${progress.rejectionArmorBadges} forged`
          : `${progress.armorShards % SHARDS_PER_ARMOR_BADGE}/${SHARDS_PER_ARMOR_BADGE} shards`,
    },
    {
      id: 'weekly-quest',
      name: 'Weekly Quota',
      earned: questHit,
      progressText: `${progress.weeklyMatchesPlayed}/${progress.weeklyQuestTarget}`,
    },
    {
      id: 'clutch-entry',
      name: 'Clutch Contender',
      earned: progress.clutchRoundsLogged > 0,
      progressText: `${progress.clutchRoundsLogged} logged`,
    },
    {
      id: 'signal-discipline',
      name: 'Signal Discipline',
      earned: progress.pingsLogged >= 3,
      progressText: `${progress.pingsLogged}/3 pings`,
    },
    {
      id: 'season-closer',
      name: 'Match Won',
      earned: progress.seasonComplete,
      progressText: progress.seasonComplete ? 'Complete' : 'Open',
    },
  ];
}

export interface AgentLogStats {
  runs: number;
  totalCostUsd: number;
}

export function getAgentStatsFromLog(
  agentId: AgentId,
  logs: MatchLogEntry[],
): AgentLogStats {
  const entries = logs.filter((entry) => entry.agentId === agentId);
  const totalCostUsd = entries.reduce((sum, entry) => sum + entry.costUsd, 0);
  return {
    runs: entries.length,
    totalCostUsd,
  };
}

export function formatCostUsd(cost: number): string {
  return `$${cost.toFixed(4)}`;
}

export function formatTimeStamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
