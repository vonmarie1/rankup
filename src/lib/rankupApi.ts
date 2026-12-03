import { supabase } from './supabase';
import type {
  AgentId,
  AgentRequestItem,
  MatchLogEntry,
  PlayerProgress,
  TargetItem,
  TargetStatus,
} from '../types/rankup';

interface DbTargetRow {
  id: number;
  company: string;
  role: string;
  location: string;
  source: string;
  job_url: string | null;
  match_rating: number;
  status: TargetStatus;
  sentinel_summary: string;
  anchor_hold: boolean;
  pings_sent: number;
  spotted_at: string;
  last_activity_at: string;
  updated_at: string;
}

interface DbMatchLogRow {
  id: number;
  target_id: number | null;
  agent_id: AgentId;
  model: string;
  cost_usd: number | string;
  result: string;
  reason: string;
  created_at: string;
}

interface DbProgressRow {
  user_id: string;
  season: number;
  xp: number;
  weekly_matches_played: number;
  weekly_quest_target: number;
  week_start_date: string;
  streak_weeks: number;
  armor_shards: number;
  rejection_armor_badges: number;
  season_zero_imported: boolean;
  season_zero_records: number;
  season_zero_xp: number;
  clutch_rounds_logged: number;
  pings_logged: number;
  season_complete: boolean;
}

interface DbRequestRow {
  id: number;
  request_type: AgentRequestItem['requestType'];
  target_id: number | null;
  status: AgentRequestItem['status'];
  created_at: string;
}

