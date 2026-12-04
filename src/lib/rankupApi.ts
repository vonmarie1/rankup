import { supabase } from './supabase';
import type {
  AgentId,
  AgentRequestItem,
  MatchLogEntry,
  PlayerProgress,
  SeasonZeroPreview,
  SentinelDetail,
  SentinelPart,
  SentinelPartKey,
  TargetItem,
  TargetStatus,
} from '../types/rankup';
import { SHARDS_PER_ARMOR_BADGE } from '../utils/gameLogic';

interface DbTargetRow {
  id: number;
  company: string;
  role: string;
  location: string;
  source: string;
  job_url: string | null;
  job_description: string | null;
  posted_at: string | null;
  match_rating: number | null;
  status: TargetStatus;
  sentinel_summary: string;
  sentinel_detail: unknown;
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
  error_message: string | null;
  created_at: string;
  processed_at: string | null;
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

function formatManilaTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

function toStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseSentinelPart(raw: unknown): SentinelPart | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (rec.score === null || rec.score === undefined || rec.score === '') {
    return null;
  }
  const scoreNum = Number(rec.score);
  if (!Number.isFinite(scoreNum)) return null;
  const quoteStr = typeof rec.quote === 'string' ? rec.quote.trim() : '';
  return {
    score: Math.max(0, Math.min(10, scoreNum)),
    quote: quoteStr,
  };
}

function parseSentinelDetail(raw: unknown): SentinelDetail | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawParts =
    obj.parts && typeof obj.parts === 'object' && !Array.isArray(obj.parts)
      ? (obj.parts as Record<string, unknown>)
      : {};

  const partKeys: SentinelPartKey[] = ['skills', 'seniority', 'track', 'pay', 'schedule'];
  const parts: Partial<Record<SentinelPartKey, SentinelPart>> = {};
  for (const key of partKeys) {
    const parsed = parseSentinelPart(rawParts[key]);
    if (parsed) {
      parts[key] = parsed;
    }
  }

  const band = typeof obj.band === 'string' ? obj.band.trim() : '';

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    band,
    summary: typeof obj.summary === 'string' ? obj.summary.trim() : '',
    reasons: toStringArray(obj.reasons),
    gaps: toStringArray(obj.gaps),
    hidden_instructions: toStringArray(obj.hidden_instructions),
    red_flags: toStringArray(obj.red_flags),
    parts,
    model: typeof obj.model === 'string' ? obj.model.trim() : '',
    scored_at: typeof obj.scored_at === 'string' ? obj.scored_at.trim() : '',
  };
}

function mapTarget(row: DbTargetRow): TargetItem {
  const matchRating = row.match_rating === null ? null : Number(row.match_rating);
  return {
    id: String(row.id),
    dbId: row.id,
    code: formatCode(row.id),
    company: row.company || 'Unknown company',
    role: row.role || 'Untitled role',
    location: row.location || 'Unspecified',
    source: row.source || 'Manual',
    jobUrl: row.job_url ?? null,
    jobDescription: typeof row.job_description === 'string' ? row.job_description : null,
    postedAt: row.posted_at ?? null,
    daysSincePosted: row.posted_at ? daysSince(row.posted_at) : null,
    matchRating,
    status: row.status,
    spottedAt: formatShortDate(row.spotted_at),
    updatedAt: formatShortDate(row.updated_at),
    sentinelSummary: typeof row.sentinel_summary === 'string' ? row.sentinel_summary : '',
    sentinelDetail: matchRating === null ? null : parseSentinelDetail(row.sentinel_detail),
    daysSinceLastActivity: daysSince(row.last_activity_at),
    pingsSent: Number(row.pings_sent ?? 0),
    anchorHold: Boolean(row.anchor_hold),
  };
}

