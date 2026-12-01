import { IconCheck, IconShield } from '../components/Icons';
import type { PlayerProgress } from '../types/rankup';
import {
  RANK_LADDER,
  SHARDS_PER_ARMOR_BADGE,
  XP_REWARDS,
  getBadges,
  getLevelFromXp,
  getRankInfo,
} from '../utils/gameLogic';

interface RankScreenProps {
  progress: PlayerProgress;
  onUpdateWeeklyQuestTarget: (target: number) => void;
}

export function RankScreen({
  progress,
  onUpdateWeeklyQuestTarget,
}: RankScreenProps) {
  const level = getLevelFromXp(progress.xp);
  const rankInfo = getRankInfo(progress.xp);
  const badges = getBadges(progress);
  const currentShardsInSet = progress.armorShards % SHARDS_PER_ARMOR_BADGE;
  const weeklyPct = Math.min(
    100,
    Math.round((progress.weeklyMatchesPlayed / progress.weeklyQuestTarget) * 100),
  );

  return (
    <section>
      <header className="screen-header">
        <div>
          <div className="screen-kicker">PROGRESSION // SEASON {progress.season}</div>
          <h1 className="screen-title">XP and Rank</h1>
          <p className="screen-subtitle">
            Personal rank ladder, weekly quest discipline, and Rejection Armor. No public leaderboard.
          </p>
        </div>
        <div className="screen-actions">
          <span className="tag">
            {progress.seasonComplete ? 'Match won, season complete' : `Season ${progress.season} active`}
          </span>
        </div>
      </header>

      <div className="kpi-strip tabular">
        <div className="kpi-box">
          <div className="kpi-label">Current rank</div>
          <div className="kpi-number kpi-number--accent">{rankInfo.current.name}</div>
          <div className="kpi-meta">Level {level} // Tier {rankInfo.current.tier} of {RANK_LADDER.length}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Total XP</div>
          <div className="kpi-number">{progress.xp}</div>
          <div className="kpi-meta">
            {rankInfo.next ? `${rankInfo.xpToNext} XP to ${rankInfo.next.name}` : 'Max rank reached'}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Weekly quest</div>
          <div className="kpi-number">
            {progress.weeklyMatchesPlayed} / {progress.weeklyQuestTarget}
          </div>
          <div className="kpi-meta">{weeklyPct}% of 5-10 Match played goal</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Weekly streak</div>
          <div className="kpi-number">{progress.streakWeeks}W</div>
          <div className="kpi-meta">Consecutive weeks hitting quota</div>
        </div>
      </div>

      <div className="two-col">
        <div className="stack-md">
          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Rank Ladder</h2>
              <span className="mono muted">Original progression // Solo only</span>
            </div>
            <div className="ladder-list tabular">
              {[...RANK_LADDER].reverse().map((tier) => {
                const isCurrent = tier.tier === rankInfo.current.tier;
                const isPassed = progress.xp >= tier.minXp && !isCurrent;
                const rowClass = isCurrent
                  ? 'ladder-row--current'
                  : isPassed
                    ? 'ladder-row--passed'
                    : 'ladder-row--future';

                return (
                  <div key={tier.tier} className={`ladder-row ${rowClass}`}>
                    <span className="ladder-tier">T0{tier.tier}</span>
                    <span className="ladder-name">{tier.name}</span>
                    <span className="mono">{tier.minXp} XP</span>
                    <span>
                      {isCurrent ? (
                        <span className="tag tag--live">Current</span>
                      ) : isPassed ? (
                        <span className="tag">
                          <IconCheck size={11} />
                          Cleared
                        </span>
                      ) : (
                        <span className="mono muted">+{tier.minXp - progress.xp} XP</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Badges</h2>
              <span className="mono muted">
                {badges.filter((b) => b.earned).length} / {badges.length} unlocked
              </span>
            </div>
            <div className="panel-body">
              <div className="badge-grid">
                {badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`badge-card ${badge.earned ? 'badge-card--earned' : ''}`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div className="badge-name">{badge.name}</div>
                      <span className={`tag ${badge.earned ? 'tag--live' : 'tag--locked'}`}>
                        {badge.earned ? 'Earned' : 'Locked'}
                      </span>
                    </div>
                    <div className="badge-desc">{badge.rule}</div>
                    <div className="mono muted" style={{ marginTop: 8, fontSize: 11 }}>
                      {badge.progressText}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="stack-md">
          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Rejection Armor</h2>
              <span className="mono tabular">
                <IconShield size={13} /> {currentShardsInSet} / {SHARDS_PER_ARMOR_BADGE} shards
              </span>
            </div>
            <div className="panel-body">
              <div className="mono muted" style={{ fontSize: 12 }}>
                Every Round lost grants +{XP_REWARDS.roundLost} XP and 1 armor shard. Ten shards forge a Rejection Armor badge.
              </div>
              <div className="shard-grid" aria-label="Armor shards progress">
                {Array.from({ length: SHARDS_PER_ARMOR_BADGE }).map((_, index) => (
                  <div
                    key={index}
                    className={`shard-slot ${index < currentShardsInSet ? 'shard-slot--filled' : ''}`}
                  />
                ))}
              </div>
              <div
                className="mono tabular"
                style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}
              >
                <span>Total shards logged: {progress.armorShards}</span>
                <span>Badges forged: {progress.rejectionArmorBadges}</span>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Weekly Quest Target</h2>
              <span className="mono muted">Quality range: 5-10</span>
            </div>
            <div className="panel-body">
              <div className="mono muted" style={{ fontSize: 12, marginBottom: 10 }}>
                XP rewards disciplined applications, not mass spraying. Set weekly Match played target:
              </div>
              <div className="filter-group tabular">
                {[5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`filter-btn ${
                      progress.weeklyQuestTarget === num ? 'filter-btn--active' : ''
                    }`}
                    onClick={() => onUpdateWeeklyQuestTarget(num)}
                  >
                    {num} / wk
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">XP Ledger</h2>
              <span className="mono muted">Fixed v1 values</span>
            </div>
            <div className="table-wrap" style={{ border: 0 }}>
              <table className="hud-table tabular">
                <tbody>
                  <tr>
                    <td>Match played (application sent)</td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      +{XP_REWARDS.matchPlayed} XP
                    </td>
                  </tr>
                  <tr>
                    <td>Ping sent (follow-up sent)</td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      +{XP_REWARDS.pingSent} XP
                    </td>
                  </tr>
                  <tr>
                    <td>Clutch round (interview)</td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      +{XP_REWARDS.clutchRound} XP
                    </td>
                  </tr>
                  <tr>
                    <td>Round lost (rejected)</td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      +{XP_REWARDS.roundLost} XP + 1 shard
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Season 0 Import</h2>
              <span className="tag">Counted once</span>
            </div>
            <div className="panel-body tabular">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span className="muted">Legacy tracker records</span>
                <span className="mono">{progress.seasonZero.recordsImported}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span className="muted">One-time XP credit</span>
                <span className="mono">+{progress.seasonZero.xpAwarded} XP</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="muted">Status</span>
                <span className="mono">Locked (cannot re-credit)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
