import type { AgentId, TargetItem, TargetStatus } from '../types/rankup';

export const MAX_NEW_JOBS = 10;
// Jobs from alert emails wait here until you paste their post. They don't use a board slot.
export const MAX_WAITING_JOBS = 20;
export const FOLLOW_UP_MIN_DAYS = 14;
export const FOLLOW_UP_MAX_DAYS = 30;
// The database only accepts a weekly goal from 5 to 10.
export const MIN_GOAL = 5;
export const MAX_GOAL = 10;
export const GOOD_SCORE = 70;

export const NO_COMPANY = 'Company not listed';
/** The company, or the title when the post doesn't name one. */
export const jobName = (job: TargetItem) => (job.company === NO_COMPANY ? job.role : job.company);
/** Finder uses the same company|title key, so a job you add by hand won't come back from an alert. */
export function jobKey(company: string, role: string, post: string): string {
  const title = role.trim().toLowerCase();
  if (company.trim()) return `${company.trim().toLowerCase()}|${title}`;
  // Many posts don't name the company. The start of the post tells two of them apart.
  return `|${title}|${post.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 120)}`;
}

export const SITE_GROUPS = ['LinkedIn', 'JobStreet', 'OnlineJobs.ph', 'Others'];

/** The site a job came from. Himalayas, Jobicy and anything you typed yourself count as Others. */
export function siteGroup(job: TargetItem): string {
  const source = job.source.trim().toLowerCase();
  return SITE_GROUPS.find((name) => name.toLowerCase() === source) ?? 'Others';
}

const WAITING: TargetStatus[] = ['match_played', 'gone_dark'];

export function isFollowUpDue(job: TargetItem): boolean {
  return (
    WAITING.includes(job.status) &&
    job.pingsSent === 0 &&
    job.daysSinceLastActivity >= FOLLOW_UP_MIN_DAYS &&
    job.daysSinceLastActivity <= FOLLOW_UP_MAX_DAYS
  );
}

export function isExpiredNoReply(job: TargetItem): boolean {
  return WAITING.includes(job.status) && job.daysSinceLastActivity > FOLLOW_UP_MAX_DAYS;
}

export function isNew(job: TargetItem): boolean {
  return job.status === 'target_spotted';
}

/** No post and no score yet, so Scorer has nothing to read. */
export function lacksPost(job: TargetItem): boolean {
  return job.matchRating === null && !job.jobDescription?.trim();
}

export function isFinished(job: TargetItem): boolean {
  return ['dodged', 'round_lost', 'match_won'].includes(job.status) || isExpiredNoReply(job);
}

export function needsAction(job: TargetItem): boolean {
  return (job.status === 'locked_in' && Boolean(job.anchorHold)) || isFollowUpDue(job);
}

export function statusLabel(job: TargetItem): string {
  if (job.anchorHold && job.status === 'locked_in') return 'On hold';
  if (isExpiredNoReply(job)) return 'No reply';
  const labels: Record<TargetStatus, string> = {
    target_spotted: 'New',
    locked_in: 'Approved',
    dodged: 'Skipped',
    match_played: 'Applied',
    ping_sent: 'Followed up',
    gone_dark: 'No reply yet',
    clutch_round: 'Interview',
    round_lost: 'Rejected',
    match_won: 'Offer',
  };
  return labels[job.status];
}

/** Turn an n8n error into something you can act on. */
export function scorerProblem(message: string | null): string {
  const text = message ?? '';
  if (/too many requests|\b429\b|quota/i.test(text)) return "Gemini's free limit was reached. Try again later.";
  if (/unavailable|overloaded|\b50[0-9]\b/i.test(text)) return 'Gemini is busy. Try again later.';
  if (/timed? ?out|timeout|aborted/i.test(text)) return 'It took too long. Try again.';
  return text ? plain(text) : 'No reason was saved.';
}

/** n8n still saves the helpers' old names, so swap them before showing text. */
export function plain(text: string): string {
  return text.replace(/\bScout\b/g, 'Finder').replace(/\bSentinel\b/g, 'Scorer');
}

/** Alert emails don't say when a job was posted, so an old job can arrive in a new email. */
export function postedLabel(job: TargetItem): string | null {
  const days = job.daysSincePosted;
  if (days === null || days === undefined || !Number.isFinite(days)) return null;
  const fromAlert = siteGroup(job) !== 'Others' && !job.postedConfirmed;
  const what = fromAlert ? 'Alert received' : 'Posted';
  if (days <= 0) return `${what} today`;
  return days === 1 ? `${what} yesterday` : `${what} ${job.postedConfirmed && days > 1 ? 'about ' : ''}${days} days ago`;
}

/** What you can pick when you paste a post. The value is a rough number of days. */
export const POST_AGES: Array<[string, string]> = [['', 'Not sure'], ['0', 'Today'], ['4', 'This week'], ['10', '1 to 2 weeks'], ['21', '2 to 4 weeks'], ['45', 'Over a month']];

export function historyLine(agentId: AgentId, result: string, company?: string): string {
  const raw = result.trim();
  const found = /^found_(\d+)$/i.exec(raw);
  if (found) return `Finder added ${found[1]} ${found[1] === '1' ? 'job' : 'jobs'}`;
  const scored = /^scored_(\d+)$/i.exec(raw);
  if (scored) return `Scorer gave ${company ?? 'a job'} a score of ${scored[1]}`;
  const who = agentId === 'scout' ? 'Finder' : agentId === 'support' ? 'Tailor' : 'Scorer';
  switch (raw.toLowerCase()) {
    case 'pack_ready':
      return `Tailor made an application for ${company ?? 'a job'}`;
    case 'inbox_full':
      return 'Finder stopped because the board is full';
    case 'no_unscored':
      return 'Scorer had nothing to score';
    case 'failed':
    case 'error':
      return `${who} ran into a problem${company ? ` with ${company}` : ''}`;
    default:
      return plain(`${who}: ${raw.replace(/_/g, ' ')}`);
  }
}

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return ['https:', 'http:'].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}
