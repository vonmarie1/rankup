import { useMemo, useState } from 'react';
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
import {
  EXTRA_MOCK_SPOTTED_TARGETS,
  INITIAL_CALLOUTS,
  INITIAL_MATCH_LOG,
  INITIAL_PROGRESS,
  INITIAL_TARGETS,
  SQUAD_AGENTS,
} from './data/mockData';
import { CommsScreen } from './screens/CommsScreen';
import { MatchLogScreen } from './screens/MatchLogScreen';
import { RankScreen } from './screens/RankScreen';
import { SquadScreen } from './screens/SquadScreen';
import { TargetBoardScreen } from './screens/TargetBoardScreen';
import type {
  CampusDirective,
  CommsItem,
  MatchLogEntry,
  PlayerProgress,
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
  getRarity,
} from './utils/gameLogic';

export function App() {
  return (
    <AuthGate>
      {(_session, onSignOut) => <CampusWorkspace onSignOut={onSignOut} />}
    </AuthGate>
  );
}

const DRAWER_COPY: Record<
  StationId,
  { kicker: string; title: string; subtitle: string; locked?: boolean }
> = {
  targets: {
    kicker: 'Station 01 · Job Hunting',
    title: 'Scout Outpost',
    subtitle: 'Review Target spotted roles, Lock in or Dodge, and log match results.',
  },
  squad: {
    kicker: 'Station 02 · Fit & Roster',
    title: 'Sentinel Tower',
    subtitle: 'Only Scout and Sentinel are live in v1. Six role plots unlock in v2.',
  },
  comms: {
    kicker: 'Station 03 · Needs You',
    title: 'Comms Post',
    subtitle: 'Anchor halt holds, Gone dark threads, and 70+ Target spotted calls.',
  },
  rank: {
    kicker: 'Station 04 · Progression',
    title: 'Rank Hall',
    subtitle: 'Solo rank ladder, weekly quest discipline, Rejection Armor, and Season 0.',
  },
  log: {
    kicker: 'Station 05 · Telemetry',
    title: 'Log Archive',
    subtitle: 'Every agent action with timestamp, model, cost, result, and reason.',
  },
  support: {
    kicker: 'Locked Plot · Coming in v2',
    title: 'Support Studio',
    subtitle: 'CV tailor workstation. Locked until v2.',
    locked: true,
  },
  checker: {
    kicker: 'Locked Plot · Coming in v2',
    title: 'Checker Desk',
    subtitle: 'CV check workstation. Locked until v2.',
    locked: true,
  },
  anchor: {
    kicker: 'Locked Plot · Coming in v2',
    title: 'Anchor Gate',
    subtitle: 'Final check hold station. Locked until v2.',
    locked: true,
  },
  entry: {
    kicker: 'Locked Plot · Coming in v2',
    title: 'Entry Bay',
    subtitle: 'Application preparation station. Locked until v2.',
    locked: true,
  },
  intel: {
    kicker: 'Locked Plot · Coming in v2',
    title: 'Intel Observatory',
    subtitle: 'Automated status checker station. Locked until v2.',
    locked: true,
  },
  squad_leader: {
    kicker: 'Locked Plot · Coming in v2',
    title: 'Squad Leader Hall',
    subtitle: 'Multi-agent orchestrator pavilion. Locked until v2.',
    locked: true,
  },
};

