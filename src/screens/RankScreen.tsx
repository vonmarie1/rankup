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
    <div className="tabular">
      <div className="section-label">
        <span>Rejection Armor</span>
        <span>
          <IconShield size={12} /> {shardsInSet}/{SHARDS_PER_ARMOR_BADGE} shards
        </span>
      </div>

      <div className="shard-grid" aria-label="Armor shards progress">
        {Array.from({ length: SHARDS_PER_ARMOR_BADGE }).map((_, idx) => (
          <div
            key={idx}
            className={`shard-pip ${idx < shardsInSet ? 'shard-pip--on' : ''}`}
          />
        ))}
      </div>
      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 14 }}>
        Round lost = +{XP_REWARDS.roundLost} XP + 1 armor shard. Forged badges: {progress.rejectionArmorBadges}.
      </div>

      <div className="section-label">
        <span>Weekly Quest (5-10)</span>
        <span>
          {progress.weeklyMatchesPlayed}/{progress.weeklyQuestTarget} ({progress.streakWeeks}w streak)
        </span>
      </div>
      <div className="chip-row">
        {[5, 6, 7, 8, 9, 10].map((num) => (
          <button
            key={num}
            type="button"
            className={`soft-chip ${progress.weeklyQuestTarget === num ? 'soft-chip--active' : ''}`}
            onClick={() => onUpdateWeeklyQuestTarget(num)}
          >
            {num}/wk
          </button>
        ))}
      </div>

      <div className="section-label">
        <span>Solo Rank Ladder</span>
        <span>{progress.xp} XP</span>
      </div>
      <div>
        {[...RANK_LADDER].reverse().map((tier) => {
          const isCurrent = tier.tier === rankInfo.current.tier;
          const isPassed = progress.xp >= tier.minXp && !isCurrent;
          return (
            <div
              key={tier.tier}
              className={`spec-row ${isCurrent ? 'spec-row--current' : ''}`}
              style={!isCurrent && !isPassed ? { color: 'var(--ink-muted)' } : undefined}
            >
              <span>
                0{tier.tier} {tier.name}
              </span>
              <span style={{ fontSize: 12 }}>
                {isCurrent ? (
                  <span style={{ color: 'var(--accent)' }}>Current</span>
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

      <div className="section-label">
        <span>XP Rules & Season 0</span>
        <span>Counted once</span>
      </div>
      <div>
        <div className="spec-row">
          <span>Match played</span>
          <span>+{XP_REWARDS.matchPlayed} XP</span>
        </div>
        <div className="spec-row">
          <span>Ping sent</span>
          <span>+{XP_REWARDS.pingSent} XP</span>
        </div>
        <div className="spec-row">
          <span>Clutch round</span>
          <span>+{XP_REWARDS.clutchRound} XP</span>
        </div>
        <div className="spec-row">
          <span>Round lost</span>
          <span>+{XP_REWARDS.roundLost} XP + 1 shard</span>
        </div>
        <div className="spec-row">
          <span>Season 0 import ({progress.seasonZero.recordsImported} records)</span>
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
            +{progress.seasonZero.xpAwarded} XP
          </span>
        </div>
      </div>

      <div className="section-label">
        <span>Badges</span>
        <span>
          {badges.filter((b) => b.earned).length}/{badges.length}
        </span>
      </div>
      <div>
        {badges.map((badge) => (
          <div key={badge.id} className="spec-row">
            <span style={{ color: badge.earned ? 'var(--ink)' : 'var(--ink-muted)' }}>
              {badge.name}
            </span>
            <span
              style={{
                fontSize: 12,
                color: badge.earned ? 'var(--accent)' : 'var(--ink-muted)',
                fontWeight: badge.earned ? 600 : 400,
              }}
            >
              {badge.progressText}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
