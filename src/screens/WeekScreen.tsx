import type { PlayerProgress, TargetItem } from '../types/rankup';
import { MAX_GOAL, MIN_GOAL } from '../utils/jobs';

export function WeekScreen({ progress, jobs, inboxCount, busy, onGoal }: {
  progress: PlayerProgress;
  jobs: TargetItem[];
  inboxCount: number;
  busy: boolean;
  onGoal: (goal: number) => void;
}) {
  const { weeklyMatchesPlayed: applied, weeklyQuestTarget: goal, streakWeeks } = progress;
  const count = (status: TargetItem['status']) => jobs.filter((job) => job.status === status).length;

  return (
    <>
      <div className="whiteboard">
        <h2>{applied} of {goal} applications this week</h2>
        <div className="goal" aria-hidden="true">
          {Array.from({ length: goal }, (_, i) => <i key={i} className={i < applied ? 'on' : ''} />)}
        </div>
        <div className="numbers">
          <div><b>{count('locked_in')}</b>to send</div>
          <div><b>{count('clutch_round')}</b>in interviews</div>
          <div><b>{inboxCount}</b>in your inbox</div>
        </div>
        {streakWeeks > 0 && (
          <p className="soft">You've reached your goal {streakWeeks} {streakWeeks === 1 ? 'week' : 'weeks'} in a row.</p>
        )}
      </div>
      <div className="goal-edit">
        <button type="button" className="btn btn-alt" aria-label="Lower goal" disabled={busy || goal <= MIN_GOAL} onClick={() => onGoal(goal - 1)}>−</button>
        <span>Weekly goal: {goal}</span>
        <button type="button" className="btn btn-alt" aria-label="Raise goal" disabled={busy || goal >= MAX_GOAL} onClick={() => onGoal(goal + 1)}>+</button>
      </div>
    </>
  );
}
