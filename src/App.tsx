import { tidyContact } from './utils/resume';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthGate } from './components/AuthGate';
import { OfficeScene } from './components/OfficeScene';
import { Panel } from './components/Panel';
import {
  createManualTarget,
  deleteTargetRow,
  loadRequestResults,
  loadWorkspaceData,
  pollAgentRequests,
  queueAgentRequest,
  saveContactLine,
  savePack,
  savePlayerProgress,
  updateTargetRow,
  type WorkspacePayload,
} from './lib/rankupApi';
import { HistoryScreen } from './screens/HistoryScreen';
import { InboxScreen } from './screens/InboxScreen';
import { JobsScreen } from './screens/JobsScreen';
import { TeamScreen } from './screens/TeamScreen';
import { WeekScreen } from './screens/WeekScreen';
import type { ApplicationPack } from './types/pack';
import type {
  AgentRequestItem,
  JobActions,
  NewJobInput,
  PlaceId,
  PlayerProgress,
  TargetItem,
} from './types/rankup';
import { IS_DEMO, MAKE_WAIT, SCORE_WAIT } from './utils/demo';
import { GOOD_SCORE, MAX_NEW_JOBS, MAX_WAITING_JOBS, isNew, jobKey, jobName, lacksPost, needsAction, plain, scorerProblem, statusLabel } from './utils/jobs';

const PLACES: Array<[PlaceId, string]> = [
  ['jobs', 'Jobs'],
  ['inbox', 'Inbox'],
  ['week', 'Week'],
  ['history', 'History'],
  ['team', 'Team'],
];
const POLL_MS = IS_DEMO ? 1000 : 15000;
// n8n checks every 2 minutes, so a longer wait usually means it isn't running.
const SLOW_START_MS = 5 * 60 * 1000;

const isOpen = (req: AgentRequestItem | null) => req?.status === 'pending' || req?.status === 'processing';
const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

export function App() {
  return (
    <AuthGate>
      {(session, onSignOut) => <Office session={session} onSignOut={onSignOut} />}
    </AuthGate>
  );
}

