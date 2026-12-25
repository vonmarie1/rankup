// The demo build swaps this file in for src/lib/rankupApi.ts.
// Everything stays in this browser tab, and refreshing the page starts over.
import type { ApplicationPack } from '../types/pack';
import type { WorkspacePayload } from '../lib/rankupApi';
import type { AgentId, AgentRequestItem, MatchLogEntry, NewJobInput, PlayerProgress, TargetItem, TargetStatus } from '../types/rankup';
import { NO_COMPANY } from '../utils/jobs';
import { samplePack } from './pack';
import { foundJobs, makeJob, SAMPLE_POST, SAMPLE_SCORE, scoreOf, startingJobs, TYPED_SCORE } from './jobs';

export type { WorkspacePayload };

const FINDER_MS = 5000;
const SCORER_MS = 4000;

let jobs = startingJobs();
let packs: ApplicationPack[] = [];
let contactLine = '';
let finderHasRun = false;
let requests: AgentRequestItem[] = [];
let progress: PlayerProgress = {
  season: 1, xp: 0, weeklyMatchesPlayed: 3, weeklyQuestTarget: 5, weekStartDate: '', streakWeeks: 2, armorShards: 0, rejectionArmorBadges: 0,
  seasonZero: { imported: false, recordsImported: 0, xpAwarded: 0, countedOnce: true }, clutchRoundsLogged: 1, pingsLogged: 0, seasonComplete: false,
};
const logs: MatchLogEntry[] = [];

const clock = (minutesAgo: number) =>
  new Date(Date.now() - minutesAgo * 60000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function log(agentId: AgentId, result: string, reason: string, job?: TargetItem, minutesAgo = 0) {
  const time = clock(minutesAgo);
  logs.unshift({ id: String(logs.length + 1), time, manilaTime: time, agentId, agentName: '', model: '', costUsd: 0, result, reason, targetCode: job?.code });
}

log('scout', 'found_6', 'Checked 58 jobs: 31 repeats, 12 not automation, 5 too senior, 1 scam, 3 other filters. 4 added to the board, 2 waiting for their post.', undefined, 65);
jobs.slice(0, 4).forEach((job, i) => log('sentinel', `scored_${job.matchRating}`, job.sentinelSummary, job, 63 - i));

const copy = <T,>(value: T): T => structuredClone(value);
const open = () => requests.filter((req) => req.status === 'pending' || req.status === 'processing').reverse();
const latestScout = () => [...requests].reverse().find((req) => req.requestType === 'scout_now') ?? null;

function finish(req: AgentRequestItem) {
  if (req.requestType === 'scout_now') {
    const found = finderHasRun ? [] : foundJobs();
    finderHasRun = true;
    jobs = [...found, ...jobs];
    log('scout', `found_${found.length}`, found.length ? 'Checked 24 jobs: 15 repeats, 5 not automation, 2 too senior. 1 added to the board, 1 waiting for its post.' : 'Checked 24 jobs: all of them are already here.');
    for (const job of found) if (job.matchRating !== null) log('sentinel', `scored_${job.matchRating}`, job.sentinelSummary, job);
  } else if (req.requestType === 'make_pack') {
    const job = jobs.find((item) => item.dbId === req.targetId);
    if (job) {
      packs = [samplePack(job), ...packs.filter((p) => p.targetId !== job.dbId)];
      log('support', 'pack_ready', 'Picked 3 projects and 11 lines. One page. Everything passed.', job);
    }
  } else {
    const job = jobs.find((item) => item.dbId === req.targetId);
    if (job) {
      // Jobs that came with a score keep it when you ask Scorer to read them again.
      if (job.matchRating === null) Object.assign(job, scoreOf(job.jobDescription?.trim() === SAMPLE_POST.trim() ? SAMPLE_SCORE : TYPED_SCORE));
      log('sentinel', `scored_${job.matchRating}`, job.sentinelSummary, job);
    }
  }
  req.status = 'done';
}

export async function loadWorkspaceData(_userId: string): Promise<WorkspacePayload> {
  return copy({ packs, contactLine, targets: jobs, logs, progress, pendingRequests: open(), latestScoutRequest: latestScout() });
}

export async function loadRequestResults(_userId: string, ids: number[]): Promise<AgentRequestItem[]> {
  return copy(requests.filter((req) => ids.includes(req.id)));
}

export async function pollAgentRequests(_userId: string) {
  return copy({ pendingRequests: open(), latestScoutRequest: latestScout() });
}

export async function createManualTarget(input: NewJobInput): Promise<TargetItem> {
  const job = makeJob({
    company: input.company.trim() || NO_COMPANY, role: input.role.trim(), source: input.source, location: 'Location not listed', posted: input.postAge, post: input.jobDescription.trim(),
  });
  job.jobUrl = input.jobUrl.trim() || null;
  job.postedConfirmed = input.postAge !== null;
  jobs = [job, ...jobs];
  return copy(job);
}

export async function updateTargetRow(
  dbId: number,
  _userId: string,
  patch: { status?: TargetStatus; anchor_hold?: boolean; pings_sent?: number; last_activity_at?: string; job_description?: string; posted_at?: string; posted_confirmed?: boolean },
): Promise<TargetItem> {
  const job = jobs.find((item) => item.dbId === dbId);
  if (!job) throw new Error('that job is gone.');
  if (patch.status) job.status = patch.status;
  if (patch.anchor_hold !== undefined) job.anchorHold = patch.anchor_hold;
  if (patch.pings_sent !== undefined) job.pingsSent = patch.pings_sent;
  if (patch.job_description !== undefined) job.jobDescription = patch.job_description;
  if (patch.posted_at) job.daysSincePosted = Math.round((Date.now() - Date.parse(patch.posted_at)) / 86400000);
  if (patch.posted_confirmed !== undefined) job.postedConfirmed = patch.posted_confirmed;
  if (patch.last_activity_at) job.daysSinceLastActivity = Math.floor((Date.now() - Date.parse(patch.last_activity_at)) / 86400000);
  return copy(job);
}

export async function savePack(_userId: string, pack: ApplicationPack): Promise<void> {
  packs = packs.map((p) => (p.targetId === pack.targetId ? copy(pack) : p));
}

export async function saveContactLine(_userId: string, line: string): Promise<void> {
  contactLine = line;
}

export async function deleteTargetRow(dbId: number, _userId: string): Promise<void> {
  jobs = jobs.filter((job) => job.dbId !== dbId);
}

export async function queueAgentRequest(input: { requestType: 'scout_now' | 'score_target' | 'make_pack'; targetId?: number | null; payload?: Record<string, unknown> }): Promise<AgentRequestItem> {
  const req: AgentRequestItem = {
    id: requests.length + 1, requestType: input.requestType, targetId: input.targetId ?? null, status: 'processing', errorMessage: null, createdAt: clock(0), createdMs: Date.now(), processedAt: null,
  };
  requests = [...requests, req];
  window.setTimeout(() => finish(req), input.requestType === 'scout_now' ? FINDER_MS : SCORER_MS);
  return copy(req);
}

export async function savePlayerProgress(_userId: string, next: PlayerProgress): Promise<PlayerProgress> {
  progress = copy(next);
  return copy(progress);
}
