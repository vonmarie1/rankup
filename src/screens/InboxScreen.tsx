import type { JobActions, TargetItem } from '../types/rankup';

export function InboxScreen({ jobs, busy, actions }: {
  jobs: TargetItem[];
  busy: boolean;
  actions: JobActions;
}) {
  if (jobs.length === 0) return <p className="empty">All clear. Nothing needs you right now.</p>;

  return jobs.map((job) => {
    const onHold = job.status === 'locked_in';
    return (
      <article key={job.id} className="card">
        <h3>{job.role}</h3>
        <p className="soft">{job.company}</p>
        <p>
          {onHold
            ? 'This job is on hold. Check it once more before you apply.'
            : `No reply for ${job.daysSinceLastActivity} days. It's a good time to follow up.`}
        </p>
        <div className="actions">
          {onHold ? (
            <button type="button" className="btn" disabled={busy} onClick={() => actions.clearHold(job.id)}>Clear hold</button>
          ) : (
            <>
              <button type="button" className="btn" disabled={busy} onClick={() => actions.followedUp(job.id)}>I followed up</button>
              <button type="button" className="btn btn-alt" disabled={busy} onClick={() => actions.rejected(job.id)}>Rejected</button>
            </>
          )}
          <button type="button" className="btn btn-alt" disabled={busy} onClick={() => actions.skip(job.id)}>Skip</button>
        </div>
      </article>
    );
  });
}
