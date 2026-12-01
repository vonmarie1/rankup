import { useMemo, useState } from 'react';
import {
  IconClose,
  IconComms,
  IconLog,
  IconRank,
  IconRankupMark,
  IconShield,
  IconSquad,
  IconTarget,
} from './components/Icons';
import {
  EXTRA_MOCK_SPOTTED_TARGETS,
  INITIAL_MATCH_LOG,
  INITIAL_PROGRESS,
  INITIAL_TARGETS,
} from './data/mockData';
import { CommsScreen } from './screens/CommsScreen';
import { MatchLogScreen } from './screens/MatchLogScreen';
import { RankScreen } from './screens/RankScreen';
import { SquadScreen } from './screens/SquadScreen';
import { TargetBoardScreen } from './screens/TargetBoardScreen';
import type { CommsItem, MatchLogEntry, PlayerProgress, ScreenId, TargetItem } from './types/rankup';
import {
  SHARDS_PER_ARMOR_BADGE,
  XP_REWARDS,
  formatTimeStamp,
  getLevelFromXp,
  getRankInfo,
  getRarity,
} from './utils/gameLogic';

export function App() {
  const [screen, setScreen] = useState<ScreenId>('targets');
  const [targets, setTargets] = useState<TargetItem[]>(INITIAL_TARGETS);
  const [logs, setLogs] = useState<MatchLogEntry[]>(INITIAL_MATCH_LOG);
  const [progress, setProgress] = useState<PlayerProgress>(INITIAL_PROGRESS);
  const [mockScoutIndex, setMockScoutIndex] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const level = getLevelFromXp(progress.xp);
  const rankInfo = getRankInfo(progress.xp);
  const currentShardsInSet = progress.armorShards % SHARDS_PER_ARMOR_BADGE;
  const spottedCount = targets.filter((t) => t.status === 'target_spotted').length;

  const commsItems = useMemo<CommsItem[]>(() => {
    const items: CommsItem[] = [];

    for (const target of targets) {
      if (target.status === 'locked_in' && target.anchorHold) {
        items.push({
          id: `comms-halt-${target.id}`,
          kind: 'anchor_halt',
          urgent: true,
          label: 'Anchor halt',
          targetId: target.id,
          targetCode: target.code,
          title: `${target.company} // ${target.role}`,
          detail: 'Held for final check before Match played. Release Anchor halt when ready.',
        });
      }
    }

    for (const target of targets) {
      if (target.status === 'gone_dark') {
        items.push({
          id: `comms-dark-${target.id}`,
          kind: 'gone_dark',
          urgent: true,
          label: 'Gone dark',
          targetId: target.id,
          targetCode: target.code,
          title: `${target.company} // ${target.role}`,
          detail: `${target.daysSinceLastActivity} days with no reply. Send a follow-up (Ping sent +5 XP) or close as Round lost.`,
        });
      }
    }

    for (const target of targets) {
      if (target.status === 'target_spotted' && target.matchRating >= 70) {
        const rarity = getRarity(target.matchRating);
        items.push({
          id: `comms-decision-${target.id}`,
          kind: 'decision',
          urgent: target.matchRating >= 90,
          label: `${rarity} // Rating ${target.matchRating}`,
          targetId: target.id,
          targetCode: target.code,
          title: `${target.company} // ${target.role}`,
          detail: target.sentinelSummary,
        });
      }
    }

    return items;
  }, [targets]);

  const canRunMockScout = mockScoutIndex < EXTRA_MOCK_SPOTTED_TARGETS.length;

  function updateTarget(id: string, updater: (t: TargetItem) => TargetItem): TargetItem | undefined {
    let updated: TargetItem | undefined;
    setTargets((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        updated = updater(item);
        return updated;
      }),
    );
    return updated;
  }

  function handleRunMockScout() {
    if (!canRunMockScout) return;
    const nextMock = EXTRA_MOCK_SPOTTED_TARGETS[mockScoutIndex];
    const nextNum = 42 + mockScoutIndex;
    const code = `TGT-0${nextNum}`;
    const now = formatTimeStamp();
    const rarity = getRarity(nextMock.matchRating);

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
      signals: nextMock.signals,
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
      reason: `Pulled ${nextMock.company} (${nextMock.role}) from ${nextMock.source}.`,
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
    setNotice(
      `Scout spotted ${code} (${nextMock.company}). Sentinel scored Match rating ${nextMock.matchRating} (${rarity}).`,
    );
  }

  function handleLockIn(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      status: 'locked_in',
      updatedAt: now,
    }));
    setNotice(`${target.code} set to Lock in. Ready to log Match played once applied.`);
  }

  function handleDodge(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      status: 'dodged',
      anchorHold: false,
      updatedAt: now,
    }));
    setNotice(`${target.code} marked Dodge and moved to Closed.`);
  }

  function handleClearAnchorHalt(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      anchorHold: false,
      updatedAt: now,
    }));
    setNotice(`${target.code} Anchor halt released. Ready for Match played.`);
  }

  function handleLogMatchPlayed(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      status: 'match_played',
      anchorHold: false,
      daysSinceLastActivity: 0,
      updatedAt: now,
    }));
    setProgress((prev) => {
      const nextWeekly = prev.weeklyMatchesPlayed + 1;
      const crossedQuest =
        prev.weeklyMatchesPlayed < prev.weeklyQuestTarget &&
        nextWeekly >= prev.weeklyQuestTarget;
      return {
        ...prev,
        xp: prev.xp + XP_REWARDS.matchPlayed,
        weeklyMatchesPlayed: nextWeekly,
        streakWeeks: crossedQuest ? prev.streakWeeks + 1 : prev.streakWeeks,
      };
    });
    setNotice(`${target.code} logged as Match played (+${XP_REWARDS.matchPlayed} XP).`);
  }

  function handleLogPingSent(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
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
    setNotice(`${target.code} logged as Ping sent (+${XP_REWARDS.pingSent} XP).`);
  }

  function handleMarkGoneDark(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      status: 'gone_dark',
      daysSinceLastActivity: Math.max(14, t.daysSinceLastActivity),
      updatedAt: now,
    }));
    setNotice(`${target.code} marked Gone dark and queued in Comms.`);
  }

  function handleLogClutchRound(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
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
    setNotice(`${target.code} advanced to Clutch round (+${XP_REWARDS.clutchRound} XP).`);
  }

  function handleLogRoundLost(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      status: 'round_lost',
      anchorHold: false,
      updatedAt: now,
    }));

    const nextShards = progress.armorShards + 1;
    const forgedBadge =
      Math.floor(nextShards / SHARDS_PER_ARMOR_BADGE) > progress.rejectionArmorBadges;

    setProgress((prev) => {
      const updatedShards = prev.armorShards + 1;
      return {
        ...prev,
        xp: prev.xp + XP_REWARDS.roundLost,
        armorShards: updatedShards,
        rejectionArmorBadges: Math.floor(updatedShards / SHARDS_PER_ARMOR_BADGE),
      };
    });

    setNotice(
      forgedBadge
        ? `${target.code} logged as Round lost (+${XP_REWARDS.roundLost} XP, +1 armor shard). Rejection Armor badge forged.`
        : `${target.code} logged as Round lost (+${XP_REWARDS.roundLost} XP, +1 armor shard).`,
    );
  }

  function handleLogMatchWon(id: string) {
    const now = formatTimeStamp();
    const target = targets.find((t) => t.id === id);
    if (!target) return;
    updateTarget(id, (t) => ({
      ...t,
      status: 'match_won',
      updatedAt: now,
    }));
    setProgress((prev) => ({
      ...prev,
      seasonComplete: true,
    }));
    setNotice(`${target.code}: Match won, season complete.`);
  }

  function handleUpdateWeeklyQuestTarget(targetNum: number) {
    setProgress((prev) => ({
      ...prev,
      weeklyQuestTarget: targetNum,
    }));
    setNotice(`Weekly quest target updated to ${targetNum} Match played entries.`);
  }

  return (
    <div className="hud-shell">
      <header className="hud-topbar">
        <div className="hud-brand">
          <span className="hud-brand-mark">
            <IconRankupMark size={20} />
          </span>
          <span className="hud-brand-name">RANKUP</span>
          <span className="hud-brand-tag">V1 MOCK</span>
        </div>

        <div className="hud-telemetry tabular">
          <div className="telemetry-cell">
            <div>
              <span className="telemetry-label">Rank // LVL {level}</span>
              <span className="telemetry-value telemetry-value--accent">
                {rankInfo.current.name}
              </span>
            </div>
          </div>

          <div className="telemetry-cell telemetry-cell--grow">
            <div>
              <span className="telemetry-label">XP Progress</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="telemetry-value">{progress.xp}</span>
                <div className="xp-track" aria-label={`Rank progress ${rankInfo.progressPct}%`}>
                  <div className="xp-fill" style={{ width: `${rankInfo.progressPct}%` }} />
                </div>
                <span className="telemetry-sub">
                  {rankInfo.next ? `${rankInfo.xpToNext} to ${rankInfo.next.name}` : 'MAX'}
                </span>
              </div>
            </div>
          </div>

          <div className="telemetry-cell">
            <div>
              <span className="telemetry-label">Weekly Quest</span>
              <span className="telemetry-value">
                {progress.weeklyMatchesPlayed}/{progress.weeklyQuestTarget}
              </span>
            </div>
          </div>

          <div className="telemetry-cell">
            <div>
              <span className="telemetry-label">Streak</span>
              <span className="telemetry-value">{progress.streakWeeks}W</span>
            </div>
          </div>

          <div className="telemetry-cell">
            <IconShield size={16} />
            <div>
              <span className="telemetry-label">Armor Shards</span>
              <span className="telemetry-value">
                {currentShardsInSet}/{SHARDS_PER_ARMOR_BADGE}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="telemetry-cell--button"
            onClick={() => setScreen('comms')}
          >
            <IconComms size={16} />
            <div>
              <span className="telemetry-label">Comms</span>
              <span
                className={`telemetry-value ${
                  commsItems.length > 0 ? 'telemetry-value--accent' : ''
                }`}
              >
                {commsItems.length}
              </span>
            </div>
          </button>
        </div>
      </header>

      <aside className="hud-nav">
        <div>
          <div className="nav-section-label">HUD Screens</div>
          <nav className="nav-list" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-item ${screen === 'targets' ? 'nav-item--active' : ''}`}
              onClick={() => setScreen('targets')}
            >
              <span className="nav-item-left">
                <IconTarget size={16} />
                <span className="nav-item-label">Target board</span>
              </span>
              <span className="nav-count tabular">{spottedCount}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${screen === 'squad' ? 'nav-item--active' : ''}`}
              onClick={() => setScreen('squad')}
            >
              <span className="nav-item-left">
                <IconSquad size={16} />
                <span className="nav-item-label">Squad</span>
              </span>
              <span className="nav-count tabular">2/8</span>
            </button>

            <button
              type="button"
              className={`nav-item ${screen === 'rank' ? 'nav-item--active' : ''}`}
              onClick={() => setScreen('rank')}
            >
              <span className="nav-item-left">
                <IconRank size={16} />
                <span className="nav-item-label">XP and rank</span>
              </span>
              <span className="nav-count tabular">L{level}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${screen === 'comms' ? 'nav-item--active' : ''}`}
              onClick={() => setScreen('comms')}
            >
              <span className="nav-item-left">
                <IconComms size={16} />
                <span className="nav-item-label">Comms</span>
              </span>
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
              className={`nav-item ${screen === 'log' ? 'nav-item--active' : ''}`}
              onClick={() => setScreen('log')}
            >
              <span className="nav-item-left">
                <IconLog size={16} />
                <span className="nav-item-label">Match log</span>
              </span>
              <span className="nav-count tabular">{logs.length}</span>
            </button>
          </nav>
        </div>

        <div className="nav-footer tabular">
          <div className="nav-footer-row">
            <span>DATA MODE</span>
            <span className="nav-footer-val">LOCAL MOCK</span>
          </div>
          <div className="nav-footer-row">
            <span>LIVE SQUAD</span>
            <span className="nav-footer-val">SCOUT / SENTINEL</span>
          </div>
          <div className="nav-footer-row">
            <span>SEASON</span>
            <span className="nav-footer-val">
              {progress.seasonComplete ? 'COMPLETE' : `S0${progress.season}`}
            </span>
          </div>
        </div>
      </aside>

      <main className="hud-main">
        {notice && (
          <div className="notice-bar" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setNotice(null)}
              aria-label="Dismiss status notice"
            >
              <IconClose size={12} />
            </button>
          </div>
        )}

        {screen === 'targets' && (
          <TargetBoardScreen
            targets={targets}
            canRunMockScout={canRunMockScout}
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
    </div>
  );
}
export default App;
