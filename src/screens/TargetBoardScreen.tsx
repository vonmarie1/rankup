import { useState } from 'react';
import {
  IconCheck,
  IconClose,
  IconHalt,
  IconPing,
  IconShield,
  IconTarget,
} from '../components/Icons';
import type { RarityTier, TargetItem } from '../types/rankup';
import { getRarity, getStatusLabel } from '../utils/gameLogic';

type BoardTab = 'spotted' | 'active' | 'closed';
type RarityFilter = 'All' | RarityTier;

interface TargetBoardScreenProps {
  targets: TargetItem[];
  canRunMockScout: boolean;
  onRunMockScout: () => void;
  onLockIn: (id: string) => void;
  onDodge: (id: string) => void;
  onClearAnchorHalt: (id: string) => void;
  onLogMatchPlayed: (id: string) => void;
  onLogPingSent: (id: string) => void;
  onMarkGoneDark: (id: string) => void;
  onLogClutchRound: (id: string) => void;
  onLogRoundLost: (id: string) => void;
  onLogMatchWon: (id: string) => void;
}

const RARITY_FILTERS: Array<{ value: RarityFilter; label: string }> = [
  { value: 'All', label: 'All rarities' },
  { value: 'Legendary', label: 'Legendary 90+' },
  { value: 'Epic', label: 'Epic 80-89' },
  { value: 'Rare', label: 'Rare 70-79' },
  { value: 'Common', label: 'Common <70' },
];

