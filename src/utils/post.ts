import type { SentinelDetail } from '../types/rankup';

export interface PostParts {
  qualifications: string[];
  requirements: string[];
  howToApply: string[];
}

type Section = 'qualifications' | 'nice' | 'profile' | 'requirements' | 'apply' | 'other';

// First match wins. "profile" is only used when a post has no clearer qualifications.
const HEADINGS: Array<[RegExp, Section]> = [
  [/^(application instructions|how to apply|to apply|application process|next steps?)\b/i, 'apply'],
  [/^(nice[- ]to[- ]haves?|bonus|preferred (skills|qualifications)|pluses)\b/i, 'nice'],
  [/^((ideal|the ideal)\b|the (creator|candidate|applicant|person)\b)/i, 'profile'],
  [/^((minimum |basic |key |required )?(qualifications?|skills|experience)\b|what (we are|we're|we’re) looking for|what you('ll|’ll)? (bring|need|have)|who you are|about you\b|you (have|are)\b|this (position|role|job) (suits|is for) you)/i, 'qualifications'],
  [/^((job |key |role )?requirements?\b|must[- ]haves?|application software|(required )?tools\b|job posting details|work schedule|role summary & requirements|internal training requirement)/i, 'requirements'],
];

const APPLY_LINE =
  /\b(please|kindly)\b.*\b(send|submit|email|apply|include|attach|fill)\b|\bsend (us|your)\b|\bapply (via|through|at|by|here)\b|^to apply\b|\bclick apply\b|\bnext step of the hiring\b|\bapplicants will be asked\b/i;
// Lines employers use to check that you read the whole post.
const HIDDEN_LINE =
  /\b(start|begin) (your|the) (message|application|cover letter|email|proposal|subject)|\bsubject line\b|\b(include|mention|write|type|add|use) (the|this) (word|phrase|code|number|answer)|\b(so|to show|to prove|shows?) (that )?(we know )?you('ve|’ve| have)? (actually )?read\b|\banswer (this|the following) question/i;
// Normal steps that Scorer sometimes marks as hidden.
const NORMAL_STEP = /team portal|click apply|\blog ?in\b|upload your resume|valid email address/i;
const LOGGED_IN = /just logged in/i;
const SKIP_FIELD = /^(number of|gender|reporting to|required service|client industry|region|title|category|location)/i;
const EMPTY_VALUE = /^(any|none|n\/a|tbd|to be determined)$/i;

function readHeading(line: string): { section: Section; rest: string } | null {
  if (/^[-•*]\s/.test(line)) return null;
  const inline = /^([^:]{3,60}):\s+(\S.*)$/.exec(line);
  const title = (inline ? inline[1] : line).replace(/:$/, '').trim();
  if (title.length > 70) return null;
  const known = HEADINGS.find(([pattern]) => pattern.test(title));
  if (inline) return known?.[1] === 'apply' ? { section: 'apply', rest: inline[2] } : null;
  if (known && !/[.!?]$/.test(title)) return { section: known[1], rest: '' };
  const letters = title.replace(/[^a-z]/gi, '');
  const looksLikeTitle =
    line.endsWith(':') ||
    (letters.length > 3 && letters === letters.toUpperCase()) ||
    (/^[A-Z]/.test(title) && !/[.!?,;]$/.test(title) && title.split(/\s+/).length <= 7);
  return looksLikeTitle ? { section: 'other', rest: '' } : null;
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
const same = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = same(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "SHIFT HOURS: Flexible" becomes "Shift hours: Flexible". Empty fields are dropped. */
function tidyField(line: string): string | null {
  const field = /^([A-Z][^:]{2,45}):\s*(.+)$/.exec(line);
  if (!field) return line;
  const [, name, value] = field;
  if (SKIP_FIELD.test(name) || EMPTY_VALUE.test(value.trim())) return null;
  return `${name.charAt(0)}${name.slice(1).toLowerCase()}: ${value}`;
}

export function splitPost(post: string | null | undefined): PostParts {
  const found: Record<Section, string[]> = {
    qualifications: [], nice: [], profile: [], requirements: [], apply: [], other: [],
  };
  const lines = (post ?? '')
    .replace(/(Details)?Originally posted on Himalayas\s*$/i, '')
    .replace(/\r/g, '')
    .replace(/^[-•*]\s*\n+/gm, '- ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let section: Section = 'other';
  const applyLines: string[] = [];
  for (const line of lines) {
    if (/^[*_=-]{4,}$/.test(line)) {
      section = 'other';
      continue;
    }
    const heading = readHeading(line);
    let text = line;
    if (heading) {
      section = heading.section;
      if (!heading.rest) continue;
      text = heading.rest;
    }
    const isBullet = /^[-•*]\s/.test(text);
    text = text.replace(/^[-•*]\s*/, '');
    if (section === 'apply') {
      found.apply.push(...sentences(text));
      continue;
    }
    applyLines.push(...sentences(text).filter((s) => APPLY_LINE.test(s)));
    const isField = section === 'requirements' && /^[A-Z][^:]{2,45}:\s*\S/.test(text);
    if (isBullet || isField) {
      const tidy = section === 'requirements' ? tidyField(text) : text;
      if (tidy) found[section].push(tidy);
    }
  }

  const main = found.qualifications.length > 0 ? found.qualifications : found.profile;
  return {
    qualifications: unique([...main, ...found.nice.map((item) => `${item} (nice to have)`)]),
    requirements: unique(found.requirements),
    howToApply: unique([...found.apply, ...applyLines]).filter((s) => !LOGGED_IN.test(s) && !/let the magic/i.test(s)),
  };
}

/** Scorer's hidden instructions without the normal steps, plus any the app spots itself. */
export function hiddenInstructions(detail: SentinelDetail | null, post: string | null | undefined): string[] {
  const fromScorer = (detail?.hidden_instructions ?? []).filter((step) => !NORMAL_STEP.test(step));
  const spotted = (post ?? '')
    .split('\n')
    .flatMap((line) => sentences(line.replace(/^\s*[-•*]\s*/, '')))
    .filter((s) => HIDDEN_LINE.test(s) && !fromScorer.some((step) => same(s).includes(same(step)) || same(step).includes(same(s))));
  return unique([...fromScorer, ...spotted]);
}