function mapMatchLog(row: DbMatchLogRow): MatchLogEntry {
  return {
    id: String(row.id),
    time: formatShortDate(row.created_at),
    manilaTime: formatManilaTime(row.created_at),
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
    errorMessage: row.error_message,
    createdAt: formatShortDate(row.created_at),
    processedAt: row.processed_at ? formatShortDate(row.processed_at) : null,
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
  latestScoutRequest: AgentRequestItem | null;
}

export async function loadWorkspaceData(userId: string): Promise<WorkspacePayload> {
  const client = requireClient();

  const [targetsRes, logsRes, progressRes, requestsRes, latestScoutRes] = await Promise.all([
    client.from('targets').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    client
      .from('match_log')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(120),
    client.from('player_progress').select('*').eq('user_id', userId).maybeSingle(),
    client
      .from('agent_requests')
      .select('id, request_type, target_id, status, error_message, created_at, processed_at')
      .eq('user_id', userId)
      .in('status', ['pending', 'processing'])
      .order('created_at', { ascending: false }),
    client
      .from('agent_requests')
      .select('id, request_type, target_id, status, error_message, created_at, processed_at')
      .eq('user_id', userId)
      .eq('request_type', 'scout_now')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (targetsRes.error) throw new Error(targetsRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);
  if (progressRes.error) throw new Error(progressRes.error.message);
  if (requestsRes.error) throw new Error(requestsRes.error.message);
  if (latestScoutRes.error) throw new Error(latestScoutRes.error.message);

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
    latestScoutRequest: latestScoutRes.data
      ? mapRequest(latestScoutRes.data as DbRequestRow)
      : null,
  };
}

export async function pollAgentRequests(userId: string): Promise<{
  pendingRequests: AgentRequestItem[];
  latestScoutRequest: AgentRequestItem | null;
}> {
  const client = requireClient();

  const [pendingRes, latestScoutRes] = await Promise.all([
    client
      .from('agent_requests')
      .select('id, request_type, target_id, status, error_message, created_at, processed_at')
      .eq('user_id', userId)
      .in('status', ['pending', 'processing'])
      .order('created_at', { ascending: false }),
    client
      .from('agent_requests')
      .select('id, request_type, target_id, status, error_message, created_at, processed_at')
      .eq('user_id', userId)
      .eq('request_type', 'scout_now')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (pendingRes.error) throw new Error(pendingRes.error.message);
  if (latestScoutRes.error) throw new Error(latestScoutRes.error.message);

  return {
    pendingRequests: ((pendingRes.data ?? []) as DbRequestRow[]).map(mapRequest),
    latestScoutRequest: latestScoutRes.data
      ? mapRequest(latestScoutRes.data as DbRequestRow)
      : null,
  };
}

export async function createManualTarget(input: {
  company: string;
  role: string;
  location: string;
  source: string;
  jobUrl?: string;
  matchRating: number | null;
  sentinelSummary: string;
}): Promise<TargetItem> {
  const client = requireClient();
  const cleanCompany = input.company.trim();
  const cleanRole = input.role.trim();
  const dedupeKey = `${cleanCompany.toLowerCase()}|${cleanRole.toLowerCase()}`;

  const { data, error } = await client
    .from('targets')
    .insert({
      company: cleanCompany,
      role: cleanRole,
      location: input.location.trim() || 'Remote',
      source: input.source.trim() || 'Manual',
      job_url: input.jobUrl?.trim() || null,
      match_rating:
        input.matchRating === null
          ? null
          : Math.max(0, Math.min(100, Math.round(input.matchRating))),
      status: 'target_spotted',
      sentinel_summary: input.sentinelSummary.trim(),
      dedupe_key: dedupeKey,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return mapTarget(data as DbTargetRow);
}

export async function updateTargetRow(
  dbId: number,
  userId: string,
  patch: {
    status?: TargetStatus;
    anchor_hold?: boolean;
    pings_sent?: number;
    last_activity_at?: string;
    updated_at?: string;
  },
): Promise<TargetItem> {
  const client = requireClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await client
    .from('targets')
    .update({
      ...patch,
      updated_at: patch.updated_at ?? nowIso,
    })
    .eq('id', dbId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return mapTarget(data as DbTargetRow);
}

export async function deleteTargetRow(dbId: number, userId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('targets')
    .delete()
    .eq('id', dbId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function queueAgentRequest(input: {
  requestType: 'scout_now' | 'score_target';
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
    .select('id, request_type, target_id, status, error_message, created_at, processed_at')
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

export async function importSeasonZero(
  userId: string,
  preview: SeasonZeroPreview,
): Promise<PlayerProgress> {
  const client = requireClient();

  // 1. Guard against running twice: re-check season_zero_imported right before writing
  const checkRes = await client
    .from('player_progress')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (checkRes.error) {
    throw new Error(checkRes.error.message);
  }

  const current = checkRes.data as DbProgressRow;
  if (current.season_zero_imported) {
    throw new Error('Season 0 has already been imported and can only run once.');
  }

  // 2. Upsert targets with onConflict 'user_id,dedupe_key' and ignoreDuplicates
  const targetRows = preview.rows.map((row) => ({
    user_id: userId,
    company: row.company,
    role: row.role,
    source: row.source,
    job_url: row.jobUrl,
    status: row.status,
    pings_sent: row.pingsSent,
    location: 'Remote',
    match_rating: null,
    anchor_hold: false,
    spotted_at: row.lastActivityAt,
    last_activity_at: row.lastActivityAt,
    dedupe_key: row.dedupeKey,
  }));

  const upsertRes = await client.from('targets').upsert(targetRows, {
    onConflict: 'user_id,dedupe_key',
    ignoreDuplicates: true,
  });

  if (upsertRes.error) {
    throw new Error(upsertRes.error.message);
  }

  // 3. Update player_progress LAST (never touch weekly_matches_played or streak_weeks)
  const nextArmorShards = current.armor_shards + preview.rejections;
  const newlyEarnedBadges =
    Math.floor(nextArmorShards / SHARDS_PER_ARMOR_BADGE) -
    Math.floor(current.armor_shards / SHARDS_PER_ARMOR_BADGE);

  const updateRes = await client
    .from('player_progress')
    .update({
      season_zero_imported: true,
      season_zero_records: preview.rowCount,
      season_zero_xp: preview.seasonZeroXp,
      xp: current.xp + preview.seasonZeroXp,
      armor_shards: nextArmorShards,
      rejection_armor_badges: current.rejection_armor_badges + newlyEarnedBadges,
      clutch_rounds_logged: current.clutch_rounds_logged + preview.interviews,
      pings_logged: current.pings_logged + preview.pings,
    })
    .eq('user_id', userId)
    .eq('season_zero_imported', false)
    .select('*')
    .single();

  if (updateRes.error) {
    throw new Error(updateRes.error.message);
  }

  return mapProgress(updateRes.data as DbProgressRow);
}