const AGENT_NAMES: Record<AgentId, string> = {
  scout: 'Scout',
  sentinel: 'Sentinel',
  support: 'Support',
  checker: 'Checker',
  anchor: 'Anchor',
  entry: 'Entry',
  intel: 'Intel',
  squad_leader: 'Squad leader',
};

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function daysSince(iso: string): number {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

function formatCode(id: number): string {
  return `JOB-${String(id).padStart(3, '0')}`;
}

function mapTarget(row: DbTargetRow): TargetItem {
  return {
    id: String(row.id),
    dbId: row.id,
    code: formatCode(row.id),
    company: row.company,
    role: row.role,
    location: row.location || 'Unspecified',
    source: row.source || 'Manual',
    jobUrl: row.job_url,
    matchRating: Number(row.match_rating ?? 0),
    status: row.status,
    spottedAt: formatShortDate(row.spotted_at),
    updatedAt: formatShortDate(row.updated_at),
    sentinelSummary: row.sentinel_summary || 'Waiting for Sentinel score notes.',
    daysSinceLastActivity: daysSince(row.last_activity_at),
    pingsSent: Number(row.pings_sent ?? 0),
    anchorHold: Boolean(row.anchor_hold),
  };
}

function mapMatchLog(row: DbMatchLogRow): MatchLogEntry {
  return {
    id: String(row.id),
    time: formatShortDate(row.created_at),
    agentId: row.agent_id,
    agentName: AGENT_NAMES[row.agent_id] ?? row.agent_id,
    model: row.model,
    costUsd: Number(row.cost_usd ?? 0),
    result: row.result,
    reason: row.reason,
    targetCode: row.target_id ? formatCode(row.target_id) : undefined,
  };
}

export function getCurrentMondayIso(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function mapProgress(row: DbProgressRow): PlayerProgress {
  return {
    season: row.season,
    xp: row.xp,
    weeklyMatchesPlayed: row.weekly_matches_played,
    weeklyQuestTarget: row.weekly_quest_target,
    weekStartDate: row.week_start_date,
    streakWeeks: row.streak_weeks,
    armorShards: row.armor_shards,
    rejectionArmorBadges: row.rejection_armor_badges,
    seasonZero: {
      imported: row.season_zero_imported,
      recordsImported: row.season_zero_records,
      xpAwarded: row.season_zero_xp,
      countedOnce: true,
    },
    clutchRoundsLogged: row.clutch_rounds_logged,
    pingsLogged: row.pings_logged,
    seasonComplete: row.season_complete,
  };
}

function mapRequest(row: DbRequestRow): AgentRequestItem {
  return {
    id: row.id,
    requestType: row.request_type,
    targetId: row.target_id,
    status: row.status,
    createdAt: formatShortDate(row.created_at),
  };
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

export interface WorkspacePayload {
  targets: TargetItem[];
  logs: MatchLogEntry[];
  progress: PlayerProgress;
  pendingRequests: AgentRequestItem[];
}

export async function loadWorkspaceData(userId: string): Promise<WorkspacePayload> {
  const client = requireClient();

  const [targetsRes, logsRes, progressRes, requestsRes] = await Promise.all([
    client.from('targets').select('*').order('updated_at', { ascending: false }),
    client.from('match_log').select('*').order('created_at', { ascending: false }).limit(120),
    client.from('player_progress').select('*').eq('user_id', userId).maybeSingle(),
    client
      .from('agent_requests')
      .select('id, request_type, target_id, status, created_at')
      .in('status', ['pending', 'processing'])
      .order('created_at', { ascending: false }),
  ]);

  if (targetsRes.error) throw new Error(targetsRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);
  if (progressRes.error) throw new Error(progressRes.error.message);
  if (requestsRes.error) throw new Error(requestsRes.error.message);

  const currentMonday = getCurrentMondayIso();
  let progressRow = progressRes.data as DbProgressRow | null;
  if (!progressRow) {
    const inserted = await client
      .from('player_progress')
      .insert({ user_id: userId, week_start_date: currentMonday })
      .select('*')
      .single();
    if (inserted.error) throw new Error(inserted.error.message);
    progressRow = inserted.data as DbProgressRow;
  } else if (progressRow.week_start_date && progressRow.week_start_date < currentMonday) {
    // Automatic Monday weekly rollover
    const prevTs = Date.parse(`${progressRow.week_start_date}T00:00:00Z`);
    const currTs = Date.parse(`${currentMonday}T00:00:00Z`);
    const daysElapsed = Math.round((currTs - prevTs) / (1000 * 60 * 60 * 24));
    const hitPreviousGoal = progressRow.weekly_matches_played >= progressRow.weekly_quest_target;
    const nextStreak = daysElapsed <= 7 && hitPreviousGoal ? progressRow.streak_weeks : 0;

    const rolled = await client
      .from('player_progress')
      .update({
        weekly_matches_played: 0,
        streak_weeks: nextStreak,
        week_start_date: currentMonday,
      })
      .eq('user_id', userId)
      .select('*')
      .single();

    if (!rolled.error && rolled.data) {
      progressRow = rolled.data as DbProgressRow;
    }
  }

  return {
    targets: ((targetsRes.data ?? []) as DbTargetRow[]).map(mapTarget),
    logs: ((logsRes.data ?? []) as DbMatchLogRow[]).map(mapMatchLog),
    progress: mapProgress(progressRow),
    pendingRequests: ((requestsRes.data ?? []) as DbRequestRow[]).map(mapRequest),
  };
}

export async function createManualTarget(input: {
  company: string;
  role: string;
  location: string;
  source: string;
  jobUrl?: string;
  matchRating: number;
  sentinelSummary: string;
}): Promise<TargetItem> {
  const client = requireClient();
  const { data, error } = await client
    .from('targets')
    .insert({
      company: input.company.trim(),
      role: input.role.trim(),
      location: input.location.trim() || 'Remote',
      source: input.source.trim() || 'Manual',
      job_url: input.jobUrl?.trim() || null,
      match_rating: Math.max(0, Math.min(100, Math.round(input.matchRating))),
      status: 'target_spotted',
      sentinel_summary: input.sentinelSummary.trim(),
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return mapTarget(data as DbTargetRow);
}

export async function updateTargetRow(
  dbId: number,
  patch: {
    status?: TargetStatus;
    anchor_hold?: boolean;
    pings_sent?: number;
    last_activity_at?: string;
  },
): Promise<TargetItem> {
  const client = requireClient();
  const { data, error } = await client
    .from('targets')
    .update(patch)
    .eq('id', dbId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return mapTarget(data as DbTargetRow);
}

export async function deleteTargetRow(dbId: number): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('targets').delete().eq('id', dbId);
  if (error) throw new Error(error.message);
}

export async function queueAgentRequest(input: {
  requestType: AgentRequestItem['requestType'];
  targetId?: number | null;
  payload?: Record<string, unknown>;
}): Promise<AgentRequestItem> {
  const client = requireClient();
  const { data, error } = await client
    .from('agent_requests')
    .insert({
      request_type: input.requestType,
      target_id: input.targetId ?? null,
      payload: input.payload ?? {},
      status: 'pending',
    })
    .select('id, request_type, target_id, status, created_at')
    .single();

  if (error) throw new Error(error.message);
  return mapRequest(data as DbRequestRow);
}

export async function savePlayerProgress(
  userId: string,
  progress: PlayerProgress,
): Promise<PlayerProgress> {
  const client = requireClient();
  const { data, error } = await client
    .from('player_progress')
    .update({
      season: progress.season,
      xp: progress.xp,
      weekly_matches_played: progress.weeklyMatchesPlayed,
      weekly_quest_target: progress.weeklyQuestTarget,
      week_start_date: progress.weekStartDate || getCurrentMondayIso(),
      streak_weeks: progress.streakWeeks,
      armor_shards: progress.armorShards,
      rejection_armor_badges: progress.rejectionArmorBadges,
      clutch_rounds_logged: progress.clutchRoundsLogged,
      pings_logged: progress.pingsLogged,
      season_complete: progress.seasonComplete,
    })
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return mapProgress(data as DbProgressRow);
}
