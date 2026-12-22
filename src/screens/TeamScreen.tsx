import { Person } from '../components/OfficeScene';

const TEAM = [
  { who: 'finder', name: 'Finder', job: 'Looks for new jobs and pins them on the board.' },
  { who: 'scorer', name: 'Scorer', job: 'Reads each job and scores how well it fits you.' },
] as const;

export function TeamScreen({ finderBusy, waitingToScore }: { finderBusy: boolean; waitingToScore: number }) {
  const now = {
    finder: finderBusy ? 'Looking for jobs now' : 'Ready',
    scorer: waitingToScore > 0 ? `${waitingToScore} waiting to be scored` : 'Ready',
  };
  return (
    <>
      {TEAM.map(({ who, name, job }) => (
        <article key={who} className="card teammate">
          <svg viewBox="-20 -46 40 52" aria-hidden="true"><Person who={who} /></svg>
          <div>
            <h3>{name}</h3>
            <p>{job}</p>
            <p className="soft">{now[who]}</p>
          </div>
        </article>
      ))}
      <p className="fine centered">New helpers get a desk when they start working.</p>
    </>
  );
}
