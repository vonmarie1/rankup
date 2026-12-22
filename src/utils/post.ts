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
  [/^(nice[- ]to[- ]haves?\b.*|bonus( points)?|high priority|preferred|preferred (skills|qualifications|experience|background)|pluses)$/i, 'nice'],
  [/^((ideal|the ideal)\b|the (creator|candidate|applicant|person)$)/i, 'profile'],
  [/^(([\w&/-]+ ){0,3}(qualifications?|skills|experience)( (required|needed|preferred))?|what (we are|we're|we’re) looking for.*|what you('ll|’ll)? (bring|need|have).*|who you are|about you|you (have|are)|this (position|role|job) (suits|is for) you.*)$/i, 'qualifications'],
  [/^(([\w&/-]+ ){0,3}requirements?|must[- ]haves?|application software.*|(required )?tools|job posting details|work schedule|internal training requirement)$/i, 'requirements'],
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

/** `standsAlone` means the line looks set apart: it follows a gap, or the post marks its lists with dashes. */
function readHeading(line: string, standsAlone: boolean): { section: Section; rest: string } | null {
  if (/^[-•*]\s/.test(line)) return null;
  const inline = /^([^:]{3,60}):\s+(\S.*)$/.exec(line);
  const title = (inline ? inline[1] : line).replace(/:$/, '').trim();
  if (title.length > 70) return null;
  const known = HEADINGS.find(([pattern]) => pattern.test(title));
  if (inline) return known?.[1] === 'apply' ? { section: 'apply', rest: inline[2] } : null;
  if (known && !/[.!?]$/.test(title)) return { section: known[1], rest: '' };
  const letters = title.replace(/[^a-z]/gi, '');
  if (line.endsWith(':')) return { section: 'other', rest: '' };
  const looksLikeTitle =
    standsAlone && (
    (letters.length > 3 && letters === letters.toUpperCase()) ||
    (/^[A-Z]/.test(title) && !/[.!?,;]$/.test(title) && title.split(/\s+/).length <= 7));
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
  // Short names like RAM stay in capitals.
  return name.length <= 4 ? line : `${name.charAt(0)}${name.slice(1).toLowerCase()}: ${value}`;
}

const STUCK_HEADING =
  /(^|\n|[.!?)]|[a-z]{3})(must[- ]haves?|high priority|nice[- ]to[- ]haves?|preferred(?: qualifications| skills)?|key responsibilities|responsibilities|required experience|relevant technical experience|technical requirements|(?:minimum |basic )?qualifications|(?:job )?requirements|required skills|skills|what you(?:'ll|’ll)? (?:bring|need|do)|what we(?:'re|’re| are) looking for|who you are|about you|benefits|perks|what we offer|how to apply|about the (?:role|company|job))(:?)(?=[A-Z][a-z])/gi;
const NAMES = /PowerPoint|QuickBooks|ActiveCampaign|OnlineJobs|BigCommerce|SalesForce|CloudFlare|ElasticSearch/;

/** Puts line breaks back in a post that was pasted without them ("Must HaveProven, hands-on use"). */
export function repairLines(post: string): string {
  const stuck = post.match(/[a-z)][.!?](?=[A-Z][a-z])/g)?.length ?? 0;
  if (stuck < 3) return post;
  return post
    .replace(STUCK_HEADING, (match: string, before: string, title: string, colon: string) =>
      // The search ignores capitals, so make sure this really starts like a heading.
      /^[A-Z]/.test(title) ? `${before}\n\n${title}${colon}\n` : match,
    )
    .replace(/([A-Za-z)%][.!?])(?=[A-Z](?:[a-z]|\s))/g, '$1\n')
    .replace(/([a-z]:)(?=[A-Z][a-z])/g, '$1\n')
    .replace(/([a-z]{4,}|\))(?=[A-Z][a-z]{2,}|[A-Z]{2,}[:/ ])/g, (end: string, _run: string, at: number, all: string) =>
      NAMES.test(all.slice(Math.max(0, at - 8), at + end.length + 10)) ? end : `${end}\n`,
    );
}

export function splitPost(post: string | null | undefined): PostParts {
  const found: Record<Section, string[]> = {
    qualifications: [], nice: [], profile: [], requirements: [], apply: [], other: [],
  };
  const lines = repairLines(post ?? '')
    .replace(/(Details)?Originally posted on Himalayas\s*$/i, '')
    .replace(/\r/g, '')
    .replace(/^[-•*]\s*\n+/gm, '- ')
    .split('\n')
    .map((line) => line.trim());
  const hasBullets = lines.filter((line) => /^[-•*]\s/.test(line)).length >= 3;

  let section: Section = 'other';
  const applyLines: string[] = [];
  // Text copied from LinkedIn loses its bullets, so plain lines count when a section has no bullets.
  let block: { bullets: string[]; plain: string[] } = { bullets: [], plain: [] };
  const closeBlock = () => {
    found[section].push(...(block.bullets.length > 0 ? block.bullets : block.plain));
    block = { bullets: [], plain: [] };
  };
  let afterGap = true;
  for (const line of lines) {
    if (!line) {
      afterGap = true;
      continue;
    }
    const standsAlone = afterGap || hasBullets;
    afterGap = false;
    if (/^[*_=-]{4,}$/.test(line)) {
      closeBlock();
      section = 'other';
      continue;
    }
    // A long line ending in a colon introduces the list below it. It isn't a new heading.
    if (line.endsWith(':') && line.split(/\s+/).length > 5 && !HEADINGS.some(([pattern]) => pattern.test(line.slice(0, -1)))) continue;
    const heading = readHeading(line, standsAlone);
    let text = line;
    if (heading) {
      closeBlock();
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
    const tidy = section === 'requirements' ? tidyField(text) : text;
    if (tidy) (isBullet ? block.bullets : block.plain).push(tidy);
  }
  closeBlock();

  const main = found.qualifications.length > 0 ? found.qualifications : found.profile;
  return {
    qualifications: unique([...main, ...found.nice.map((item) => `${item} (nice to have)`)]),
    requirements: unique(found.requirements),
    howToApply: unique([...found.apply, ...applyLines]).filter((s) => !LOGGED_IN.test(s) && !/let the magic/i.test(s)),
  };
}

/** Scorer reads any layout, so its lists come first. The app's own reader fills in when Scorer has none. */
export function jobParts(detail: SentinelDetail | null, post: string | null | undefined): PostParts {
  const own = splitPost(post);
  const lists = detail?.post;
  if (!lists) return own;
  const qualifications = unique([...lists.qualifications, ...lists.nice_to_have.map((item) => `${item} (nice to have)`)]);
  const requirements = unique(lists.requirements);
  const found = qualifications.length + requirements.length > 0;
  return {
    qualifications: found ? qualifications : own.qualifications,
    requirements: found ? requirements : own.requirements,
    howToApply: lists.how_to_apply.length > 0 ? unique(lists.how_to_apply) : own.howToApply,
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
