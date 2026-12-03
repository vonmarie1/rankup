import { useRef, useState, type ChangeEvent } from 'react';
import { IconCheck, IconShield, IconUpload } from '../components/Icons';
import type { PlayerProgress, SeasonZeroPreview } from '../types/rankup';
import {
  RANK_LADDER,
  SHARDS_PER_ARMOR_BADGE,
  XP_REWARDS,
  getBadges,
  getRankInfo,
} from '../utils/gameLogic';
import { parseSeasonZeroCsv } from '../utils/seasonZeroCsv';

interface RankScreenProps {
  progress: PlayerProgress;
  busy: boolean;
  onUpdateWeeklyQuestTarget: (target: number) => void;
  onImportSeasonZero: (preview: SeasonZeroPreview) => Promise<boolean>;
}

export function RankScreen({
  progress,
  busy,
  onUpdateWeeklyQuestTarget,
  onImportSeasonZero,
}: RankScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<SeasonZeroPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const rankInfo = getRankInfo(progress.xp);
  const badges = getBadges(progress);
  const shardsInSet = progress.armorShards % SHARDS_PER_ARMOR_BADGE;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParseError(null);
    setPreview(null);

    try {
      const text = await file.text();
      const parsed = parseSeasonZeroCsv(file.name, text);
      setPreview(parsed);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Could not read CSV file.');
    }
  }

  async function handleConfirmImport() {
    if (!preview) return;
    setImporting(true);
    setParseError(null);
    const ok = await onImportSeasonZero(preview);
    setImporting(false);
    if (ok) {
      setPreview(null);
    }
  }

  return (
    <div className="tabular">
      {!progress.seasonZero.imported && (
        <div className="import-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>Old Job Tracker (Season 0)</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Import your CSV once for starting XP and armor pieces.
              </div>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing || busy}
            >
              <IconUpload size={13} />
              Import Season 0
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => void handleFileChange(e)}
            />
          </div>

          {parseError && (
            <div className="inline-error" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>
              <span>{parseError}</span>
            </div>
          )}

          {preview && (
            <div className="import-preview">
              <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 6 }}>
                Preview: {preview.fileName}
              </div>
              <div className="spec-row">
                <span>Jobs in file</span>
                <span>{preview.rowCount}</span>
              </div>
              <div className="spec-row">
                <span>Applied (+10 XP each)</span>
                <span>{preview.applied}</span>
              </div>
              <div className="spec-row">
                <span>Follow-ups (+5 XP each)</span>
                <span>{preview.pings}</span>
              </div>
              <div className="spec-row">
                <span>Interviews (+50 XP each)</span>
                <span>{preview.interviews}</span>
              </div>
              <div className="spec-row">
                <span>Rejections (+5 XP, +1 armor piece)</span>
                <span>{preview.rejections}</span>
              </div>
              <div className="spec-row">
                <span style={{ fontWeight: 600 }}>Total Season 0 XP</span>
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                  +{preview.seasonZeroXp} XP
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 8 }}>
                Does not count toward your weekly goal, streak, or 10-job inbox limit. Runs once.
              </div>
              <div className="item-actions" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn--accent btn--sm"
                  onClick={() => void handleConfirmImport()}
                  disabled={importing || busy}
                >
                  {importing ? 'Importing...' : 'Import'}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setPreview(null)}
                  disabled={importing}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="section-label">
        <span>Rejection Armor</span>
        <span>
          <IconShield size={12} /> {shardsInSet}/{SHARDS_PER_ARMOR_BADGE} pieces
        </span>
      </div>

      <div className="shard-grid" aria-label="Rejection armor progress">
        {Array.from({ length: SHARDS_PER_ARMOR_BADGE }).map((_, idx) => (
          <div
            key={idx}
            className={`shard-pip ${idx < shardsInSet ? 'shard-pip--on' : ''}`}
          />
        ))}
      </div>
      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 14 }}>
        Each rejection gives +{XP_REWARDS.roundLost} XP and 1 armor piece. 10 pieces earn a badge (Earned: {progress.rejectionArmorBadges}).
      </div>

      <div className="section-label">
        <span>Weekly Goal (resets Mondays)</span>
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
            {num}/week
          </button>
        ))}
      </div>

      <div className="section-label">
        <span>Personal Rank Ladder</span>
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
        <span>How XP Works & Old Tracker</span>
        <span>Counted once</span>
      </div>
      <div>
        <div className="spec-row">
          <span>Application sent</span>
          <span>+{XP_REWARDS.matchPlayed} XP</span>
        </div>
        <div className="spec-row">
          <span>Follow-up sent</span>
          <span>+{XP_REWARDS.pingSent} XP</span>
        </div>
        <div className="spec-row">
          <span>Got interview</span>
          <span>+{XP_REWARDS.clutchRound} XP</span>
        </div>
        <div className="spec-row">
          <span>Rejected</span>
          <span>+{XP_REWARDS.roundLost} XP + 1 armor piece</span>
        </div>
        <div className="spec-row">
          <span>
            Season 0 old tracker{' '}
            {progress.seasonZero.imported
              ? `(${progress.seasonZero.recordsImported} jobs)`
              : '(not imported yet)'}
          </span>
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
            {progress.seasonZero.imported ? `+${progress.seasonZero.xpAwarded} XP` : 'Ready above'}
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
