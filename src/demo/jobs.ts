import type { SentinelDetail, SentinelPartKey, TargetItem, TargetStatus } from '../types/rankup';
import { SAMPLE_POST } from '../utils/demo';

// Every company, post and score in this folder is made up.
type Parts = Record<SentinelPartKey, [score: number, quote: string]>;
type Score = Omit<SentinelDetail, 'version' | 'band' | 'parts' | 'model' | 'scored_at'> & { parts: Parts };

const WEIGHTS: Record<SentinelPartKey, number> = { skills: 0.4, seniority: 0.2, schedule: 0.15, pay: 0.15, track: 0.1 };

export function scoreOf(score: Score): Pick<TargetItem, 'matchRating' | 'sentinelDetail' | 'sentinelSummary'> {
  const keys = Object.keys(WEIGHTS) as SentinelPartKey[];
  const matchRating = Math.round(keys.reduce((sum, key) => sum + score.parts[key][0] * WEIGHTS[key] * 10, 0));
  return {
    matchRating,
    sentinelSummary: score.summary,
    sentinelDetail: {
      ...score,
      version: 9,
      band: '',
      model: '',
      scored_at: '',
      parts: Object.fromEntries(keys.map((key) => [key, { score: score.parts[key][0], quote: score.parts[key][1] }])),
    },
  };
}

const postText = (intro: string, score: Score) => {
  const list = (title: string, items: string[]) => (items.length ? `\n\n${title}\n${items.map((item) => `- ${item}`).join('\n')}` : '');
  const post = score.post!;
  return `${intro}${list('Qualifications', [...post.qualifications, ...post.nice_to_have])}${list('Requirements', post.requirements)}${list('How to apply', [...post.how_to_apply, ...score.hidden_instructions])}`;
};

let nextId = 1;
export function makeJob(job: {
  company: string;
  role: string;
  source: string;
  location?: string;
  status?: TargetStatus;
  posted?: number | null;
  quietDays?: number;
  hold?: boolean;
  intro?: string;
  post?: string;
  score?: Score;
}): TargetItem {
  const id = nextId++;
  return {
    id: String(id),
    dbId: id,
    code: `JOB-${String(id).padStart(3, '0')}`,
    company: job.company,
    role: job.role,
    location: job.location ?? 'Remote',
    source: job.source,
    jobUrl: null,
    jobDescription: job.post ?? (job.score && job.intro ? postText(job.intro, job.score) : ''),
    postedAt: null,
    daysSincePosted: job.posted === undefined ? 1 : job.posted,
    matchRating: null,
    status: job.status ?? 'target_spotted',
    spottedAt: '',
    updatedAt: '',
    sentinelSummary: '',
    sentinelDetail: null,
    daysSinceLastActivity: job.quietDays ?? 0,
    pingsSent: 0,
    anchorHold: job.hold ?? false,
    ...(job.score ? scoreOf(job.score) : {}),
  };
}

const none = { hidden_instructions: [], red_flags: [], work_setup: { kind: 'remote', quote: 'fully remote' } };

export const SAMPLE_SCORE: Score = {
  ...none,
  summary: 'A clear n8n building job with open hours and a small experience ask.',
  reasons: ['The main duty is building n8n workflows', 'You choose your own hours'],
  gaps: ['The booking system is not named, so ask which one it is'],
  hidden_instructions: ['Start your message with the word COMPASS'],
  parts: {
    skills: [9, 'Build n8n workflows that sort booking emails'],
    seniority: [8, '1 year of experience with n8n, Zapier or Make'],
    schedule: [10, 'Set your own hours'],
    pay: [8, '$7 per hour'],
    track: [10, 'AI automation builder'],
  },
  post: {
    qualifications: ['1 year of experience with n8n, Zapier or Make', 'Comfortable reading API documentation'],
    nice_to_have: [],
    requirements: ['Fully remote', 'Set your own hours'],
    how_to_apply: ['Send a short video of one workflow you built'],
  },
};

