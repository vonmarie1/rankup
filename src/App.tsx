import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthGate } from './components/AuthGate';
import { CAMPUS_STATIONS, DioramaCampus } from './components/DioramaCampus';
import {
  IconCenter,
  IconClose,
  IconLock,
  IconMinus,
  IconMoon,
  IconPlus,
  IconRankupMark,
  IconSun,
} from './components/Icons';
import { SQUAD_AGENTS } from './data/mockData';
import {
  createManualTarget,
  deleteTargetRow,
  getCurrentMondayIso,
  importSeasonZero,
  loadWorkspaceData,
  pollAgentRequests,
  queueAgentRequest,
  savePlayerProgress,
  updateTargetRow,
} from './lib/rankupApi';
import { CommsScreen } from './screens/CommsScreen';
import { MatchLogScreen } from './screens/MatchLogScreen';
import { RankScreen } from './screens/RankScreen';
import { SquadScreen } from './screens/SquadScreen';
import { TargetBoardScreen } from './screens/TargetBoardScreen';
import type {
  AgentRequestItem,
  CampusDirective,
  CommsItem,
  MatchLogEntry,
  PlayerProgress,
  SeasonZeroPreview,
  SquadCallout,
  StageActionKind,
  StationId,
  TargetItem,
} from './types/rankup';
import {
  MAX_SPOTTED_SLOTS,
  SHARDS_PER_ARMOR_BADGE,
  XP_REWARDS,
  formatTimeStamp,
  getLevelFromXp,
  getRankInfo,
  getRarityLabel,
  isFollowUpDue,
} from './utils/gameLogic';

const EMPTY_PROGRESS: PlayerProgress = {
  season: 1,
  xp: 0,
  weeklyMatchesPlayed: 0,
  weeklyQuestTarget: 7,
  weekStartDate: getCurrentMondayIso(),
  streakWeeks: 0,
  armorShards: 0,
  rejectionArmorBadges: 0,
  seasonZero: {
    imported: false,
    recordsImported: 0,
    xpAwarded: 0,
    countedOnce: true,
  },
  clutchRoundsLogged: 0,
  pingsLogged: 0,
  seasonComplete: false,
};

export function App() {
  return (
    <AuthGate>
      {(session, onSignOut) => <CampusWorkspace session={session} onSignOut={onSignOut} />}
    </AuthGate>
  );
}

const DRAWER_COPY: Record<
  StationId,
  { kicker: string; title: string; subtitle: string; locked?: boolean }
> = {
  targets: {
    kicker: 'Station 01 · Finder',
    title: 'Scout (Finder)',
    subtitle: 'Review newly found jobs, approve or skip them, and track your applications.',
  },
  squad: {
    kicker: 'Station 02 · Scorer',
    title: 'Sentinel (Scorer)',
    subtitle: 'See who is working for you now (v1) and which roles unlock later (v2).',
  },
  comms: {
    kicker: 'Station 03 · Actions',
    title: 'Inbox (Actions)',
    subtitle: 'Everything waiting on your decision: holds, quiet applications, and top matches.',
  },
  rank: {
    kicker: 'Station 04 · Rank',
    title: 'Progress (Rank)',
    subtitle: 'Your personal rank, weekly application goal, rejection armor, and Season 0.',
  },
  log: {
    kicker: 'Station 05 · History',
    title: 'Activity (History)',
    subtitle: 'Every run by your helpers with time, AI model, cost, result, and reason.',
  },
  support: {
    kicker: 'Locked · Coming in v2',
    title: 'Support (Tailor)',
    subtitle: 'Tailors your resume for approved jobs. Coming in v2.',
    locked: true,
  },
  checker: {
    kicker: 'Locked · Coming in v2',
    title: 'Checker (Reviewer)',
    subtitle: 'Double-checks your resume before sending. Coming in v2.',
    locked: true,
  },
  anchor: {
    kicker: 'Locked · Coming in v2',
    title: 'Anchor (Approver)',
    subtitle: 'Pauses applications for your final check. Coming in v2.',
    locked: true,
  },
  entry: {
    kicker: 'Locked · Coming in v2',
    title: 'Entry (Applier)',
    subtitle: 'Prepares application forms for you. Coming in v2.',
    locked: true,
  },
  intel: {
    kicker: 'Locked · Coming in v2',
    title: 'Intel (Tracker)',
    subtitle: 'Watches replies and flags 14-day silent applications. Coming in v2.',
    locked: true,
  },
  squad_leader: {
    kicker: 'Locked · Coming in v2',
    title: 'Squad leader (Manager)',
    subtitle: 'Coordinates all helpers together. Coming in v2.',
    locked: true,
  },
};