export function TargetBoardScreen({
  targets,
  canRunMockScout,
  onRunMockScout,
  onLockIn,
  onDodge,
  onClearAnchorHalt,
  onLogMatchPlayed,
  onLogPingSent,
  onMarkGoneDark,
  onLogClutchRound,
  onLogRoundLost,
  onLogMatchWon,
}: TargetBoardScreenProps) {
  const [tab, setTab] = useState<BoardTab>('spotted');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('All');

  const spottedTargets = targets.filter((t) => t.status === 'target_spotted');
  const activeTargets = targets.filter((t) =>
    ['locked_in', 'match_played', 'ping_sent', 'gone_dark', 'clutch_round'].includes(t.status),
  );
  const closedTargets = targets.filter((t) =>
    ['dodged', 'round_lost', 'match_won'].includes(t.status),
  );

  const clutchCount = targets.filter((t) => t.status === 'clutch_round').length;
  const avgRating =
    targets.length > 0
      ? Math.round(targets.reduce((sum, t) => sum + t.matchRating, 0) / targets.length)
      : 0;

  const listByTab =
    tab === 'spotted' ? spottedTargets : tab === 'active' ? activeTargets : closedTargets;

  const visibleTargets = listByTab.filter((t) =>
    rarityFilter === 'All' ? true : getRarity(t.matchRating) === rarityFilter,
  );

  return (
    <section>
      <header className="screen-header">
        <div>
          <div className="screen-kicker">PIPELINE // TARGET BOARD</div>
          <h1 className="screen-title">Target Board</h1>
          <p className="screen-subtitle">
            Review Target spotted entries, choose Lock in or Dodge, and log manual match results.
          </p>
        </div>
        <div className="screen-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={onRunMockScout}
            disabled={!canRunMockScout}
          >
            <IconTarget size={15} />
            {canRunMockScout ? 'Mock Scout Run' : 'Mock Queue Empty'}
          </button>
        </div>
      </header>

      <div className="kpi-strip tabular">
        <div className="kpi-box">
          <div className="kpi-label">Target spotted</div>
          <div className="kpi-number kpi-number--accent">{spottedTargets.length}</div>
          <div className="kpi-meta">Awaiting Lock in / Dodge</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Active matches</div>
          <div className="kpi-number">{activeTargets.length}</div>
          <div className="kpi-meta">Locked in, played, or quiet</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Clutch round</div>
          <div className="kpi-number">{clutchCount}</div>
          <div className="kpi-meta">Active interviews (+50 XP)</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Avg match rating</div>
          <div className="kpi-number">{avgRating}</div>
          <div className="kpi-meta">Across {targets.length} board entries</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="tab-group" role="tablist" aria-label="Target board views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'spotted'}
            className={`tab-btn ${tab === 'spotted' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('spotted')}
          >
            Target spotted ({spottedTargets.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            className={`tab-btn ${tab === 'active' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('active')}
          >
            Active matches ({activeTargets.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'closed'}
            className={`tab-btn ${tab === 'closed' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('closed')}
          >
            Closed ({closedTargets.length})
          </button>
        </div>

        <div className="filter-group" aria-label="Rarity filter">
          {RARITY_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`filter-btn ${rarityFilter === f.value ? 'filter-btn--active' : ''}`}
              onClick={() => setRarityFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visibleTargets.length === 0 ? (
        <div className="empty-box">
          No entries match this tab and rarity filter. Switch tabs or clear the rarity filter.
        </div>
      ) : (
        <div className="target-grid">
          {visibleTargets.map((target) => {
            const rarity = getRarity(target.matchRating);
            const rarityKey = rarity.toLowerCase();
            const isLegendary = rarity === 'Legendary';
            const isEpic = rarity === 'Epic';

            return (
              <article
                key={target.id}
                className={`target-card ${
                  isLegendary ? 'target-card--legendary' : isEpic ? 'target-card--epic' : ''
                }`}
              >
                <div className="target-card-top">
                  <div>
                    <div className="target-company">
                      {target.code} // {target.company}
                    </div>
                    <h2 className="target-role">{target.role}</h2>
                    <div className="target-meta-line">
                      <span>{target.location}</span>
                      <span>Source: {target.source}</span>
                      <span>Updated: {target.updatedAt}</span>
                    </div>
                  </div>
                  <div className={`rating-box tabular ${isLegendary ? 'rating-box--legendary' : ''}`}>
                    <div className={`rating-num ${isLegendary ? 'rating-num--legendary' : ''}`}>
                      {target.matchRating}
                    </div>
                    <div className="rating-caption">Match rating</div>
                  </div>
                </div>

                <div className="target-card-body">
                  <div className="action-row" style={{ marginBottom: 10 }}>
                    <span className={`tag tag--rarity-${rarityKey}`}>{rarity}</span>
                    <span className="tag">{getStatusLabel(target.status)}</span>
                    {target.anchorHold && (
                      <span className="tag tag--live">
                        <IconHalt size={12} />
                        Anchor halt
                      </span>
                    )}
                    {target.pingsSent > 0 && (
                      <span className="tag">Pings: {target.pingsSent}</span>
                    )}
                  </div>
                  <p className="target-note">{target.sentinelSummary}</p>
                  <div className="signal-list">
                    {target.signals.map((sig) => (
                      <span key={sig} className="signal-chip">
                        {sig}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="target-card-footer">
                  <span className="mono muted">Spotted {target.spottedAt}</span>

                  <div className="action-row">
                    {target.status === 'target_spotted' && (
                      <>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onDodge(target.id)}
                        >
                          <IconClose size={13} />
                          Dodge
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => onLockIn(target.id)}
                        >
                          <IconCheck size={13} />
                          Lock in
                        </button>
                      </>
                    )}

                    {target.status === 'locked_in' && target.anchorHold && (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => onClearAnchorHalt(target.id)}
                      >
                        <IconHalt size={13} />
                        Release Anchor halt
                      </button>
                    )}

                    {target.status === 'locked_in' && !target.anchorHold && (
                      <>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onDodge(target.id)}
                        >
                          Dodge
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => onLogMatchPlayed(target.id)}
                        >
                          <IconCheck size={13} />
                          Match played (+10 XP)
                        </button>
                      </>
                    )}

                    {(target.status === 'match_played' ||
                      target.status === 'ping_sent' ||
                      target.status === 'gone_dark') && (
                      <>
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => onLogPingSent(target.id)}
                        >
                          <IconPing size={13} />
                          Ping sent (+5 XP)
                        </button>
                        {target.status !== 'gone_dark' && (
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => onMarkGoneDark(target.id)}
                          >
                            Gone dark
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => onLogClutchRound(target.id)}
                        >
                          Clutch round (+50 XP)
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onLogRoundLost(target.id)}
                        >
                          <IconShield size={13} />
                          Round lost (+5 XP)
                        </button>
                      </>
                    )}

                    {target.status === 'clutch_round' && (
                      <>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onLogRoundLost(target.id)}
                        >
                          <IconShield size={13} />
                          Round lost (+5 XP)
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => onLogMatchWon(target.id)}
                        >
                          <IconCheck size={13} />
                          Match won, season complete
                        </button>
                      </>
                    )}

                    {(target.status === 'dodged' ||
                      target.status === 'round_lost' ||
                      target.status === 'match_won') && (
                      <span className="mono muted">Outcome recorded</span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
