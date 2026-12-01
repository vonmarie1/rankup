import type {
  AgentId,
  MatchLogEntry,
  PlayerProgress,
  RankTier,
  RarityTier,
  TargetStatus,
} from '../types/rankup';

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

export function getRarity(matchRating: number): RarityTier {
  if (matchRating >= 90) return 'Legendary';
  if (matchRating >= 80) return 'Epic';
  if (matchRating >= 70) return 'Rare';
  return 'Common';
}

export function getStatusLabel(status: TargetStatus): string {
  switch (status) {
    case 'target_spotted':
      return 'Target spotted';
    case 'locked_in':
      return 'Lock in';
    case 'dodged':
      return 'Dodge';
    case 'match_played':
      return 'Match played';
    case 'ping_sent':
      return 'Ping sent';
    case 'gone_dark':
      return 'Gone dark';
    case 'clutch_round':
      return 'Clutch round';
    case 'round_lost':
      return 'Round lost';
    case 'match_won':
      return 'Match won, season complete';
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
  rule: string;
  earned: boolean;
  progressText: string;
}

export function getBadges(progress: PlayerProgress): EarnedBadge[] {
  const questHit = progress.weeklyMatchesPlayed >= progress.weeklyQuestTarget;
  return [
    {
      id: 'season-zero',
      name: 'Season 0 Archivist',
      rule: 'Import previous tracker once for baseline XP.',
      earned: progress.seasonZero.recordsImported > 0,
      progressText: `${progress.seasonZero.recordsImported} records imported`,
    },
    {
      id: 'rejection-armor',
      name: 'Rejection Armor',
      rule: 'Collect 10 armor shards from Round lost outcomes.',
      earned: progress.rejectionArmorBadges > 0,
      progressText:
        progress.rejectionArmorBadges > 0
          ? `${progress.rejectionArmorBadges} badge(s) forged`
          : `${progress.armorShards % SHARDS_PER_ARMOR_BADGE} / ${SHARDS_PER_ARMOR_BADGE} shards`,
    },
    {
      id: 'weekly-quest',
      name: 'Weekly Quota',
      rule: 'Hit the weekly target of 5-10 Match played entries.',
      earned: questHit,
      progressText: `${progress.weeklyMatchesPlayed} / ${progress.weeklyQuestTarget} this week`,
    },
    {
      id: 'clutch-entry',
      name: 'Clutch Contender',
      rule: 'Reach at least one Clutch round.',
      earned: progress.clutchRoundsLogged > 0,
      progressText: `${progress.clutchRoundsLogged} logged`,
    },
    {
      id: 'signal-discipline',
      name: 'Signal Discipline',
      rule: 'Send 3 follow-ups (Ping sent) on quiet threads.',
      earned: progress.pingsLogged >= 3,
      progressText: `${progress.pingsLogged} / 3 pings`,
    },
    {
      id: 'season-closer',
      name: 'Match Won',
      rule: 'Log Match won, season complete.',
      earned: progress.seasonComplete,
      progressText: progress.seasonComplete ? 'Season complete' : 'In progress',
    },
  ];
}

export interface AgentLogStats {
  runs: number;
  totalCostUsd: number;
  lastResult: string;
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
    lastResult: entries[0]?.result ?? 'No runs',
  };
}

export function formatCostUsd(cost: number): string {
  return `$${cost.toFixed(4)}`;
}

export function formatTimeStamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `Today ${hh}:${mm}`;
}