function Office({ session, onSignOut }: { session: Session; onSignOut: () => Promise<void> }) {
  const userId = session.user.id;
  const [data, setData] = useState<WorkspacePayload | null>(null);
  const [place, setPlace] = useState<PlaceId | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const openRequests = useRef<number[]>([]);

  const load = useCallback(async () => {
    try {
      const fresh = await loadWorkspaceData(userId);
      openRequests.current = fresh.pendingRequests.map((req) => req.id);
      setData(fresh);
      setError(null);
      return fresh;
    } catch (err) {
      setError(`Couldn't load your jobs: ${errorText(err)}`);
      return null;
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Watch the request queue, and reload the jobs when a helper finishes something.
  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const queue = await pollAgentRequests(userId);
        const now = queue.pendingRequests.map((req) => req.id);
        const finished = openRequests.current.filter((id) => !now.includes(id));
        if (finished.length === 0) {
          openRequests.current = now;
          setData((prev) => prev && { ...prev, ...queue });
          return;
        }
        const before = openRequests.current;
        const fresh = await load();
        if (!fresh) return;
        const results = await loadRequestResults(userId, before.filter((id) => !openRequests.current.includes(id)));
        const failed = results.filter((req) => req.status === 'failed');
        const finderFailed = failed.find((req) => req.requestType === 'scout_now');
        const tailorFailed = failed.find((req) => req.requestType === 'make_pack');
        const scorerFailed = failed.filter((req) => req.requestType === 'score_target');
        if (finderFailed) {
          setError(`Finder had a problem: ${plain(finderFailed.errorMessage || 'no reason was saved.')}`);
        } else if (tailorFailed) {
          const job = fresh.targets.find((t) => t.dbId === tailorFailed.targetId);
          setError(`Tailor couldn't make the application for ${job ? jobName(job) : 'a job'}. ${scorerProblem(tailorFailed.errorMessage)}`);
        } else if (scorerFailed.length > 0) {
          const job = fresh.targets.find((t) => t.dbId === scorerFailed[0].targetId);
          const who = scorerFailed.length > 1 ? `${scorerFailed.length} jobs` : job ? jobName(job) : 'a job';
          const old = scorerFailed.length === 1 && job && job.matchRating !== null ? ` ${job.matchRating} is still the old score.` : '';
          setError(`Scorer couldn't read ${who}. ${scorerProblem(scorerFailed[0].errorMessage)}${old}`);
        } else {
          setNote('Your helpers finished. The board is up to date.');
        }
      } catch {
        // Try again on the next check.
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load, userId]);

  const jobs = useMemo(() => data?.targets ?? [], [data]);
  const newJobs = jobs.filter((job) => isNew(job) && !lacksPost(job));
  const waitingJobs = jobs.filter((job) => isNew(job) && lacksPost(job));
  const inbox = jobs.filter(needsAction);
  const boardFull = newJobs.length >= MAX_NEW_JOBS;
  const waitingFull = waitingJobs.length >= MAX_WAITING_JOBS;
  const noRoom = boardFull && waitingFull;
  const scout = data?.latestScoutRequest ?? null;
  const finderBusy = isOpen(scout);
  const beingScored = (data?.pendingRequests ?? []).flatMap((req) => (req.requestType === 'score_target' && req.targetId ? [String(req.targetId)] : []));

  const beingMade = (data?.pendingRequests ?? []).flatMap((req) => (req.requestType === 'make_pack' && req.targetId ? [String(req.targetId)] : []));

  const replaceJob = (job: TargetItem) =>
    setData((prev) => prev && { ...prev, targets: prev.targets.map((t) => (t.id === job.id ? job : t)) });

  /** Show the change right away, save it, and put it back if saving fails. */
  async function changeJob(
    id: string,
    patch: { status?: TargetItem['status']; anchor_hold?: boolean; pings_sent?: number; last_activity_at?: string },
    message: (company: string) => string,
    nextProgress?: (progress: PlayerProgress) => PlayerProgress,
  ) {
    const job = jobs.find((t) => t.id === id);
    if (!job || !data) return;
    setBusy(true);
    setError(null);
    replaceJob({ ...job, status: patch.status ?? job.status, anchorHold: patch.anchor_hold ?? job.anchorHold });
    try {
      replaceJob(await updateTargetRow(job.dbId, userId, { last_activity_at: new Date().toISOString(), ...patch }));
    } catch (err) {
      replaceJob(job);
      setError(`Couldn't save ${jobName(job)}: ${errorText(err)}`);
      setBusy(false);
      return;
    }
    try {
      if (nextProgress) {
        const progress = await savePlayerProgress(userId, nextProgress(data.progress));
        setData((prev) => prev && { ...prev, progress });
      }
      setNote(message(jobName(job)));
    } catch (err) {
      setError(`${jobName(job)} was saved, but your weekly numbers weren't: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  const actions: JobActions = {
    approve: (id) => void changeJob(id, { status: 'locked_in' }, (c) => `${c} approved.`),
    skip: (id) => void changeJob(id, { status: 'dodged', anchor_hold: false }, (c) => `${c} skipped.`),
    clearHold: (id) => void changeJob(id, { anchor_hold: false }, (c) => `${c} is ready to send.`),
    applied: (id) =>
      void changeJob(id, { status: 'match_played', anchor_hold: false }, (c) => `Applied to ${c}.`, (p) => {
        const applied = p.weeklyMatchesPlayed + 1;
        const reachedGoal = applied === p.weeklyQuestTarget;
        return { ...p, weeklyMatchesPlayed: applied, streakWeeks: p.streakWeeks + (reachedGoal ? 1 : 0) };
      }),
    followedUp: (id) => {
      const sent = jobs.find((t) => t.id === id)?.pingsSent ?? 0;
      void changeJob(id, { status: 'ping_sent', pings_sent: sent + 1 }, (c) => `Followed up with ${c}.`, (p) => ({
        ...p,
        pingsLogged: p.pingsLogged + 1,
      }));
    },
    noReply: (id) => {
      const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      void changeJob(id, { status: 'gone_dark', last_activity_at: twoWeeksAgo }, (c) => `${c} is in your inbox to follow up.`);
    },
    interview: (id) =>
      void changeJob(id, { status: 'clutch_round' }, (c) => `Interview with ${c}. Nice work!`, (p) => ({
        ...p,
        clutchRoundsLogged: p.clutchRoundsLogged + 1,
      })),
    rejected: (id) => void changeJob(id, { status: 'round_lost', anchor_hold: false }, (c) => `${c} moved to Finished.`),
    offer: (id) =>
      void changeJob(id, { status: 'match_won' }, (c) => `You got an offer from ${c}!`, (p) => ({ ...p, seasonComplete: true })),
    restore: (id) => {
      const job = jobs.find((t) => t.id === id);
      if (job && !(lacksPost(job) ? waitingFull : boardFull)) void changeJob(id, { status: 'target_spotted' }, (c) => `${c} is back on the board.`);
    },
    remove: (id) => void removeJob(id),
  };

  async function removeJob(id: string) {
    const job = jobs.find((t) => t.id === id);
    if (!job) return;
    setBusy(true);
    try {
      await deleteTargetRow(job.dbId, userId);
      setData((prev) => prev && { ...prev, targets: prev.targets.filter((t) => t.id !== id) });
      setNote(`${jobName(job)} deleted.`);
    } catch (err) {
      setError(`Couldn't delete ${jobName(job)}: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function askForScore(job: TargetItem) {
    const req = await queueAgentRequest({
      requestType: 'score_target',
      targetId: job.dbId,
      payload: { company: job.company, role: job.role },
    });
    openRequests.current = [req.id, ...openRequests.current];
    setData((prev) => prev && { ...prev, pendingRequests: [req, ...prev.pendingRequests] });
  }

  async function makePack(id: string) {
    const job = jobs.find((t) => t.id === id);
    if (!job || beingMade.includes(id)) return;
    setBusy(true);
    setError(null);
    try {
      const req = await queueAgentRequest({ requestType: 'make_pack', targetId: job.dbId, payload: { company: job.company, role: job.role } });
      openRequests.current = [req.id, ...openRequests.current];
      setData((prev) => prev && { ...prev, pendingRequests: [req, ...prev.pendingRequests] });
      setNote(`Tailor will have ${jobName(job)} ready in ${MAKE_WAIT}.`);
    } catch (err) {
      setError(`Couldn't ask Tailor: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function keepPack(pack: ApplicationPack) {
    setData((prev) => prev && { ...prev, packs: prev.packs.map((p) => (p.targetId === pack.targetId ? pack : p)) });
    try {
      await savePack(userId, pack);
    } catch (err) {
      setError(`Your edit wasn't saved: ${errorText(err)}`);
    }
  }

  async function keepContact(typed: string) {
    const contactLine = tidyContact(typed);
    setBusy(true);
    try {
      await saveContactLine(userId, contactLine);
      setData((prev) => prev && { ...prev, contactLine });
    } catch (err) {
      setError(`Couldn't save your contact line: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  /** Save the post you pasted, then ask Scorer to read it. */
  async function savePost(id: string, post: string, age: number | null): Promise<boolean> {
    const job = jobs.find((t) => t.id === id);
    if (!job) return false;
    setBusy(true);
    setError(null);
    try {
      const saved = await updateTargetRow(job.dbId, userId, {
        job_description: post,
        ...(age === null ? {} : { posted_at: new Date(Date.now() - age * 86400000).toISOString(), posted_confirmed: true }),
      });
      replaceJob(saved);
      await askForScore(saved);
      setNote(`Scorer will read ${jobName(job)} in ${SCORE_WAIT}.`);
      return true;
    } catch (err) {
      setError(`Couldn't save the post for ${jobName(job)}: ${errorText(err)}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Save a job you found yourself, then ask Scorer to read it. */
  async function addJob(input: NewJobInput): Promise<boolean> {
    setError(null);
    const same = input.company && jobs.find((t) => jobKey(t.company, t.role, '') === jobKey(input.company, input.role, ''));
    if (same) {
      // Finder already has it from an alert email, so this is the post it was waiting for.
      if (isNew(same) && lacksPost(same)) return savePost(same.id, input.jobDescription, input.postAge);
      setError(`${same.company} is already in Rankup with that job title. It's marked ${statusLabel(same)}.`);
      return false;
    }
    setBusy(true);
    try {
      const job = await createManualTarget(input);
      setData((prev) => prev && { ...prev, targets: [job, ...prev.targets] });
      try {
        await askForScore(job);
        setNote(`${job.role} is on the board. Scorer will read it in ${SCORE_WAIT}.`);
      } catch (err) {
        setError(`${job.role} was saved, but Scorer wasn't asked: ${errorText(err)} Open the job and ask Scorer to read it.`);
      }
      return true;
    } catch (err) {
      setError(`Couldn't add that job: ${errorText(err)}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function findJobs() {
    if (finderBusy || noRoom) return;
    setBusy(true);
    setError(null);
    try {
      const req = await queueAgentRequest({
        requestType: 'scout_now',
        payload: { max_slots: MAX_NEW_JOBS, remaining_slots: Math.max(0, MAX_NEW_JOBS - newJobs.length) },
      });
      openRequests.current = [req.id, ...openRequests.current];
      setData((prev) => prev && { ...prev, latestScoutRequest: req, pendingRequests: [req, ...prev.pendingRequests] });
    } catch (err) {
      setError(`Couldn't ask Finder: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function changeGoal(goal: number) {
    if (!data) return;
    setBusy(true);
    try {
      const progress = await savePlayerProgress(userId, { ...data.progress, weeklyQuestTarget: goal });
      setData((prev) => prev && { ...prev, progress });
    } catch (err) {
      setError(`Couldn't save your goal: ${errorText(err)}`);
    } finally {
      setBusy(false);
    }
  }

  function statusText(): string {
    if (!data) return 'Opening your office…';
    if (scout?.status === 'pending') {
      return Date.now() - scout.createdMs > SLOW_START_MS
        ? 'Finder hasn’t started. Is n8n running?'
        : 'Finder will start in about 2 minutes.';
    }
    if (scout?.status === 'processing') return 'Finder is looking for jobs…';
    if (note) return note;
    const waitingText = waitingJobs.length > 0 ? ` ${waitingJobs.length} ${waitingJobs.length === 1 ? 'needs its' : 'need their'} post.` : '';
    if (boardFull) return `The board is full. Approve or skip a job.${waitingText}`;
    if (newJobs.length === 0) return `No new jobs to check.${waitingText}`;
    return `${newJobs.length} new ${newJobs.length === 1 ? 'job' : 'jobs'} to check.${waitingText}`;
  }

  const counts: Partial<Record<PlaceId, number>> = { jobs: newJobs.length, inbox: inbox.length };
  const alert = error && (
    <div className="error" role="alert">
      <span>{error}</span>
      <button type="button" className="link" onClick={() => setError(null)}>Dismiss</button>
    </div>
  );

  return (
    <div className="app">
      <header className="topbar">
        <h1>Rankup</h1>
        <nav aria-label="Places">
          {PLACES.map(([id, label]) => (
            <button key={id} type="button" disabled={!data} onClick={() => setPlace(id)}>
              {label}{counts[id] ? <b>{counts[id]}</b> : null}
            </button>
          ))}
        </nav>
        <button type="button" className="sign-out" onClick={() => void onSignOut()}>{IS_DEMO ? 'Start over' : 'Sign out'}</button>
      </header>

      <main>
        <OfficeScene
          papers={newJobs.map((job) => (job.matchRating ?? 0) >= GOOD_SCORE)}
          mailCount={inbox.length}
          applied={data?.progress.weeklyMatchesPlayed ?? 0}
          goal={data?.progress.weeklyQuestTarget ?? 5}
          finderBusy={finderBusy}
          onOpen={(id) => data && setPlace(id)}
        />
        <div className="dock">
          {!place && alert}
          <div className="status">
            <span role="status">{statusText()}</span>
            {data ? (
              <button type="button" className="btn" disabled={busy || finderBusy || noRoom} onClick={() => void findJobs()}>
                Find jobs
              </button>
            ) : (
              error && <button type="button" className="btn" onClick={() => void load()}>Try again</button>
            )}
          </div>
        </div>
      </main>

      {place && data && (
        <Panel key={place} title={PLACES.find(([id]) => id === place)![1]} onClose={() => setPlace(null)}>
          {alert}
          {place === 'jobs' && <JobsScreen jobs={jobs} busy={busy} boardFull={boardFull} waitingFull={waitingFull} actions={actions} waiting={beingScored} onAdd={addJob} onPost={(id, post, age) => void savePost(id, post, age)} tools={{ packs: data.packs, making: beingMade, contact: data.contactLine, onMake: (id) => void makePack(id), onContact: (line) => void keepContact(line), onSave: (pack) => void keepPack(pack) }} />}
          {place === 'inbox' && <InboxScreen jobs={inbox} busy={busy} actions={actions} />}
          {place === 'week' && (
            <WeekScreen progress={data.progress} jobs={jobs} inboxCount={inbox.length} busy={busy} onGoal={(g) => void changeGoal(g)} />
          )}
          {place === 'history' && <HistoryScreen logs={data.logs} jobs={jobs} />}
          {place === 'team' && (
            <TeamScreen finderBusy={finderBusy} waitingToScore={beingScored.length} />
          )}
        </Panel>
      )}
    </div>
  );
}

export default App;
