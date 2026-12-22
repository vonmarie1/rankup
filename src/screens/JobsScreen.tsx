import { useState, type FormEvent } from 'react';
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

type Tab = 'new' | 'active' | 'finished';

const PARTS: Array<[SentinelPartKey, string]> = [
  ['skills', 'Skills'],
  ['seniority', 'Experience'],
  ['track', 'Type of work'],
  ['pay', 'Pay'],
  ['schedule', 'Schedule'],
];

// Same key as before, so ticks saved in the old design still show.
const checklistKey = (id: string) => `rankup:checklist:${id}`;

function readTicks(id: string): Record<number, boolean> {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(checklistKey(id)) ?? '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved)
      ? (saved as Record<number, boolean>)
      : {};
  } catch {
    return {};
  }
}

function Checklist({ jobId, steps }: { jobId: string; steps: string[] }) {
  const [ticks, setTicks] = useState(() => readTicks(jobId));

  function toggle(index: number) {
    const next = { ...ticks, [index]: !ticks[index] };
    setTicks(next);
    try {
      window.localStorage.setItem(checklistKey(jobId), JSON.stringify(next));
    } catch {
      // Ticks still work until the page closes.
    }
  }

  return (
    <div className="must-do">
      <strong>Do this when you apply</strong>
      {steps.map((step, i) => (
        <label key={i}>
          <input type="checkbox" checked={Boolean(ticks[i])} onChange={() => toggle(i)} />
          <span>{step}</span>
        </label>
      ))}
    </div>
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
  const fromHimalayas = job.source.trim().toLowerCase() === 'himalayas';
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

      {detail && detail.hidden_instructions.length > 0 && !isFinished(job) && (
        <Checklist jobId={job.id} steps={detail.hidden_instructions} />
      )}
      {detail && detail.red_flags.length > 0 && (
        <p className="warning"><strong>Be careful:</strong> {detail.red_flags.join('. ')}</p>
      )}

      <details>
        <summary>{job.matchRating === null ? 'Details' : 'Why this score'}</summary>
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
          {job.jobDescription?.trim() && (
            <details className="post">
              <summary>Full job post</summary>
              <div className="post-text">{job.jobDescription}</div>
            </details>
          )}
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
        {fromHimalayas ? (
          <a href="https://himalayas.app" target="_blank" rel="noopener noreferrer">via Himalayas</a>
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