function CampusWorkspace({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [selectedStation, setSelectedStation] = useState<StationId | null>('targets');
  const [nightMode, setNightMode] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [zoomCommand, setZoomCommand] = useState<{
    seq: number;
    delta: number;
    reset?: boolean;
  }>({ seq: 0, delta: 0 });

  const [targets, setTargets] = useState<TargetItem[]>(INITIAL_TARGETS);
  const [logs, setLogs] = useState<MatchLogEntry[]>(INITIAL_MATCH_LOG);
  const [progress, setProgress] = useState<PlayerProgress>(INITIAL_PROGRESS);
  const [mockScoutIndex, setMockScoutIndex] = useState(0);
  const [callouts, setCallouts] = useState<SquadCallout[]>(INITIAL_CALLOUTS);
  const [directive, setDirective] = useState<CampusDirective>({
    seq: 0,
    kind: 'idle',
    station: 'targets',
    headline: 'Scout and Sentinel are active on campus.',
  });

  const level = getLevelFromXp(progress.xp);
  const rankInfo = getRankInfo(progress.xp);
  const spottedCount = targets.filter((t) => t.status === 'target_spotted').length;
  const slotsFull = spottedCount >= MAX_SPOTTED_SLOTS;
  const canRunMockScout = mockScoutIndex < EXTRA_MOCK_SPOTTED_TARGETS.length;

  const commsItems = useMemo<CommsItem[]>(() => {
    const items: CommsItem[] = [];

    for (const t of targets) {
      if (t.status === 'locked_in' && t.anchorHold) {
        items.push({
          id: `c-halt-${t.id}`,
          kind: 'anchor_halt',
          urgent: true,
          label: 'Anchor halt',
          targetId: t.id,
          targetCode: t.code,
          title: `${t.company} — ${t.role}`,
          detail: 'Final check hold. Release Anchor halt before logging Match played.',
        });
      }
    }

    for (const t of targets) {
      if (t.status === 'gone_dark') {
        items.push({
          id: `c-dark-${t.id}`,
          kind: 'gone_dark',
          urgent: true,
          label: 'Gone dark',
          targetId: t.id,
          targetCode: t.code,
          title: `${t.company} — ${t.role}`,
          detail: `${t.daysSinceLastActivity} days silent. Log Ping sent (+5 XP) or Round lost.`,
        });
      }
    }

    for (const t of targets) {
      if (t.status === 'target_spotted' && t.matchRating >= 70) {
        const rarity = getRarity(t.matchRating);
        items.push({
          id: `c-dec-${t.id}`,
          kind: 'decision',
          urgent: t.matchRating >= 90,
          label: `${rarity} · ${t.matchRating}`,
          targetId: t.id,
          targetCode: t.code,
          title: `${t.company} — ${t.role}`,
          detail: t.sentinelSummary,
        });
      }
    }

    return items;
  }, [targets]);

  function dispatchCampus(
    kind: StageActionKind,
    station: StationId,
    headline: string,
    newLines: Array<{ speaker: 'Scout' | 'Sentinel'; line: string; highlight?: boolean }>,
  ) {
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
  }

  function handleSelectStation(station: StationId) {
    setSelectedStation(station);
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

  function updateTarget(id: string, updater: (t: TargetItem) => TargetItem) {
    setTargets((prev) => prev.map((t) => (t.id === id ? updater(t) : t)));
  }

  function handleRunMockScout() {
    if (slotsFull) {
      dispatchCampus('idle', 'targets', 'Board full at 10/10 slots', [
        {
          speaker: 'Scout',
          line: 'Board is at 10/10 slots. Lock in or Dodge a target to free space.',
          highlight: true,
        },
      ]);
      return;
    }
    if (!canRunMockScout) return;

    const nextMock = EXTRA_MOCK_SPOTTED_TARGETS[mockScoutIndex];
    const nextNum = 42 + mockScoutIndex;
    const code = `TGT-0${nextNum}`;
    const now = formatTimeStamp();
    const rarity = getRarity(nextMock.matchRating);
    const nextSpotted = spottedCount + 1;

    const newTarget: TargetItem = {
      id: `t-mock-${nextNum}`,
      code,
      company: nextMock.company,
      role: nextMock.role,
      location: nextMock.location,
      source: nextMock.source,
      matchRating: nextMock.matchRating,
      status: 'target_spotted',
      spottedAt: now,
      updatedAt: now,
      sentinelSummary: nextMock.sentinelSummary,
      daysSinceLastActivity: 0,
      pingsSent: 0,
    };

    const scoutLog: MatchLogEntry = {
      id: `log-scout-${nextNum}`,
      time: now,
      agentId: 'scout',
      agentName: 'Scout',
      model: 'gpt-4.1-mini',
      costUsd: 0.0011,
      result: 'Target spotted',
      reason: `Pulled ${nextMock.company} from ${nextMock.source}.`,
      targetCode: code,
    };

    const sentinelLog: MatchLogEntry = {
      id: `log-sentinel-${nextNum}`,
      time: now,
      agentId: 'sentinel',
      agentName: 'Sentinel',
      model: 'claude-3.7-sonnet',
      costUsd: 0.0038,
      result: `Match rating ${nextMock.matchRating} (${rarity})`,
      reason: nextMock.sentinelSummary,
      targetCode: code,
    };

    setTargets((prev) => [newTarget, ...prev]);
    setLogs((prev) => [sentinelLog, scoutLog, ...prev]);
    setMockScoutIndex((i) => i + 1);

    dispatchCampus(
      'scout_run',
      'targets',
      `Scout spotted ${nextMock.company} — Sentinel rated ${nextMock.matchRating}`,
      [
        {
          speaker: 'Sentinel',
          line: `${code} scored ${nextMock.matchRating} (${rarity}). ${
            nextMock.matchRating >= 80
              ? 'Worth a Lock in.'
              : nextMock.matchRating < 70
                ? 'Recommend Dodge.'
                : 'Review fit.'
          }`,
          highlight: true,
        },
        {
          speaker: 'Scout',
          line: `Target spotted: ${nextMock.company} (${nextSpotted}/${MAX_SPOTTED_SLOTS}). Walking to Sentinel.`,
        },
      ],
    );
  }

  function handleLockIn(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, status: 'locked_in', updatedAt: now }));

    dispatchCampus('lock_in', 'targets', `${target.code} locked in`, [
      {
        speaker: 'Sentinel',
        line: `${target.code} (${target.company}) set to Lock in. Ready for Match played.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `Slot opened (${Math.max(0, spottedCount - 1)}/${MAX_SPOTTED_SLOTS}).`,
      },
    ]);
  }

  function handleDodge(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, status: 'dodged', anchorHold: false, updatedAt: now }));

    dispatchCampus('dodge', 'targets', `${target.code} dodged`, [
      {
        speaker: 'Scout',
        line: `${target.code} dodged. Slots now ${Math.max(0, spottedCount - 1)}/${MAX_SPOTTED_SLOTS}.`,
        highlight: true,
      },
    ]);
  }

  function handleClearAnchorHalt(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, anchorHold: false, updatedAt: now }));

    dispatchCampus('anchor_halt', 'comms', `Anchor halt released on ${target.code}`, [
      {
        speaker: 'Sentinel',
        line: `Anchor halt cleared on ${target.code}. Ready for Match played.`,
        highlight: true,
      },
    ]);
  }

  function handleLogMatchPlayed(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({
      ...t,
      status: 'match_played',
      anchorHold: false,
      daysSinceLastActivity: 0,
      updatedAt: now,
    }));

    setProgress((prev) => {
      const nextWeekly = prev.weeklyMatchesPlayed + 1;
      const crossed =
        prev.weeklyMatchesPlayed < prev.weeklyQuestTarget &&
        nextWeekly >= prev.weeklyQuestTarget;
      return {
        ...prev,
        xp: prev.xp + XP_REWARDS.matchPlayed,
        weeklyMatchesPlayed: nextWeekly,
        streakWeeks: crossed ? prev.streakWeeks + 1 : prev.streakWeeks,
      };
    });

    dispatchCampus('match_played', 'comms', `${target.code} logged as Match played (+10 XP)`, [
      {
        speaker: 'Sentinel',
        line: `${target.code} Match played (+10 XP). Tracking reply window.`,
        highlight: true,
      },
    ]);
  }

  function handleLogPingSent(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({
      ...t,
      status: 'ping_sent',
      pingsSent: t.pingsSent + 1,
      daysSinceLastActivity: 0,
      updatedAt: now,
    }));
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + XP_REWARDS.pingSent,
      pingsLogged: prev.pingsLogged + 1,
    }));

    dispatchCampus('ping_sent', 'comms', `Ping sent on ${target.code} (+5 XP)`, [
      {
        speaker: 'Sentinel',
        line: `Ping sent to ${target.company}. +5 XP logged.`,
        highlight: true,
      },
    ]);
  }

  function handleMarkGoneDark(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({
      ...t,
      status: 'gone_dark',
      daysSinceLastActivity: Math.max(14, t.daysSinceLastActivity),
      updatedAt: now,
    }));

    dispatchCampus('gone_dark', 'comms', `${target.code} marked Gone dark`, [
      {
        speaker: 'Scout',
        line: `${target.code} marked Gone dark (14d+ silent). Sent to Comms Post.`,
        highlight: true,
      },
    ]);
  }

  function handleLogClutchRound(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({
      ...t,
      status: 'clutch_round',
      daysSinceLastActivity: 0,
      updatedAt: now,
    }));
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + XP_REWARDS.clutchRound,
      clutchRoundsLogged: prev.clutchRoundsLogged + 1,
    }));

    dispatchCampus('clutch_round', 'rank', `Clutch round on ${target.company} (+50 XP)`, [
      {
        speaker: 'Sentinel',
        line: `Clutch round logged for ${target.company}. +50 XP added at Rank Hall.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `Nice. Keeping the outpost focused.`,
      },
    ]);
  }

  function handleLogRoundLost(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({
      ...t,
      status: 'round_lost',
      anchorHold: false,
      updatedAt: now,
    }));

    const nextShards = progress.armorShards + 1;
    const forged =
      Math.floor(nextShards / SHARDS_PER_ARMOR_BADGE) > progress.rejectionArmorBadges;

    setProgress((prev) => {
      const updated = prev.armorShards + 1;
      return {
        ...prev,
        xp: prev.xp + XP_REWARDS.roundLost,
        armorShards: updated,
        rejectionArmorBadges: Math.floor(updated / SHARDS_PER_ARMOR_BADGE),
      };
    });

    dispatchCampus(
      'round_lost',
      'rank',
      forged ? 'Rejection Armor badge forged (10/10 shards)' : `Round lost (+5 XP, +1 shard)`,
      [
        {
          speaker: 'Sentinel',
          line: forged
            ? `10/10 armor shards reached. Rejection Armor badge forged.`
            : `Round lost logged (+5 XP, +1 armor shard: ${nextShards % 10}/10).`,
          highlight: true,
        },
        {
          speaker: 'Scout',
          line: `Cleared. Ready for the next target.`,
        },
      ],
    );
  }

  function handleLogMatchWon(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, status: 'match_won', updatedAt: now }));
    setProgress((prev) => ({ ...prev, seasonComplete: true }));

    dispatchCampus('match_won', 'rank', `Match won, season complete (${target.company})`, [
      {
        speaker: 'Sentinel',
        line: `Match won, season complete at ${target.company}.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `Outpost standing down. Well played.`,
      },
    ]);
  }

  function handleUpdateWeeklyQuestTarget(targetNum: number) {
    setProgress((prev) => ({ ...prev, weeklyQuestTarget: targetNum }));
    dispatchCampus('idle', 'rank', `Weekly quest set to ${targetNum}/wk`, [
      {
        speaker: 'Sentinel',
        line: `Weekly quest target updated to ${targetNum} Match played entries.`,
        highlight: true,
      },
    ]);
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
          title="Open Rank Hall"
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

      {/* Top-Right Floating Nav Pill + Day/Night + Sign Out */}
      <div className="hud-top-right">
        <nav className="hud-pill" aria-label="Campus stations">
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'targets' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('targets')}
          >
            Targets
            <span className="nav-count tabular">
              {spottedCount}/{MAX_SPOTTED_SLOTS}
            </span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'squad' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('squad')}
          >
            Squad
            <span className="nav-count tabular">2/8</span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'rank' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('rank')}
          >
            Rank
            <span className="nav-count tabular">L{level}</span>
          </button>
          <button
            type="button"
            className={`nav-pill-btn ${selectedStation === 'comms' ? 'nav-pill-btn--active' : ''}`}
            onClick={() => handleSelectStation('comms')}
          >
            Comms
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
            Log
          </button>
        </nav>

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

      {/* Bottom-Left Live Squad Radio Pill */}
      <div className="radio-dock">
        {radioOpen && (
          <div className="radio-popover" role="log" aria-live="polite">
            <div className="section-label" style={{ marginTop: 0 }}>
              <span>Squad Radio</span>
              <span>Scout + Sentinel</span>
            </div>
            {callouts.map((c) => (
              <div key={c.id} className="radio-entry">
                <div className="radio-head">
                  <span
                    className={
                      c.speaker === 'Scout' ? 'radio-speaker--scout' : 'radio-speaker--sentinel'
                    }
                  >
                    {c.speaker}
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

      {/* Right-Edge Zoom Controls (visible when drawer is closed, or stacked neatly) */}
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

      {/* Right-Hand Slide-Over Editorial Detail Drawer */}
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
              aria-label="Close station panel"
            >
              <IconClose size={15} />
            </button>
          </div>

          <div className="drawer-body">
            {selectedStation === 'targets' && (
              <TargetBoardScreen
                targets={targets}
                canRunMockScout={canRunMockScout}
                slotsFull={slotsFull}
                onRunMockScout={handleRunMockScout}
                onLockIn={handleLockIn}
                onDodge={handleDodge}
                onClearAnchorHalt={handleClearAnchorHalt}
                onLogMatchPlayed={handleLogMatchPlayed}
                onLogPingSent={handleLogPingSent}
                onMarkGoneDark={handleMarkGoneDark}
                onLogClutchRound={handleLogClutchRound}
                onLogRoundLost={handleLogRoundLost}
                onLogMatchWon={handleLogMatchWon}
              />
            )}

            {selectedStation === 'squad' && (
              <SquadScreen
                logs={logs}
                canRunMockScout={canRunMockScout}
                slotsFull={slotsFull}
                onRunMockScout={handleRunMockScout}
                onFocusStation={handleSelectStation}
              />
            )}

            {selectedStation === 'rank' && (
              <RankScreen
                progress={progress}
                onUpdateWeeklyQuestTarget={handleUpdateWeeklyQuestTarget}
              />
            )}

            {selectedStation === 'comms' && (
              <CommsScreen
                items={commsItems}
                onLockIn={handleLockIn}
                onDodge={handleDodge}
                onClearAnchorHalt={handleClearAnchorHalt}
                onLogPingSent={handleLogPingSent}
                onLogRoundLost={handleLogRoundLost}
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
                  {lockedAgent.name} — {lockedAgent.role}
                </div>
                <p className="item-note">
                  This workstation plot is reserved on your campus. In v1, only Scout and Sentinel are active.
                </p>
                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => handleSelectStation('targets')}
                  >
                    Walk to Scout Outpost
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
