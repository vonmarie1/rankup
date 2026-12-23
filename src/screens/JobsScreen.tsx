import { useMemo, useState, type FormEvent } from 'react';
import type { JobActions, NewJobInput, SentinelPartKey, TargetItem } from '../types/rankup';
import {
  GOOD_SCORE,
  isExpiredNoReply,
  isFinished,
  isNew,
  lacksPost,
  isSafeHttpUrl,
  siteGroup,
  SITE_GROUPS,
  plain,
  postedLabel,
  statusLabel,
} from '../utils/jobs';
import { IS_DEMO, SAMPLE_POST, SCORE_WAIT } from '../utils/demo';
import { pasteWithLines } from '../utils/paste';
import { hiddenInstructions, jobParts, repairLines } from '../utils/post';

// Shorter than this can't be a full post.
const MIN_POST = 80;

type Tab = 'new' | 'waiting' | 'active' | 'finished';

const PARTS: Array<[SentinelPartKey, string]> = [
  ['skills', 'Skills'],
  ['seniority', 'Experience'],
  ['track', 'Type of work'],
  ['pay', 'Pay'],
  ['schedule', 'Schedule'],
];

// These sites let Rankup show their jobs for free and ask for a link back.
const JOB_SITES: Record<string, string | undefined> = {
  himalayas: 'https://himalayas.app',
  jobicy: 'https://jobicy.com',
};

const ticksKey = (id: string) => `rankup:ticks:${id}`;

function readTicks(id: string): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(ticksKey(id)) ?? '[]');
    return Array.isArray(saved) ? saved.filter((step): step is string => typeof step === 'string') : [];
  } catch {
    return [];
  }
}

function Checklist({ jobId, steps }: { jobId: string; steps: string[] }) {
  const [ticks, setTicks] = useState(() => readTicks(jobId));

  function toggle(step: string) {
    const next = ticks.includes(step) ? ticks.filter((t) => t !== step) : [...ticks, step];
    setTicks(next);
    try {
      window.localStorage.setItem(ticksKey(jobId), JSON.stringify(next));
    } catch {
      // Ticks still work until the page closes.
    }
  }

  return (
    <div className="must-do">
      <strong>Hidden instructions</strong>
      {steps.map((step) => (
        <label key={step}>
          <input type="checkbox" checked={ticks.includes(step)} onChange={() => toggle(step)} />
          <span>{step}</span>
        </label>
      ))}
    </div>
  );
}

function PostSection({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <>
      <h4>{title}</h4>
      {items.length > 0 ? <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="soft">{empty}</p>}
    </>
  );
}

function PlainList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h4>{title}</h4>
      <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </>
  );
}

/** LinkedIn, JobStreet and OnlineJobs.ph don't let apps copy their posts, so you paste them. */
function PastePost({ job, busy, onPost }: { job: TargetItem; busy: boolean; onPost: (id: string, post: string) => void }) {
  const [post, setPost] = useState(SAMPLE_POST);
  return (
    <form
      className="paste-post"
      onSubmit={(e) => {
        e.preventDefault();
        onPost(job.id, post.trim());
      }}
    >
      <label>
        {IS_DEMO ? 'A sample post is filled in. Press Score it to see what happens.' : 'To score this job, open the post, copy all of it and paste it here'}
        <textarea rows={3} value={post} onPaste={pasteWithLines} onChange={(e) => setPost(e.target.value)} />
      </label>
      <button type="submit" className="btn" disabled={busy || post.trim().length < MIN_POST}>Score it</button>
    </form>
  );
}

