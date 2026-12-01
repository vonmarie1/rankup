import { IconCheck, IconShield } from '../components/Icons';
import type { PlayerProgress } from '../types/rankup';
import {
  RANK_LADDER,
  SHARDS_PER_ARMOR_BADGE,
  XP_REWARDS,
  getBadges,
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
  const rankInfo = getRankInfo(progress.xp);
  const badges = getBadges(progress);
  const shardsInSet = progress.armorShards % SHARDS_PER_ARMOR_BADGE;

  return (
    <section className="rank-layout">
      <div className="flat-panel">
        <div className="flat-panel-title">
          <span>Rank Ladder (Solo)</span>
          <span className="tabular">{progress.xp} XP</span>
        </div>

        <div className="tabular">
          {[...RANK_LADDER].reverse().map((tier) => {
            const isCurrent = tier.tier === rankInfo.current.tier;
            const isPassed = progress.xp >= tier.minXp && !isCurrent;
            return (
              <div
                key={tier.tier}
                className={`ladder-row ${
                  isCurrent ? 'ladder-row--current' : !isPassed ? 'ladder-row--future' : ''
                }`}
              >
                <span className="mono muted">0{tier.tier}</span>
                <span className="ladder-name">{tier.name}</span>
                <span className="mono">
                  {isCurrent ? (
                    <span className="status-word--accent">CURRENT</span>
                  ) : isPassed ? (
                    <IconCheck size={13} />
                  ) : (
                    `${tier.minXp} XP`
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="stack-sm">
        <div className="flat-panel">
          <div className="flat-panel-title">
            <span>Rejection Armor</span>
            <span className="tabular">
              <IconShield size={12} /> {shardsInSet}/{SHARDS_PER_ARMOR_BADGE}
            </span>
          </div>
          <div className="shard-bar" aria-label="Armor shards">
            {Array.from({ length: SHARDS_PER_ARMOR_BADGE }).map((_, idx) => (
              <div
                key={idx}
                className={`shard-cell ${idx < shardsInSet ? 'shard-cell--on' : ''}`}
              />
            ))}
          </div>
          <div className="mono muted tabular">
            Round lost = +5 XP + 1 shard · Badges forged: {progress.rejectionArmorBadges}
          </div>
        </div>

        <div className="flat-panel">
          <div className="flat-panel-title">
            <span>Weekly Quest (5-10)</span>
            <span className="tabular">
              {progress.weeklyMatchesPlayed}/{progress.weeklyQuestTarget} · {progress.streakWeeks}W streak
            </span>
          </div>
          <div className="filter-bar" style={{ marginBottom: 0 }}>
            {[5, 6, 7, 8, 9, 10].map((num) => (
              <button
                key={num}
                type="button"
                className={`filter-chip ${
                  progress.weeklyQuestTarget === num ? 'filter-chip--active' : ''
                }`}
                onClick={() => onUpdateWeeklyQuestTarget(num)}
              >
                {num}/wk
              </button>
            ))}
          </div>
        </div>

        <div className="flat-panel">
          <div className="flat-panel-title">
            <span>XP Values & Season 0</span>
            <span>Counted once</span>
          </div>
          <div className="mini-list tabular">
            <div className="mini-row">
              <span>Match played</span>
              <span className="mono">+{XP_REWARDS.matchPlayed} XP</span>
            </div>
            <div className="mini-row">
              <span>Ping sent</span>
              <span className="mono">+{XP_REWARDS.pingSent} XP</span>
            </div>
            <div className="mini-row">
              <span>Clutch round</span>
              <span className="mono">+{XP_REWARDS.clutchRound} XP</span>
            </div>
            <div className="mini-row">
              <span>Round lost</span>
              <span className="mono">+{XP_REWARDS.roundLost} XP + 1 shard</span>
            </div>
            <div className="mini-row">
              <span>Season 0 import ({progress.seasonZero.recordsImported})</span>
              <span className="mono status-word--accent">+{progress.seasonZero.xpAwarded} XP</span>
            </div>
          </div>
        </div>

        <div className="flat-panel">
          <div className="flat-panel-title">
            <span>Badges</span>
            <span>
              {badges.filter((b) => b.earned).length}/{badges.length}
            </span>
          </div>
          <div className="mini-list tabular">
            {badges.map((badge) => (
              <div key={badge.id} className="mini-row">
                <span style={{ color: badge.earned ? 'var(--text)' : 'var(--text-muted)' }}>
                  {badge.name}
                </span>
                <span className={`mono ${badge.earned ? 'status-word--accent' : 'muted'}`}>
                  {badge.progressText}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