function CampusWorkspace({
  session,
  onSignOut,
}: {
  session: Session;
  onSignOut: () => Promise<void>;
}) {
  const userId = session.user.id;

  const [selectedStation, setSelectedStation] = useState<StationId | null>('targets');
  const [nightMode, setNightMode] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [zoomCommand, setZoomCommand] = useState<{
    seq: number;
    delta: number;
    reset?: boolean;
  }>({ seq: 0, delta: 0 });

  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [logs, setLogs] = useState<MatchLogEntry[]>([]);
  const [progress, setProgress] = useState<PlayerProgress>(EMPTY_PROGRESS);
  const [pendingRequests, setPendingRequests] = useState<AgentRequestItem[]>([]);
  const [latestScoutRequest, setLatestScoutRequest] = useState<AgentRequestItem | null>(null);
  const [syncing, setSyncing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const prevScoutStatusRef = useRef<AgentRequestItem['status'] | null>(null);

  const [callouts, setCallouts] = useState<SquadCallout[]>([
    {
      id: 'boot-1',
      speaker: 'Sentinel',
      time: formatTimeStamp(),
      line: 'Connected to Supabase. Syncing your job campus...',
      highlight: true,
    },
  ]);

  const [directive, setDirective] = useState<CampusDirective>({
    seq: 0,
    kind: 'idle',
    station: 'targets',
    headline: 'Syncing with Supabase...',
  });

  const dispatchCampus = useCallback(
    (
      kind: StageActionKind,
      station: StationId,
      headline: string,
      newLines: Array<{ speaker: 'Scout' | 'Sentinel'; line: string; highlight?: boolean }>,
    ) => {
      const now = formatTimeStamp();
      const scoutLine = newLines.find((l) => l.speaker === 'Scout')?.line;
      const sentinelLine = newLines.find((l) => l.speaker === 'Sentinel')?.line;

      setDirective((prev) => ({
        seq: prev.seq + 1,
        kind,
        station,
        headline,
        scoutLine,
        sentinelLine,
      }));

      if (newLines.length > 0) {
        setCallouts((prev) => {
          const additions: SquadCallout[] = newLines.map((item, idx) => ({
            id: `call-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            speaker: item.speaker,
            time: now,
            line: item.line,
            highlight: item.highlight,
          }));
          return [...additions, ...prev.map((p) => ({ ...p, highlight: false }))].slice(0, 8);
        });
      }
    },
    [],
  );

  const syncFromSupabase = useCallback(
    async (announce = false) => {
      setSyncing(true);
      try {
        const data = await loadWorkspaceData(userId);
        setTargets(data.targets);
        setLogs(data.logs);
        setProgress(data.progress);
        setPendingRequests(data.pendingRequests);
        setLatestScoutRequest(data.latestScoutRequest);
        prevScoutStatusRef.current = data.latestScoutRequest?.status ?? null;

        const openCount = data.targets.filter((t) => t.status === 'target_spotted').length;
        const isSearching =
          data.latestScoutRequest?.status === 'pending' ||
          data.latestScoutRequest?.status === 'processing';

        if (announce) {
          dispatchCampus('idle', 'targets', `Synced (${openCount}/${MAX_SPOTTED_SLOTS} inbox slots)`, [
            {
              speaker: 'Sentinel',
              line: `Database synced. ${data.targets.length} total jobs, ${openCount}/${MAX_SPOTTED_SLOTS} in inbox.`,
              highlight: true,
            },
          ]);
        } else {
          setDirective((prev) => ({
            ...prev,
            headline: isSearching
              ? 'Scout is searching...'
              : openCount === 0
                ? 'Supabase live. Click Find Jobs or Add Job to begin.'
                : `Supabase live · ${openCount}/${MAX_SPOTTED_SLOTS} jobs in inbox`,
            scoutLine: isSearching
              ? 'Scout is searching...'
              : openCount === 0
                ? 'Inbox empty (0/10). Ready when you are.'
                : `${openCount}/${MAX_SPOTTED_SLOTS} jobs in inbox.`,
            sentinelLine: `Rank ${getRankInfo(data.progress.xp).current.name} · ${data.progress.xp} XP.`,
          }));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load Supabase data.';
        setActionError(`Could not sync with Supabase: ${msg}`);
        dispatchCampus('idle', 'targets', `Sync error: ${msg}`, [
          {
            speaker: 'Sentinel',
            line: `Could not sync Supabase: ${msg}`,
            highlight: true,
          },
        ]);
      } finally {
        setSyncing(false);
      }
    },
    [dispatchCampus, userId],
  );

  useEffect(() => {
    void syncFromSupabase(false);
  }, [syncFromSupabase]);

  // Poll agent_requests every 15 seconds to track scout_now pending/processing -> done/failed
  useEffect(() => {
    const intervalId = window.setInterval(async () => {
      try {
        const res = await pollAgentRequests(userId);
        setPendingRequests(res.pendingRequests);
        setLatestScoutRequest(res.latestScoutRequest);

        const prevStatus = prevScoutStatusRef.current;
        const nextStatus = res.latestScoutRequest?.status ?? null;
        prevScoutStatusRef.current = nextStatus;

        const wasSearching = prevStatus === 'pending' || prevStatus === 'processing';
        if (wasSearching && nextStatus === 'done') {
          await syncFromSupabase(false);
          dispatchCampus('scout_run', 'targets', 'Scout finished searching', [
            {
              speaker: 'Scout',
              line: 'Search complete. New jobs synced to your inbox.',
              highlight: true,
            },
            {
              speaker: 'Sentinel',
              line: 'Scores updated on the board.',
            },
          ]);
        } else if (wasSearching && nextStatus === 'failed') {
          const errText = res.latestScoutRequest?.errorMessage || 'Scout run failed.';
          setActionError(`Scout search failed: ${errText}`);
          dispatchCampus('idle', 'targets', `Scout failed: ${errText}`, [
            {
              speaker: 'Scout',
              line: `Search failed: ${errText}`,
              highlight: true,
            },
          ]);
        }
      } catch {
        // Silent retry on next 15s tick
      }
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [dispatchCampus, syncFromSupabase, userId]);

  const level = getLevelFromXp(progress.xp);
  const rankInfo = getRankInfo(progress.xp);
  // Strictly count only status === 'target_spotted' toward the 10-job cap
  const spottedCount = targets.filter((t) => t.status === 'target_spotted').length;
  const slotsFull = spottedCount >= MAX_SPOTTED_SLOTS;
  const scoutSearching =
    latestScoutRequest?.status === 'pending' || latestScoutRequest?.status === 'processing';

  const commsItems = useMemo<CommsItem[]>(() => {
    const items: CommsItem[] = [];

    for (const t of targets) {
      if (t.status === 'locked_in' && t.anchorHold) {
        items.push({
          id: `c-halt-${t.id}`,
          kind: 'anchor_halt',
          urgent: true,
          label: 'Needs Final Check',
          targetId: t.id,
          targetCode: t.code,
          title: `${t.company} — ${t.role}`,
          detail: 'Paused for your final check before applying. Click Clear Hold when ready.',
        });
      }
    }

    for (const t of targets) {
      if (isFollowUpDue(t)) {
        items.push({
          id: `c-dark-${t.id}`,
          kind: 'gone_dark',
          urgent: true,
          label: 'No Reply (14-30d)',
          targetId: t.id,
          targetCode: t.code,
          title: `${t.company} — ${t.role}`,
          detail: `${t.daysSinceLastActivity} days with no reply. Send a follow-up (+5 XP) or mark Rejected.`,
        });
      }
    }

    for (const t of targets) {
      if (t.status === 'target_spotted' && t.matchRating !== null && t.matchRating >= 70) {
        const label = getRarityLabel(t.matchRating);
        items.push({
          id: `c-dec-${t.id}`,
          kind: 'decision',
          urgent: t.matchRating >= 90,
          label: `${label} · ${t.matchRating}/100`,
          targetId: t.id,
          targetCode: t.code,
          title: `${t.company} — ${t.role}`,
          detail: t.sentinelSummary,
        });
      }
    }

    return items;
  }, [targets]);

  function handleSelectStation(station: StationId) {
    setSelectedStation(station);
    setActionError(null);
    const meta = CAMPUS_STATIONS.find((s) => s.id === station);
    if (meta) {
      setDirective((prev) => ({
        ...prev,
        seq: prev.seq + 1,
        kind: 'visit',
        station,
        headline: `Walking to ${meta.label}`,
      }));
    }
  }

  function replaceTarget(updated: TargetItem) {
    setTargets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }

  async function runMutation(fn: () => Promise<void>) {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      setActionError(`Could not save changes: ${msg}`);
      dispatchCampus('idle', 'targets', `Save error: ${msg}`, [
        {
          speaker: 'Sentinel',
          line: `Could not save to Supabase: ${msg}`,
          highlight: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestScout() {
    if (scoutSearching) return;
    if (slotsFull) {
      dispatchCampus('idle', 'targets', 'Inbox full (10/10 jobs)', [
        {
          speaker: 'Scout',
          line: 'Inbox is full at 10/10. Approve or skip a job to make room.',
          highlight: true,
        },
      ]);
      return;
    }

    await runMutation(async () => {
      const remaining = MAX_SPOTTED_SLOTS - spottedCount;
      const req = await queueAgentRequest({
        requestType: 'scout_now',
        payload: { max_slots: MAX_SPOTTED_SLOTS, remaining_slots: remaining },
      });
      setPendingRequests((prev) => [req, ...prev]);
      setLatestScoutRequest(req);
      prevScoutStatusRef.current = req.status;

      dispatchCampus('scout_run', 'targets', 'Scout is searching...', [
        {
          speaker: 'Scout',
          line: `Scout is searching... (up to ${remaining} open slots).`,
          highlight: true,
        },
        {
          speaker: 'Sentinel',
          line: `Standing by to score new jobs.`,
        },
      ]);
    });
  }

  async function handleAddManualJob(input: {
    company: string;
    role: string;
    location: string;
    source: string;
    jobUrl: string;
    matchRating: number | null;
    requestScore: boolean;
  }): Promise<boolean> {
    if (slotsFull) return false;
    setBusy(true);
    setActionError(null);
    try {
      const created = await createManualTarget({
        company: input.company,
        role: input.role,
        location: input.location,
        source: input.source,
        jobUrl: input.jobUrl,
        matchRating: input.matchRating,
        sentinelSummary: input.requestScore
          ? 'Added manually. Queued for Sentinel to score.'
          : 'Added manually with your initial fit score.',
      });

      setTargets((prev) => [created, ...prev]);

      if (input.requestScore) {
        const req = await queueAgentRequest({
          requestType: 'score_target',
          targetId: created.dbId,
          payload: { company: created.company, role: created.role },
        });
        setPendingRequests((prev) => [req, ...prev]);
      }

      dispatchCampus('scout_run', 'targets', `Saved ${created.company} to Supabase`, [
        {
          speaker: 'Scout',
          line: `Added ${created.company} (${spottedCount + 1}/${MAX_SPOTTED_SLOTS}).`,
          highlight: true,
        },
        {
          speaker: 'Sentinel',
          line:
            input.requestScore || created.matchRating === null
              ? `Score request queued for ${created.company}.`
              : `Logged with score ${created.matchRating}/100.`,
        },
      ]);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save job.';
      setActionError(`Could not save job: ${msg}`);
      dispatchCampus('idle', 'targets', `Save error: ${msg}`, [
        { speaker: 'Sentinel', line: `Could not save job: ${msg}`, highlight: true },
      ]);
      return false;
    } finally {
      setBusy(false);
    }
  }

  // TASK 1: Approve updates public.targets directly with optimistic UI + rollback
  async function handleLockIn(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    const previousTargets = targets;
    const nowIso = new Date().toISOString();
    const nowLabel = formatTimeStamp();

    setActionError(null);
    setTargets((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, status: 'locked_in', updatedAt: nowLabel } : t,
      ),
    );
    dispatchCampus('lock_in', 'targets', `Approved ${target.company}`, [
      {
        speaker: 'Sentinel',
        line: `${target.company} approved. Ready to apply.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `1 slot opened (${Math.max(0, spottedCount - 1)}/${MAX_SPOTTED_SLOTS}).`,
      },
    ]);

    try {
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'locked_in',
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);
    } catch (err) {
      setTargets(previousTargets);
      const msg = err instanceof Error ? err.message : 'Database update failed.';
      setActionError(`Could not approve ${target.company}: ${msg}`);
      dispatchCampus('idle', 'targets', `Could not approve ${target.company}`, [
        {
          speaker: 'Sentinel',
          line: `Could not save approval for ${target.company}. Reverted.`,
          highlight: true,
        },
      ]);
    }
  }

  // TASK 1: Skip updates public.targets directly with optimistic UI + rollback
  async function handleDodge(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    const previousTargets = targets;
    const nowIso = new Date().toISOString();
    const nowLabel = formatTimeStamp();

    setActionError(null);
    setTargets((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, status: 'dodged', anchorHold: false, updatedAt: nowLabel } : t,
      ),
    );
    dispatchCampus('dodge', 'targets', `Skipped ${target.company}`, [
      {
        speaker: 'Scout',
        line: `Skipped ${target.company}. Inbox now ${Math.max(0, spottedCount - 1)}/${MAX_SPOTTED_SLOTS}.`,
        highlight: true,
      },
    ]);

    try {
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'dodged',
        anchor_hold: false,
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);
    } catch (err) {
      setTargets(previousTargets);
      const msg = err instanceof Error ? err.message : 'Database update failed.';
      setActionError(`Could not skip ${target.company}: ${msg}`);
      dispatchCampus('idle', 'targets', `Could not skip ${target.company}`, [
        {
          speaker: 'Scout',
          line: `Could not skip ${target.company}. Reverted.`,
          highlight: true,
        },
      ]);
    }
  }

  // TASK 1: Clear Hold updates public.targets directly with optimistic UI + rollback
  async function handleClearAnchorHalt(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    const previousTargets = targets;
    const nowIso = new Date().toISOString();
    const nowLabel = formatTimeStamp();

    setActionError(null);
    setTargets((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, anchorHold: false, updatedAt: nowLabel } : t,
      ),
    );
    dispatchCampus('anchor_halt', 'comms', `Cleared hold on ${target.company}`, [
      {
        speaker: 'Sentinel',
        line: `Final check cleared for ${target.company}. You can apply now.`,
        highlight: true,
      },
    ]);

    try {
      const updated = await updateTargetRow(target.dbId, userId, {
        anchor_hold: false,
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);
    } catch (err) {
      setTargets(previousTargets);
      const msg = err instanceof Error ? err.message : 'Database update failed.';
      setActionError(`Could not clear hold on ${target.company}: ${msg}`);
      dispatchCampus('idle', 'comms', `Could not clear hold on ${target.company}`, [
        {
          speaker: 'Sentinel',
          line: `Could not clear hold for ${target.company}. Reverted.`,
          highlight: true,
        },
      ]);
    }
  }

  async function handleLogMatchPlayed(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      const nowIso = new Date().toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'match_played',
        anchor_hold: false,
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);

      const nextWeekly = progress.weeklyMatchesPlayed + 1;
      const crossed =
        progress.weeklyMatchesPlayed < progress.weeklyQuestTarget &&
        nextWeekly >= progress.weeklyQuestTarget;

      const savedProgress = await savePlayerProgress(userId, {
        ...progress,
        xp: progress.xp + XP_REWARDS.matchPlayed,
        weeklyMatchesPlayed: nextWeekly,
        streakWeeks: crossed ? progress.streakWeeks + 1 : progress.streakWeeks,
      });
      setProgress(savedProgress);

      dispatchCampus('match_played', 'comms', `Marked ${target.company} applied (+10 XP)`, [
        {
          speaker: 'Sentinel',
          line: `Application saved for ${target.company} (+10 XP).`,
          highlight: true,
        },
      ]);
    });
  }

  async function handleLogPingSent(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      const nowIso = new Date().toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'ping_sent',
        pings_sent: target.pingsSent + 1,
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);

      const savedProgress = await savePlayerProgress(userId, {
        ...progress,
        xp: progress.xp + XP_REWARDS.pingSent,
        pingsLogged: progress.pingsLogged + 1,
      });
      setProgress(savedProgress);

      dispatchCampus('ping_sent', 'comms', `Follow-up sent to ${target.company} (+5 XP)`, [
        {
          speaker: 'Sentinel',
          line: `Follow-up saved for ${target.company} (+5 XP).`,
          highlight: true,
        },
      ]);
    });
  }

  async function handleMarkGoneDark(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'gone_dark',
        last_activity_at: fourteenDaysAgo,
        updated_at: new Date().toISOString(),
      });
      replaceTarget(updated);

      dispatchCampus('gone_dark', 'comms', `${target.company} marked No Reply (14d)`, [
        {
          speaker: 'Scout',
          line: `${target.company} moved to No Reply (14d+) and added to your Inbox.`,
          highlight: true,
        },
      ]);
    });
  }

  async function handleLogClutchRound(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      const nowIso = new Date().toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'clutch_round',
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);

      const savedProgress = await savePlayerProgress(userId, {
        ...progress,
        xp: progress.xp + XP_REWARDS.clutchRound,
        clutchRoundsLogged: progress.clutchRoundsLogged + 1,
      });
      setProgress(savedProgress);

      dispatchCampus('clutch_round', 'rank', `Interview at ${target.company} (+50 XP)`, [
        {
          speaker: 'Sentinel',
          line: `Interview saved for ${target.company}! +50 XP added.`,
          highlight: true,
        },
        {
          speaker: 'Scout',
          line: `Great news. Keeping the job list focused.`,
        },
      ]);
    });
  }

  async function handleLogRoundLost(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      const nowIso = new Date().toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'round_lost',
        anchor_hold: false,
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);

      const nextShards = progress.armorShards + 1;
      const nextBadges = Math.floor(nextShards / SHARDS_PER_ARMOR_BADGE);
      const forged = nextBadges > progress.rejectionArmorBadges;

      const savedProgress = await savePlayerProgress(userId, {
        ...progress,
        xp: progress.xp + XP_REWARDS.roundLost,
        armorShards: nextShards,
        rejectionArmorBadges: nextBadges,
      });
      setProgress(savedProgress);

      dispatchCampus(
        'round_lost',
        'rank',
        forged ? 'Rejection Armor badge earned (10/10)' : `Rejection saved (+5 XP, +1 armor piece)`,
        [
          {
            speaker: 'Sentinel',
            line: forged
              ? `10 of 10 armor pieces collected — Rejection Armor badge earned.`
              : `Rejection saved (+5 XP, +1 armor piece: ${nextShards % 10}/10).`,
            highlight: true,
          },
          {
            speaker: 'Scout',
            line: `Cleared off the list. Ready for the next one.`,
          },
        ],
      );
    });
  }

  async function handleLogMatchWon(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      const nowIso = new Date().toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'match_won',
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);

      const savedProgress = await savePlayerProgress(userId, {
        ...progress,
        seasonComplete: true,
      });
      setProgress(savedProgress);

      dispatchCampus('match_won', 'rank', `Offer received from ${target.company}`, [
        {
          speaker: 'Sentinel',
          line: `Offer saved from ${target.company}. Goal complete!`,
          highlight: true,
        },
        {
          speaker: 'Scout',
          line: `Job hunt complete. Well done.`,
        },
      ]);
    });
  }

  async function handleUpdateWeeklyQuestTarget(targetNum: number) {
    await runMutation(async () => {
      const savedProgress = await savePlayerProgress(userId, {
        ...progress,
        weeklyQuestTarget: targetNum,
      });
      setProgress(savedProgress);
      dispatchCampus('idle', 'rank', `Weekly goal saved (${targetNum}/week)`, [
        {
          speaker: 'Sentinel',
          line: `Weekly goal saved as ${targetNum} applications per week.`,
          highlight: true,
        },
      ]);
    });
  }

  async function handleRestoreTarget(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target || slotsFull) return;

    await runMutation(async () => {
      const nowIso = new Date().toISOString();
      const updated = await updateTargetRow(target.dbId, userId, {
        status: 'target_spotted',
        last_activity_at: nowIso,
        updated_at: nowIso,
      });
      replaceTarget(updated);
      dispatchCampus('scout_run', 'targets', `Restored ${target.company} to New Jobs`, [
        {
          speaker: 'Scout',
          line: `Moved ${target.company} back to New Jobs (${spottedCount + 1}/${MAX_SPOTTED_SLOTS}).`,
          highlight: true,
        },
      ]);
    });
  }

  async function handleDeleteTarget(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;

    await runMutation(async () => {
      await deleteTargetRow(target.dbId, userId);
      setTargets((prev) => prev.filter((t) => t.id !== id));
      dispatchCampus('dodge', 'targets', `Deleted ${target.company}`, [
        {
          speaker: 'Scout',
          line: `Removed ${target.company} from your database.`,
          highlight: true,
        },
      ]);
    });
  }

  // TASK 2: One-time Season 0 CSV import
  async function handleImportSeasonZero(preview: SeasonZeroPreview): Promise<boolean> {
    setBusy(true);
    setActionError(null);
    try {
      const updatedProgress = await importSeasonZero(userId, preview);
      setProgress(updatedProgress);
      await syncFromSupabase(false);

      dispatchCampus(
        'clutch_round',
        'rank',
        `Season 0 imported (${preview.rowCount} jobs, +${preview.seasonZeroXp} XP)`,
        [
          {
            speaker: 'Sentinel',
            line: `Season 0 imported once: ${preview.rowCount} jobs, +${preview.seasonZeroXp} XP, +${preview.rejections} armor pieces.`,
            highlight: true,
          },
          {
            speaker: 'Scout',
            line: `History loaded cleanly without touching your 10-job inbox limit.`,
          },
        ],
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Season 0 import failed.';
      setActionError(`Season 0 import failed: ${msg}`);
      dispatchCampus('idle', 'rank', `Season 0 import failed`, [
        {
          speaker: 'Sentinel',
          line: `Season 0 import failed: ${msg}`,
          highlight: true,
        },
      ]);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const drawerMeta = selectedStation ? DRAWER_COPY[selectedStation] : null;
  const lockedAgent = selectedStation
    ? SQUAD_AGENTS.find((a) => a.id === selectedStation && !a.liveInV1)
    : undefined;

  return (
    <div className={`campus-shell ${nightMode ? 'campus-shell--night' : ''}`}>
      <DioramaCampus
        selectedStation={selectedStation}
        onSelectStation={handleSelectStation}
        nightMode={nightMode}
        zoomCommand={zoomCommand}
        directive={directive}
        spottedCount={spottedCount}
        commsCount={commsItems.length}
        logCount={logs.length}
      />

      {/* Top-Left Brand + Rank Pill */}
      <div className="hud-top-left">
        <button
          type="button"
          className="brand-pill"
          onClick={() => handleSelectStation('rank')}
          title="Open Progress"
        >
          <span className="brand-icon-wrap">
            <IconRankupMark size={14} />
          </span>
          <span className="brand-word">Rankup</span>
          <span className="brand-sub tabular">
            {rankInfo.current.name} · {progress.xp} XP
          </span>
        </button>
      </div>

      {/* Top-Right Floating Nav Pill + Sync + Day/Night + Sign Out */}
      <div className="hud-top-right">
        <nav className="hud-pill" aria-label="Main sections">
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'targets' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('targets')}
          >
            Jobs
            <span className="nav-count tabular">
              {spottedCount}/{MAX_SPOTTED_SLOTS}
            </span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'squad' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('squad')}
          >
            Team
            <span className="nav-count tabular">2/8</span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'rank' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('rank')}
          >
            Progress
            <span className="nav-count tabular">L{level}</span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'comms' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('comms')}
          >
            Inbox
            <span
              className={`nav-count tabular ${
                commsItems.length > 0 ? 'nav-count--accent' : ''
              }`}
            >
              {commsItems.length}
            </span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'log' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('log')}
          >
            Activity
          </button>
        </nav>

        <button
          type="button"
          className="btn btn--sm"
          style={{ boxShadow: 'var(--shadow-hud)', border: 0 }}
          onClick={() => void syncFromSupabase(true)}
          disabled={syncing}
        >
          {syncing ? 'Syncing...' : 'Sync'}
        </button>

        <button
          type="button"
          className={`round-hud-btn ${nightMode ? 'round-hud-btn--dark' : ''}`}
          onClick={() => setNightMode((n) => !n)}
          aria-label={nightMode ? 'Switch to day mode' : 'Switch to night mode'}
          title={nightMode ? 'Switch to day' : 'Switch to night'}
        >
          {nightMode ? <IconSun size={16} /> : <IconMoon size={16} />}
        </button>

        <button
          type="button"
          className="btn btn--sm"
          style={{ boxShadow: 'var(--shadow-hud)', border: 0 }}
          onClick={onSignOut}
        >
          Sign out
        </button>
      </div>

      {/* Bottom-Left Live Team Updates Pill */}
      <div className="radio-dock">
        {radioOpen && (
          <div className="radio-popover" role="log" aria-live="polite">
            <div className="section-label" style={{ marginTop: 0 }}>
              <span>Team Updates</span>
              <span>Supabase Live</span>
            </div>
            {callouts.map((c) => (
              <div key={c.id} className="radio-entry">
                <div className="radio-head">
                  <span
                    className={
                      c.speaker === 'Scout' ? 'radio-speaker--scout' : 'radio-speaker--sentinel'
                    }
                  >
                    {c.speaker} ({c.speaker === 'Scout' ? 'Finder' : 'Scorer'})
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>{c.time}</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-body)' }}>{c.line}</div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="radio-pill"
          onClick={() => setRadioOpen((open) => !open)}
        >
          <span className="live-dot" />
          <span className="radio-pill-text">{directive.headline}</span>
        </button>
      </div>

      {/* Right-Edge Zoom Controls */}
      {!selectedStation && (
        <div className="zoom-stack" aria-label="Map zoom controls">
          <button
            type="button"
            className="round-hud-btn"
            aria-label="Zoom in"
            onClick={() => setZoomCommand((z) => ({ seq: z.seq + 1, delta: 0.18 }))}
          >
            <IconPlus size={16} />
          </button>
          <button
            type="button"
            className="round-hud-btn"
            aria-label="Zoom out"
            onClick={() => setZoomCommand((z) => ({ seq: z.seq + 1, delta: -0.18 }))}
          >
            <IconMinus size={16} />
          </button>
          <button
            type="button"
            className="round-hud-btn"
            aria-label="Reset camera view"
            onClick={() => setZoomCommand((z) => ({ seq: z.seq + 1, delta: 0, reset: true }))}
          >
            <IconCenter size={16} />
          </button>
        </div>
      )}

      {/* Right-Hand Slide-Over Panel */}
      {selectedStation && drawerMeta && (
        <aside className="station-drawer" aria-label={drawerMeta.title}>
          <div className="drawer-header">
            <div>
              <div className="drawer-kicker">{drawerMeta.kicker}</div>
              <h1 className="drawer-title">{drawerMeta.title}</h1>
              <p className="drawer-sub">{drawerMeta.subtitle}</p>
            </div>
            <button
              type="button"
              className="drawer-close"
              onClick={() => setSelectedStation(null)}
              aria-label="Close panel"
            >
              <IconClose size={15} />
            </button>
          </div>

          <div className="drawer-body">
            {actionError && (
              <div className="inline-error" role="alert">
                <span>{actionError}</span>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setActionError(null)}
                  aria-label="Dismiss error"
                >
                  <IconClose size={12} />
                </button>
              </div>
            )}

            {selectedStation === 'targets' && (
              <TargetBoardScreen
                targets={targets}
                slotsFull={slotsFull}
                scoutSearching={scoutSearching}
                latestScoutRequest={latestScoutRequest}
                busy={busy}
                onRequestScout={() => void handleRequestScout()}
                onAddManualJob={handleAddManualJob}
                onLockIn={(id) => void handleLockIn(id)}
                onDodge={(id) => void handleDodge(id)}
                onClearAnchorHalt={(id) => void handleClearAnchorHalt(id)}
                onLogMatchPlayed={(id) => void handleLogMatchPlayed(id)}
                onLogPingSent={(id) => void handleLogPingSent(id)}
                onMarkGoneDark={(id) => void handleMarkGoneDark(id)}
                onLogClutchRound={(id) => void handleLogClutchRound(id)}
                onLogRoundLost={(id) => void handleLogRoundLost(id)}
                onLogMatchWon={(id) => void handleLogMatchWon(id)}
                onRestoreTarget={(id) => void handleRestoreTarget(id)}
                onDeleteTarget={(id) => void handleDeleteTarget(id)}
              />
            )}

            {selectedStation === 'squad' && (
              <SquadScreen
                logs={logs}
                pendingRequests={pendingRequests}
                scoutSearching={scoutSearching}
                latestScoutRequest={latestScoutRequest}
                slotsFull={slotsFull}
                busy={busy}
                onRequestScout={() => void handleRequestScout()}
                onFocusStation={handleSelectStation}
              />
            )}

            {selectedStation === 'rank' && (
              <RankScreen
                progress={progress}
                busy={busy}
                onUpdateWeeklyQuestTarget={(n) => void handleUpdateWeeklyQuestTarget(n)}
                onImportSeasonZero={handleImportSeasonZero}
              />
            )}

            {selectedStation === 'comms' && (
              <CommsScreen
                items={commsItems}
                onLockIn={(id) => void handleLockIn(id)}
                onDodge={(id) => void handleDodge(id)}
                onClearAnchorHalt={(id) => void handleClearAnchorHalt(id)}
                onLogPingSent={(id) => void handleLogPingSent(id)}
                onLogRoundLost={(id) => void handleLogRoundLost(id)}
              />
            )}

            {selectedStation === 'log' && <MatchLogScreen logs={logs} />}

            {drawerMeta.locked && lockedAgent && (
              <div className="locked-card-box">
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--ink-muted)',
                    marginBottom: 8,
                  }}
                >
                  <IconLock size={13} />
                  Coming in v2
                </div>
                <div className="item-company">
                  {lockedAgent.name} ({lockedAgent.role})
                </div>
                <p className="item-note">
                  This plot is reserved for v2. Right now, only Scout (Finder) and Sentinel (Scorer) are active.
                </p>
                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => handleSelectStation('targets')}
                  >
                    Walk to Scout (Finder)
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

export default App;