function JobCard({ job, busy, noRoom, actions, waiting, onPost }: {
  job: TargetItem;
  waiting: boolean;
  onPost: (id: string, post: string) => void;
  busy: boolean;
  noRoom: boolean;
  actions: JobActions;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const detail = job.sentinelDetail;
  const summary = detail ? detail.summary : plain(job.sentinelSummary);
  const url = isSafeHttpUrl(job.jobUrl) ? job.jobUrl : null;
  const post = useMemo(() => jobParts(detail, job.jobDescription), [detail, job.jobDescription]);
  const hidden = useMemo(() => hiddenInstructions(detail, job.jobDescription), [detail, job.jobDescription]);
  const jobSite = JOB_SITES[job.source.trim().toLowerCase()];
  const applied = !isExpiredNoReply(job) && ['match_played', 'ping_sent', 'gone_dark'].includes(job.status);
  const button = (text: string, run: (id: string) => void, main = false, disabled = false) => (
    <button type="button" className={main ? 'btn' : 'btn btn-alt'} disabled={busy || disabled} onClick={() => run(job.id)}>
      {text}
    </button>
  );

  return (
    <article className="card">
      <div className="job-head">
        <div
          className={`score ${job.matchRating !== null && job.matchRating >= GOOD_SCORE ? 'score-good' : ''}`}
          aria-label={job.matchRating === null ? 'Not scored yet' : `Score ${job.matchRating} out of 100`}
        >
          {job.matchRating ?? '?'}
        </div>
        <div>
          <h3>{job.role}</h3>
          <p className="soft">{job.company}{isNew(job) ? '' : ` · ${statusLabel(job)}`}</p>
        </div>
      </div>

      {hidden.length > 0 && !isFinished(job) && <Checklist jobId={job.id} steps={hidden} />}
      {detail && detail.red_flags.length > 0 && (
        <p className="warning"><strong>Be careful:</strong> {detail.red_flags.join('. ')}</p>
      )}

      {(detail?.work_setup?.kind === 'hybrid' || detail?.work_setup?.kind === 'onsite') && (
        <p className="warning">
          <strong>{detail.work_setup.kind === 'onsite' ? 'Office job:' : 'Part office, part home:'}</strong> {detail.work_setup.quote}
        </p>
      )}

      {job.matchRating === null && !isFinished(job) && (
        waiting ? (
          <p className="soft">Scorer will read this in {SCORE_WAIT}.</p>
        ) : job.jobDescription?.trim() ? (
          <div className="actions">
            <button type="button" className="btn btn-alt" disabled={busy} onClick={() => onPost(job.id, job.jobDescription ?? '')}>
              Ask Scorer to read it
            </button>
          </div>
        ) : (
          <PastePost job={job} busy={busy} onPost={onPost} />
        )
      )}

      {job.jobDescription?.trim() && (
        <details>
          <summary>What they want and how to apply</summary>
          <div className="job-details">
            <PostSection title="Qualifications" items={post.qualifications} empty="Not listed on their own. Check the full post." />
            <PostSection title="Requirements" items={post.requirements} empty="Not listed on their own. Check the full post." />
            <PostSection title="How to apply" items={post.howToApply} empty="No special steps found. Use Open post to apply." />
            {hidden.length === 0 && (
              <PostSection title="Hidden instructions" items={[]} empty="None found, but read the full post before you apply." />
            )}
            <details className="post">
              <summary>Full job post</summary>
              <div className="post-text">{repairLines(job.jobDescription)}</div>
            </details>
            {/* Scoring resets the last activity date, so this is only for jobs you haven't applied to yet. */}
            {job.matchRating !== null && (isNew(job) || job.status === 'locked_in') && (
              waiting ? (
                <p className="soft">Scorer is reading this again. It takes {SCORE_WAIT}.</p>
              ) : (
                <button type="button" className="link" disabled={busy} onClick={() => onPost(job.id, job.jobDescription ?? '')}>
                  Ask Scorer to read it again
                </button>
              )
            )}
          </div>
        </details>
      )}

      <details>
        <summary>{job.matchRating === null ? 'More' : 'Why this score'}</summary>
        <div className="job-details">
          {summary && <p>{summary}</p>}
          {detail && (
            <dl className="parts">
              {PARTS.map(([key, label]) => {
                const part = detail.parts[key];
                return (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>
                      <span className="bar" aria-hidden="true"><i style={{ width: `${(part?.score ?? 0) * 10}%` }} /></span>
                      <b>{part ? part.score : '?'}/10</b>
                      <small>{part?.quote || 'Not stated in the post'}</small>
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
          {detail && <PlainList title="Good fit" items={detail.reasons} />}
          {detail && <PlainList title="Missing" items={detail.gaps} />}
          {detail?.model && <p className="fine">Scored by {detail.model}</p>}
          {detail?.backup_reason && <p className="fine">The backup model scored this because the main one failed: {detail.backup_reason}</p>}
          {confirmDelete ? (
            <div className="actions">
              <span>Delete this job for good?</span>
              {button('Delete', actions.remove)}
              <button type="button" className="btn btn-alt" onClick={() => setConfirmDelete(false)}>Keep it</button>
            </div>
          ) : (
            <button type="button" className="link" onClick={() => setConfirmDelete(true)}>Delete this job</button>
          )}
        </div>
      </details>

      <p className="fine job-meta">
        <span>{job.location}</span>
        {jobSite ? (
          <a href={jobSite} target="_blank" rel="noopener">via {job.source}</a>
        ) : (
          <span>{job.source}</span>
        )}
        {postedLabel(job.daysSincePosted) && <span>{postedLabel(job.daysSincePosted)}</span>}
      </p>

      <div className="actions">
        {isNew(job) && <>{button('Approve', actions.approve, true)}{button('Skip', actions.skip)}</>}
        {job.status === 'locked_in' && job.anchorHold && button('Clear hold', actions.clearHold, true)}
        {job.status === 'locked_in' && !job.anchorHold && (
          <>{button('Mark applied', actions.applied, true)}{button('Skip', actions.skip)}</>
        )}
        {applied && (
          <>
            {button('Got an interview', actions.interview, true)}
            {button('I followed up', actions.followedUp)}
            {job.status !== 'gone_dark' && button('No reply', actions.noReply)}
            {button('Rejected', actions.rejected)}
          </>
        )}
        {job.status === 'clutch_round' && (
          <>{button('Got an offer', actions.offer, true)}{button('Rejected', actions.rejected)}</>
        )}
        {job.status === 'dodged' && button(noRoom ? 'No room to put back' : 'Put back', actions.restore, false, noRoom)}
        {url && <a className="btn btn-alt" href={url} target="_blank" rel="noopener noreferrer">Open post</a>}
      </div>
    </article>
  );
}

const ADD_SITES = ['LinkedIn', 'JobStreet', 'OnlineJobs.ph'];

function AddJob({ busy, onAdd, onDone }: {
  busy: boolean;
  onAdd: (input: NewJobInput) => Promise<boolean>;
  onDone: () => void;
}) {
  const [site, setSite] = useState('');
  const [post, setPost] = useState(SAMPLE_POST);
  const tooShort = post.trim().length < MIN_POST;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (tooShort) return;
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const saved = await onAdd({
      company: text('company'),
      role: text('role'),
      source: site === 'Others' ? text('otherSite') : site,
      jobUrl: text('url'),
      jobDescription: post.trim(),
    });
    if (saved) onDone();
  }

  return (
    <form className="card add-job" onSubmit={(e) => void submit(e)}>
      <label className="wide">Job title<input name="role" required pattern=".*\S.*" /></label>
      <label className="wide">
        Full job post
        <textarea name="post" rows={6} required value={post} onPaste={pasteWithLines} onChange={(e) => setPost(e.target.value)} />
        {post.trim() !== '' && tooShort && <span className="fine">Paste the whole post, so Scorer has enough to read.</span>}
      </label>
      <label>
        Where did you find it?
        <select name="source" required value={site} onChange={(e) => setSite(e.target.value)}>
          <option value="" disabled>Choose one</option>
          {[...ADD_SITES, 'Others'].map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      {site === 'Others' && <label>Please specify<input name="otherSite" required pattern=".*\S.*" maxLength={40} placeholder="Facebook group, Upwork, a friend" /></label>}
      <label>Company (optional)<input name="company" /></label>
      <label>Link (optional)<input name="url" type="url" placeholder="https://" /></label>
      <div className="actions">
        <button type="submit" className="btn" disabled={busy || tooShort}>{busy ? 'Saving…' : 'Add and score'}</button>
        <button type="button" className="btn btn-alt" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

export function JobsScreen({ jobs: allJobs, busy, boardFull, waitingFull, actions, waiting, onAdd, onPost }: {
  jobs: TargetItem[];
  busy: boolean;
  boardFull: boolean;
  waitingFull: boolean;
  actions: JobActions;
  waiting: string[];
  onAdd: (input: NewJobInput) => Promise<boolean>;
  onPost: (id: string, post: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('new');
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState('');
  const [site, setSite] = useState('');
  const jobs = site ? allJobs.filter((job) => siteGroup(job) === site) : allJobs;
  const lists: Record<Tab, TargetItem[]> = {
    // Best score on top. Jobs Scorer hasn't read yet come after.
    new: jobs.filter((job) => isNew(job) && !lacksPost(job)).sort((a, b) => (b.matchRating ?? -1) - (a.matchRating ?? -1)),
    waiting: jobs.filter((job) => isNew(job) && lacksPost(job)),
    active: jobs.filter((job) => !isNew(job) && !isFinished(job)),
    finished: jobs.filter(isFinished),
  };
  const tabs: Array<[Tab, string]> = [['new', 'New'], ['waiting', 'Needs the post'], ['active', 'In progress'], ['finished', 'Finished']];

  return (
    <>
      <div className="jobs-top">
        <div className="tabs">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setSent(''); }}>
              {label} {lists[id].length}
            </button>
          ))}
        </div>
        <div className="jobs-tools">
          <select aria-label="Show jobs from" value={site} onChange={(e) => setSite(e.target.value)}>
            <option value="">All sites</option>
            {SITE_GROUPS.map((name) => <option key={name}>{name}</option>)}
          </select>
          {!adding && <button type="button" className="btn btn-alt" onClick={() => setAdding(true)}>Add a job</button>}
        </div>
      </div>
      {adding && <AddJob busy={busy} onAdd={onAdd} onDone={() => { setAdding(false); setTab('new'); setSite(''); }} />}
      {tab === 'new' && boardFull && (
        <p className="soft full-note">The board is full, so Finder is paused. Approve or skip a job to make room. You can still add your own.</p>
      )}
      {tab === 'waiting' && lists.waiting.length > 0 && (
        <p className="soft full-note">
          These came from alert emails, which leave out the full post. Paste a post to get its score.
          Jobs you leave for 14 days are skipped.
        </p>
      )}
      {tab === 'waiting' && sent && <p className="soft full-note" role="status">{sent} moved to New. Scorer will read it in {SCORE_WAIT}.</p>}
      {lists[tab].map((job) => (
        <JobCard
          key={job.id}
          job={job}
          busy={busy}
          noRoom={lacksPost(job) ? waitingFull : boardFull}
          actions={actions}
          waiting={waiting.includes(job.id)}
          onPost={(id, post) => { if (tab === 'waiting') setSent(job.company); onPost(id, post); }}
        />
      ))}
      {lists[tab].length === 0 && <p className="empty">{site ? `No jobs from ${site === 'Others' ? 'other sites' : site} here.` : tab === 'new' && lists.waiting.length > 0 ? 'Nothing to check yet. Some jobs need their post first.' : 'Nothing here yet.'}</p>}
    </>
  );
}