/** For a post a visitor types in. The demo has no AI behind it, so it says so. */
export const TYPED_SCORE: Score = {
  ...none,
  work_setup: null,
  summary: "This is an example score. The demo doesn't read what you paste. In the real app, Gemini reads the post and compares it with a profile.",
  reasons: [],
  gaps: [],
  parts: { skills: [7, 'Example'], seniority: [7, 'Example'], schedule: [7, 'Example'], pay: [7, 'Example'], track: [7, 'Example'] },
};

export const startingJobs = (): TargetItem[] => [
  makeJob({
    company: 'Moonlight Clinics', role: 'AI Automation Specialist', source: 'LinkedIn', location: 'Philippines (Remote)',
    intro: 'We run three small clinics and want to stop copying data by hand.',
    score: {
      ...none,
      summary: 'Strong match. Most of the work is building n8n workflows with an AI step.',
      reasons: ['n8n is the main tool', 'Asks for work samples instead of a degree'],
      gaps: ['No experience with clinic software yet'],
      hidden_instructions: ['Use the subject line "Less copy and paste"'],
      parts: {
        skills: [9, 'Build and maintain n8n workflows with AI steps'], seniority: [8, '1 to 2 years building automations'],
        schedule: [8, '10 AM to 7 PM Philippine time'], pay: [8, '₱45,000 to ₱60,000 per month'], track: [10, 'AI Automation Specialist'],
      },
      post: {
        qualifications: ['1 to 2 years building automations', 'Has used n8n, Zapier or Make'], nice_to_have: ['Basic JavaScript'],
        requirements: ['10 AM to 7 PM Philippine time', 'Stable internet of 25 Mbps or more'], how_to_apply: ['Send two workflows you built, with a short note on each'],
      },
    },
  }),
  makeJob({
    company: 'Blue Teapot Agency', role: 'Workflow Automation Builder', source: 'OnlineJobs.ph', posted: 2,
    intro: 'We build websites for tea shops and need help connecting our tools.',
    score: {
      ...none,
      summary: 'Good match with flexible hours. Pay is on the lower side.',
      reasons: ['Zapier and Google Sheets work every day', 'Hours are flexible'], gaps: ['Pay is below the profile target'],
      parts: {
        skills: [8, 'Connect our forms, sheets and CRM with Zapier'], seniority: [9, 'Entry level is fine'],
        schedule: [9, 'Work any 4 hours of the day'], pay: [4, '$4 per hour'], track: [10, 'Automation builder'],
      },
      post: { qualifications: ['Has used Zapier or Make'], nice_to_have: ['HubSpot'], requirements: ['4 hours a day, any time'], how_to_apply: ['Tell us about one automation that saved someone time'] },
    },
  }),
  makeJob({
    company: 'Copper Fern Studio', role: 'Automation Associate', source: 'JobStreet', location: 'Taguig City', posted: 3,
    intro: 'Join our growing operations team in Taguig.',
    score: {
      ...none,
      summary: 'The work fits, but part of the week is in the office.',
      reasons: ['Builds internal workflows', 'Training is included'], gaps: ['Needs 3 office days a week'],
      work_setup: { kind: 'hybrid', quote: 'You will work from our Taguig office 3 days a week' },
      parts: {
        skills: [7, 'Build approval flows in Power Automate'], seniority: [9, 'Fresh graduates are welcome'],
        schedule: [7, '9 AM to 6 PM'], pay: [6, '₱30,000 per month'], track: [5, 'Supports the operations team'],
      },
      post: { qualifications: ['Fresh graduates are welcome', 'Good with spreadsheets'], nice_to_have: ['Power Automate'], requirements: ['3 days a week in our Taguig office'], how_to_apply: ['Apply with your resume'] },
    },
  }),
  makeJob({
    company: 'Quick Lantern Media', role: 'AI Assistant Operator', source: 'Facebook group', posted: 1,
    intro: 'Earn fast from home with our AI system.',
    score: {
      ...none,
      summary: 'Low match, and the post has warning signs.',
      reasons: ['Work from home'], gaps: ['No real duties are listed'],
      red_flags: ['Asks for a training fee before you start', 'Pay is commission only'],
      parts: {
        skills: [2, 'Use our AI system to earn'], seniority: [8, 'No experience needed'],
        schedule: [6, 'Any time'], pay: [0, 'Commission only'], track: [2, ''],
      },
      post: { qualifications: ['No experience needed'], nice_to_have: [], requirements: ['Pay a small training fee'], how_to_apply: ['Message our recruiter'] },
    },
  }),
  makeJob({ company: 'Tiny Harbor Tours', role: 'AI Automation Builder', source: 'LinkedIn', location: 'Philippines (Remote)', posted: 0 }),
  makeJob({ company: 'Saltwind Logistics', role: 'n8n Workflow Developer', source: 'JobStreet', location: 'Cebu City (Remote)', posted: 1 }),
  makeJob({
    company: 'Lantern and Loaf', role: 'CRM Automation Assistant', source: 'LinkedIn', status: 'locked_in', posted: 4,
    intro: 'We help bakeries keep in touch with their customers.',
    score: {
      ...none, summary: 'Good match for CRM and email automation.', reasons: ['CRM automation is the main duty'], gaps: ['Klaviyo is new'],
      parts: { skills: [7, 'Set up customer follow-ups in our CRM'], seniority: [8, '1 year of CRM work'], schedule: [8, '4 hours of overlap with London'], pay: [7, '$6 per hour'], track: [10, 'CRM automation'] },
      post: { qualifications: ['1 year of CRM work'], nice_to_have: ['Klaviyo'], requirements: ['4 hours of overlap with London'], how_to_apply: ['Send your resume and a short voice note'] },
    },
  }),
  makeJob({
    company: 'Paper Kite Homes', role: 'Automation Specialist', source: 'OnlineJobs.ph', status: 'match_played', posted: 18, quietDays: 15,
    intro: 'We manage holiday homes and answer many of the same questions.',
    score: {
      ...none, summary: 'Good match for chatbots and booking workflows.', reasons: ['Chatbot and booking work'], gaps: ['Weekend shifts now and then'],
      parts: { skills: [8, 'Build a chatbot that answers guest questions'], seniority: [8, '1 year of experience'], schedule: [6, 'Some weekends'], pay: [7, '$6 per hour'], track: [10, 'Automation Specialist'] },
      post: { qualifications: ['1 year of experience'], nice_to_have: [], requirements: ['Some weekends'], how_to_apply: ['Answer the three questions in the form'] },
    },
  }),
  makeJob({
    company: 'Green Otter Learning', role: 'AI Workflow Assistant', source: 'LinkedIn', status: 'clutch_round', posted: 12, quietDays: 2,
    intro: 'We make short online courses for small teams.',
    score: {
      ...none, summary: 'Strong match with training included.', reasons: ['Builds AI workflows', 'Training is included'], gaps: [],
      parts: { skills: [8, 'Build AI workflows for our course team'], seniority: [9, 'Juniors welcome'], schedule: [8, 'Flexible hours'], pay: [7, '$6 per hour'], track: [10, 'AI workflows'] },
      post: { qualifications: ['Juniors welcome'], nice_to_have: [], requirements: ['Flexible hours'], how_to_apply: ['Send one sample'] },
    },
  }),
];

/** What Finder brings in when a visitor presses Find jobs. */
export const foundJobs = (): TargetItem[] => [
  makeJob({
    company: 'Pebble and Pine', role: 'No-code Automation Builder', source: 'OnlineJobs.ph', location: 'Remote', posted: 0,
    intro: 'We sell handmade furniture and want our orders to flow on their own.',
    score: {
      ...none, summary: 'Strong match. Order workflows in Make and Airtable.', reasons: ['Automation is the whole job', 'Open to any time zone'], gaps: ['Airtable is new'],
      parts: { skills: [8, 'Automate our orders in Make and Airtable'], seniority: [8, '1 year or a good portfolio'], schedule: [10, 'Any time zone'], pay: [9, '$9 per hour'], track: [10, 'Automation Builder'] },
      post: { qualifications: ['1 year of experience or a good portfolio'], nice_to_have: ['Airtable'], requirements: ['Any time zone'], how_to_apply: ['Send a link to your portfolio'] },
    },
  }),
  makeJob({ company: 'Marble Cat Accounting', role: 'AI Integration Specialist', source: 'LinkedIn', location: 'Philippines (Remote)', posted: 0 }),
];

export { SAMPLE_POST };
