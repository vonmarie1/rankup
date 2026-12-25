import type { TargetItem } from '../types/rankup';
import { NO_COMPANY, statusLabel } from './jobs';

const APPLIED = ['match_played', 'ping_sent', 'gone_dark', 'clutch_round', 'round_lost', 'match_won'];
const NIGHT = /night ?shift|graveyard|us hours|flexible hours|own (hours|schedule)|async/i;
// Office hours in these places are daytime in the Philippines.
const DAYTIME_PLACES = /\b(perth|sydney|melbourne|brisbane|adelaide|australia|australian|new zealand|auckland|singapore|AEST|AEDT|AWST)\b/i;
const OLD_POST_DAYS = 30;

const words = (name: string) =>
  name.toLowerCase().replace(/\b(inc|llc|ltd|corp|co|company|group|solutions|services|philippines|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Reasons to think twice, shown at the top of a job before you spend time on it. */
export function jobWarnings(job: TargetItem, all: TargetItem[]): Array<{ title: string; text: string }> {
  const out: Array<{ title: string; text: string }> = [];
  const company = job.company === NO_COMPANY ? '' : words(job.company);
  const before = company && all.find((other) => other.id !== job.id && APPLIED.includes(other.status) && words(other.company) === company);
  if (before) out.push({ title: 'You applied to this company before:', text: `${before.role}, now marked ${statusLabel(before)}.` });

  const detail = job.sentinelDetail;
  const setup = detail?.work_setup;
  if (setup?.kind === 'onsite' || setup?.kind === 'hybrid') out.push({ title: setup.kind === 'onsite' ? 'Office job:' : 'Part office, part home:', text: setup.quote });

  const day = detail?.gaps.find((gap) => /\(daytime\)/.test(gap));
  const post = `${job.location}\n${job.jobDescription ?? ''}`;
  const place = DAYTIME_PLACES.exec(post);
  if (day) out.push({ title: 'Day shift:', text: `${day}.` });
  else if (place && !NIGHT.test(post) && detail?.parts.schedule?.score !== 10) out.push({ title: 'Probably day shift:', text: `the post mentions ${place[0]}, where office hours are daytime in the Philippines.` });

  if (job.postedConfirmed && (job.daysSincePosted ?? 0) >= OLD_POST_DAYS) out.push({ title: 'Old post:', text: 'it may already be filled.' });
  return out;
}
