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
import {
  MAX_SPOTTED_SLOTS,
  getRarity,
  getRarityLabel,
  getStatusLabel,
} from '../utils/gameLogic';

type BoardTab = 'spotted' | 'active' | 'closed';
type RarityFilter = 'All' | RarityTier;

interface TargetBoardScreenProps {
  targets: TargetItem[];
  canRunMockScout: boolean;
  slotsFull: boolean;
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

const SCORE_FILTERS: Array<{ value: RarityFilter; label: string }> = [
  { value: 'All', label: 'All scores' },
  { value: 'Legendary', label: '90+ Top Match' },
  { value: 'Epic', label: '80-89 Strong' },
  { value: 'Rare', label: '70-79 Good' },
  { value: 'Common', label: 'Under 70 Low' },
];

export function TargetBoardScreen({
  targets,
  canRunMockScout,
  slotsFull,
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

  const spotted = targets.filter((t) => t.status === 'target_spotted');
  const active = targets.filter((t) =>
    ['locked_in', 'match_played', 'ping_sent', 'gone_dark', 'clutch_round'].includes(t.status),
  );
  const closed = targets.filter((t) =>
    ['dodged', 'round_lost', 'match_won'].includes(t.status),
  );

  const sourceList = tab === 'spotted' ? spotted : tab === 'active' ? active : closed;
  const visible = sourceList.filter((t) =>
    rarityFilter === 'All' ? true : getRarity(t.matchRating) === rarityFilter,
  );

  return (
    <div>
      <div className="slot-strip tabular">
        <div>
          <div style={{ fontSize: 12, fontWeight: 600 }}>
            Job inbox ({spotted.length}/{MAX_SPOTTED_SLOTS} max)
          </div>
          <div className="slot-pips" style={{ marginTop: 5 }} aria-hidden="true">
            {Array.from({ length: MAX_SPOTTED_SLOTS }).map((_, idx) => (
              <span
                key={idx}
                className={`slot-pip ${
                  idx < spotted.length ? (slotsFull ? 'slot-pip--full' : 'slot-pip--used') : ''
                }`}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn--accent btn--sm"
          onClick={onRunMockScout}
          disabled={!canRunMockScout || slotsFull}
        >
          <IconTarget size={13} />
          {slotsFull ? 'Full 10/10' : canRunMockScout ? 'Find Jobs' : 'No More Sample Jobs'}
        </button>
      </div>

      <div className="pill-tabs" role="tablist" aria-label="Job list views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'spotted'}
          className={`pill-tab ${tab === 'spotted' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('spotted')}
        >
          New Jobs ({spotted.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          className={`pill-tab ${tab === 'active' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('active')}
        >
          In Progress ({active.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'closed'}
          className={`pill-tab ${tab === 'closed' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('closed')}
        >
          Finished ({closed.length})
        </button>
      </div>

      <div className="chip-row" aria-label="Filter by fit score">
        {SCORE_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`soft-chip ${rarityFilter === item.value ? 'soft-chip--active' : ''}`}
            onClick={() => setRarityFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty-note">No jobs in this view.</div>
      ) : (
        <div className="card-stack">
          {visible.map((target) => {
            const rarity = getRarity(target.matchRating);
            const scoreLabel = getRarityLabel(target.matchRating);
            const isTop = rarity === 'Legendary';
            const isStrong = rarity === 'Epic';

            return (
              <article
                key={target.id}
                className={`item-card ${isTop ? 'item-card--legendary' : ''}`}
              >
                <div className="item-top">
                  <div>
                    <div className="item-company">{target.company}</div>
                    <div className="item-role">{target.role}</div>
                    <div className="item-meta">
                      <span>{target.location}</span>
                      <span>{target.source}</span>
                      <span
                        className={`status-tag ${
                          target.anchorHold
                            ? 'status-tag--warn'
                            : target.status === 'clutch_round'
                              ? 'status-tag--accent'
                              : ''
                        }`}
                      >
                        {target.anchorHold ? 'Needs Final Check' : getStatusLabel(target.status)}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`rating-badge tabular ${
                      isTop
                        ? 'rating-badge--legendary'
                        : isStrong
                          ? 'rating-badge--epic'
                          : ''
                    }`}
                    title="Fit score out of 100"
                  >
                    <div className="rating-val">{target.matchRating}</div>
                    <div className="rating-tier">{scoreLabel}</div>
                  </div>
                </div>

                <p className="item-note">{target.sentinelSummary}</p>

                <div className="item-actions">
                  {target.status === 'target_spotted' && (
                    <>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => onLockIn(target.id)}
                      >
                        <IconCheck size={12} />
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onDodge(target.id)}
                      >
                        <IconClose size={12} />
                        Skip
                      </button>
                    </>
                  )}

                  {target.status === 'locked_in' && target.anchorHold && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onClearAnchorHalt(target.id)}
                    >
                      <IconHalt size={12} />
                      Clear Hold
                    </button>
                  )}

                  {target.status === 'locked_in' && !target.anchorHold && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onLogMatchPlayed(target.id)}
                    >
                      <IconCheck size={12} />
                      Mark Applied (+10 XP)
                    </button>
                  )}

                  {(target.status === 'match_played' ||
                    target.status === 'ping_sent' ||
                    target.status === 'gone_dark') && (
                    <>
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLogClutchRound(target.id)}
                      >
                        Got Interview (+50 XP)
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => onLogPingSent(target.id)}
                      >
                        <IconPing size={12} />
                        Sent Follow-Up (+5 XP)
                      </button>
                      {target.status !== 'gone_dark' && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onMarkGoneDark(target.id)}
                        >
                          No Reply (14d)
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLogRoundLost(target.id)}
                      >
                        <IconShield size={12} />
                        Rejected (+5 XP)
                      </button>
                    </>
                  )}

                  {target.status === 'clutch_round' && (
                    <>
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLogMatchWon(target.id)}
                      >
                        Got Offer
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLogRoundLost(target.id)}
                      >
                        Rejected (+5 XP)
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
