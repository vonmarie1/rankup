import { useMemo, useState, type FormEvent } from 'react';
import type { JobActions, NewJobInput, SentinelPartKey, TargetItem } from '../types/rankup';
import {
  GOOD_SCORE,
  isExpiredNoReply,
  isFinished,
  isNew,
  isSafeHttpUrl,
  plain,
  postedLabel,
  statusLabel,
} from '../utils/jobs';
import { hiddenInstructions, splitPost } from '../utils/post';

type Tab = 'new' | 'active' | 'finished';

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

function JobCard({ job, busy, boardFull, actions }: {
  job: TargetItem;
  busy: boolean;
  boardFull: boolean;
  actions: JobActions;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const detail = job.sentinelDetail;
  const summary = detail ? detail.summary : plain(job.sentinelSummary);
  const url = isSafeHttpUrl(job.jobUrl) ? job.jobUrl : null;
  const post = useMemo(() => splitPost(job.jobDescription), [job.jobDescription]);
  const hidden = useMemo(() => hiddenInstructions(detail, job.jobDescription), [detail, job.jobDescription]);
  const jobSite = JOB_SITES[job.source.trim().toLowerCase()];
  const waiting = !isExpiredNoReply(job) && ['match_played', 'ping_sent', 'gone_dark'].includes(job.status);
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
              <div className="post-text">{job.jobDescription}</div>
            </details>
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
        {waiting && (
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
        {job.status === 'dodged' && button(boardFull ? 'Board is full' : 'Put back', actions.restore, false, boardFull)}
        {url && <a className="btn btn-alt" href={url} target="_blank" rel="noopener noreferrer">Open post</a>}
      </div>
    </article>
  );
}

function AddJob({ busy, onAdd, onDone }: {
  busy: boolean;
  onAdd: (input: NewJobInput) => Promise<boolean>;
  onDone: () => void;
}) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const score = text('score') === '' ? null : Number(text('score'));
    const saved = await onAdd({
      company: text('company'),
      role: text('role'),
      location: text('location') || 'Remote',
      source: text('source') || 'Manual',
      jobUrl: text('url'),
      matchRating: score,
    });
    if (saved) onDone();
  }

  return (
    <form className="card add-job" onSubmit={(e) => void submit(e)}>
      <label>Company<input name="company" required /></label>
      <label>Job title<input name="role" required /></label>
      <label>Location<input name="location" placeholder="Remote" /></label>
      <label>Where you found it<input name="source" placeholder="LinkedIn" /></label>
      <label>Link<input name="url" type="url" placeholder="https://" /></label>
      <label>Your score (optional)<input name="score" type="number" min={0} max={100} placeholder="Leave empty to ask Scorer" /></label>
      <div className="actions">
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save job'}</button>
        <button type="button" className="btn btn-alt" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

export function JobsScreen({ jobs, busy, boardFull, actions, onAdd }: {
  jobs: TargetItem[];
  busy: boolean;
  boardFull: boolean;
  actions: JobActions;
  onAdd: (input: NewJobInput) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<Tab>('new');
  const [adding, setAdding] = useState(false);
  const lists: Record<Tab, TargetItem[]> = {
    new: jobs.filter(isNew).sort((a, b) => (b.matchRating ?? 101) - (a.matchRating ?? 101)),
    active: jobs.filter((job) => !isNew(job) && !isFinished(job)),
    finished: jobs.filter(isFinished),
  };
  const tabs: Array<[Tab, string]> = [['new', 'New'], ['active', 'In progress'], ['finished', 'Finished']];

  return (
    <>
      <div className="jobs-top">
        <div className="tabs">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label} {lists[id].length}
            </button>
          ))}
        </div>
        {!adding && !boardFull && (
          <button type="button" className="link" onClick={() => setAdding(true)}>Add a job</button>
        )}
      </div>
      {adding && <AddJob busy={busy} onAdd={onAdd} onDone={() => { setAdding(false); setTab('new'); }} />}
      {tab === 'new' && boardFull && (
        <p className="soft full-note">The board is full. Approve or skip a job to make room.</p>
      )}
      {lists[tab].map((job) => (
        <JobCard key={job.id} job={job} busy={busy} boardFull={boardFull} actions={actions} />
      ))}
      {lists[tab].length === 0 && <p className="empty">Nothing here yet.</p>}
    </>
  );
}
