import { useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { IconRankupMark } from './components/Icons';
import { SquadStage } from './components/SquadStage';
import {
  EXTRA_MOCK_SPOTTED_TARGETS,
  INITIAL_CALLOUTS,
  INITIAL_MATCH_LOG,
  INITIAL_PROGRESS,
  INITIAL_TARGETS,
} from './data/mockData';
import { CommsScreen } from './screens/CommsScreen';
import { MatchLogScreen } from './screens/MatchLogScreen';
import { RankScreen } from './screens/RankScreen';
import { SquadScreen } from './screens/SquadScreen';
import { TargetBoardScreen } from './screens/TargetBoardScreen';
import type {
  CommsItem,
  MatchLogEntry,
  PlayerProgress,
  ScreenId,
  SquadCallout,
  StageActionKind,
  StageState,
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
      {(_session, onSignOut) => <HudWorkspace onSignOut={onSignOut} />}
    </AuthGate>
  );
}

function HudWorkspace({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [screen, setScreen] = useState<ScreenId>('targets');
  const [targets, setTargets] = useState<TargetItem[]>(INITIAL_TARGETS);
  const [logs, setLogs] = useState<MatchLogEntry[]>(INITIAL_MATCH_LOG);
  const [progress, setProgress] = useState<PlayerProgress>(INITIAL_PROGRESS);
  const [mockScoutIndex, setMockScoutIndex] = useState(0);
  const [callouts, setCallouts] = useState<SquadCallout[]>(INITIAL_CALLOUTS);
  const [stage, setStage] = useState<StageState>({
    seq: 0,
    kind: 'idle',
    headline: 'STANDBY // SCOUT + SENTINEL ONLINE',
  });

  const level = getLevelFromXp(progress.xp);
  const rankInfo = getRankInfo(progress.xp);
  const shardsInSet = progress.armorShards % SHARDS_PER_ARMOR_BADGE;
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
          title: `${t.company} · ${t.role}`,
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
          title: `${t.company} · ${t.role}`,
          detail: `${t.daysSinceLastActivity}d silent. Send Ping sent (+5 XP) or close as Round lost.`,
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
          title: `${t.company} · ${t.role}`,
          detail: t.sentinelSummary,
        });
      }
    }

    return items;
  }, [targets]);

  function triggerStage(
    kind: StageActionKind,
    headline: string,
    newLines: Array<{ speaker: 'Scout' | 'Sentinel'; line: string; highlight?: boolean }>,
  ) {
    const now = formatTimeStamp();
    setStage((prev) => ({
      seq: prev.seq + 1,
      kind,
      headline,
    }));
    setCallouts((prev) => {
      const nextEntries: SquadCallout[] = newLines.map((item, idx) => ({
        id: `call-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        speaker: item.speaker,
        time: now,
        line: item.line,
        highlight: item.highlight,
      }));
      return [...nextEntries, ...prev.map((p) => ({ ...p, highlight: false }))].slice(0, 7);
    });
  }

  function updateTarget(id: string, updater: (t: TargetItem) => TargetItem) {
    setTargets((prev) => prev.map((t) => (t.id === id ? updater(t) : t)));
  }

  function handleRunMockScout() {
    if (slotsFull) {
      triggerStage('idle', 'BOARD FULL // 10/10 SLOTS', [
        {
          speaker: 'Scout',
          line: 'Board at 10/10 cap. Lock in or Dodge a target to open a slot.',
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

    triggerStage('scout_run', `${code} // RATING ${nextMock.matchRating} (${rarity.toUpperCase()})`, [
      {
        speaker: 'Sentinel',
        line: `${code} scored ${nextMock.matchRating} (${rarity}). ${
          nextMock.matchRating >= 80 ? 'Strong Lock in.' : nextMock.matchRating < 70 ? 'Suggest Dodge.' : 'Review fit.'
        }`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `Target spotted: ${nextMock.company} (${nextSpotted}/${MAX_SPOTTED_SLOTS}). Passing to Sentinel.`,
      },
    ]);
  }

  function handleLockIn(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, status: 'locked_in', updatedAt: now }));

    triggerStage('lock_in', `${target.code} // LOCK IN`, [
      {
        speaker: 'Sentinel',
        line: `${target.code} (${target.company}) locked in. Ready for Match played.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `Slot cleared (${Math.max(0, spottedCount - 1)}/${MAX_SPOTTED_SLOTS}). Standing by.`,
      },
    ]);
  }

  function handleDodge(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, status: 'dodged', anchorHold: false, updatedAt: now }));

    triggerStage('dodge', `${target.code} // DODGED`, [
      {
        speaker: 'Scout',
        line: `${target.code} dodged. Board now ${Math.max(0, spottedCount - 1)}/${MAX_SPOTTED_SLOTS}.`,
        highlight: true,
      },
    ]);
  }

  function handleClearAnchorHalt(id: string) {
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    const now = formatTimeStamp();
    updateTarget(id, (t) => ({ ...t, anchorHold: false, updatedAt: now }));

    triggerStage('anchor_halt', `${target.code} // HALT RELEASED`, [
      {
        speaker: 'Sentinel',
        line: `Anchor halt cleared on ${target.code}. Go ahead with Match played.`,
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

    const hitQuest =
      progress.weeklyMatchesPlayed < progress.weeklyQuestTarget &&
      progress.weeklyMatchesPlayed + 1 >= progress.weeklyQuestTarget;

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

    triggerStage('match_played', `${target.code} // MATCH PLAYED (+10 XP)`, [
      {
        speaker: 'Sentinel',
        line: hitQuest
          ? `${target.code} Match played (+10 XP). Weekly quest hit, streak extended.`
          : `${target.code} Match played (+10 XP). Watching reply window.`,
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

    triggerStage('ping_sent', `${target.code} // PING SENT (+5 XP)`, [
      {
        speaker: 'Sentinel',
        line: `Ping sent on ${target.code} (${target.company}). +5 XP logged.`,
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

    triggerStage('gone_dark', `${target.code} // GONE DARK`, [
      {
        speaker: 'Scout',
        line: `${target.code} marked Gone dark (14d+ silent). Queued in Comms.`,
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

    triggerStage('clutch_round', `${target.code} // CLUTCH ROUND (+50 XP)`, [
      {
        speaker: 'Sentinel',
        line: `Clutch round active on ${target.company}. +50 XP added.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `High-value thread. Keeping board focused.`,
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

    triggerStage(
      'round_lost',
      forged ? `${target.code} // ARMOR BADGE FORGED` : `${target.code} // ROUND LOST (+5 XP)`,
      [
        {
          speaker: 'Sentinel',
          line: forged
            ? `Round lost (+5 XP, 10/10 shards). Rejection Armor badge forged.`
            : `Round lost on ${target.code}. +5 XP and +1 armor shard (${nextShards % 10}/10).`,
          highlight: true,
        },
        {
          speaker: 'Scout',
          line: `Logged and cleared. Next target ready.`,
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

    triggerStage('match_won', `${target.code} // MATCH WON, SEASON COMPLETE`, [
      {
        speaker: 'Sentinel',
        line: `Match won, season complete on ${target.company}.`,
        highlight: true,
      },
      {
        speaker: 'Scout',
        line: `Stand down confirmed. Pipeline complete.`,
      },
    ]);
  }

  function handleUpdateWeeklyQuestTarget(targetNum: number) {
    setProgress((prev) => ({ ...prev, weeklyQuestTarget: targetNum }));
    triggerStage('idle', `WEEKLY QUEST // ${targetNum} MATCHES`, [
      {
        speaker: 'Sentinel',
        line: `Weekly quest target updated to ${targetNum} Match played.`,
        highlight: true,
      },
    ]);
  }

  return (
    <div className="hud-app">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <span className="brand-mark">
              <IconRankupMark size={18} />
            </span>
            <span className="brand-title">RANKUP</span>
          </div>

          <nav className="topnav" aria-label="HUD navigation">
            <button
              type="button"
              className={`topnav-btn ${screen === 'targets' ? 'topnav-btn--active' : ''}`}
              onClick={() => setScreen('targets')}
            >
              Targets
              <span className="topnav-count tabular">
                {spottedCount}/{MAX_SPOTTED_SLOTS}
              </span>
            </button>
            <button
              type="button"
              className={`topnav-btn ${screen === 'squad' ? 'topnav-btn--active' : ''}`}
              onClick={() => setScreen('squad')}
            >
              Squad
              <span className="topnav-count tabular">2/8</span>
            </button>
            <button
              type="button"
              className={`topnav-btn ${screen === 'rank' ? 'topnav-btn--active' : ''}`}
              onClick={() => setScreen('rank')}
            >
              Rank
              <span className="topnav-count tabular">L{level}</span>
            </button>
            <button
              type="button"
              className={`topnav-btn ${screen === 'comms' ? 'topnav-btn--active' : ''}`}
              onClick={() => setScreen('comms')}
            >
              Comms
              <span
                className={`topnav-count tabular ${
                  commsItems.length > 0 ? 'topnav-count--accent' : ''
                }`}
              >
                {commsItems.length}
              </span>
            </button>
            <button
              type="button"
              className={`topnav-btn ${screen === 'log' ? 'topnav-btn--active' : ''}`}
              onClick={() => setScreen('log')}
            >
              Log
              <span className="topnav-count tabular">{logs.length}</span>
            </button>
          </nav>
        </div>

        <div className="topbar-right tabular">
          <div className="hud-stat">
            <span className="hud-stat-label">Rank</span>
            <span className="hud-stat-val hud-stat-val--accent">{rankInfo.current.name}</span>
          </div>

          <div className="hud-stat">
            <span className="hud-stat-val">{progress.xp}</span>
            <span className="hud-stat-label">XP</span>
            <div className="xp-mini" aria-label={`Rank progress ${rankInfo.progressPct}%`}>
              <div className="xp-mini-fill" style={{ width: `${rankInfo.progressPct}%` }} />
            </div>
          </div>

          <div className="hud-stat">
            <span className="hud-stat-label">Quest</span>
            <span className="hud-stat-val">
              {progress.weeklyMatchesPlayed}/{progress.weeklyQuestTarget}
            </span>
          </div>

          <div className="hud-stat">
            <span className="hud-stat-label">Shards</span>
            <span className="hud-stat-val">
              {shardsInSet}/{SHARDS_PER_ARMOR_BADGE}
            </span>
          </div>

          <button type="button" className="btn btn--quiet btn--sm" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <div className="workspace">
        <main className="stage-column">
          {screen === 'targets' && (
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

          {screen === 'squad' && (
            <SquadScreen
              logs={logs}
              canRunMockScout={canRunMockScout}
              slotsFull={slotsFull}
              onRunMockScout={handleRunMockScout}
            />
          )}

          {screen === 'rank' && (
            <RankScreen
              progress={progress}
              onUpdateWeeklyQuestTarget={handleUpdateWeeklyQuestTarget}
            />
          )}

          {screen === 'comms' && (
            <CommsScreen
              items={commsItems}
              onLockIn={handleLockIn}
              onDodge={handleDodge}
              onClearAnchorHalt={handleClearAnchorHalt}
              onLogPingSent={handleLogPingSent}
              onLogRoundLost={handleLogRoundLost}
            />
          )}

          {screen === 'log' && <MatchLogScreen logs={logs} />}
        </main>

        <SquadStage stage={stage} callouts={callouts} spottedCount={spottedCount} />
      </div>
    </div>
  );
}

export default App;
