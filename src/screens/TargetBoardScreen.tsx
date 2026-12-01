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
import { MAX_SPOTTED_SLOTS, getRarity, getStatusLabel } from '../utils/gameLogic';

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

const RARITIES: Array<{ value: RarityFilter; label: string }> = [
  { value: 'All', label: 'All' },
  { value: 'Legendary', label: '90+ Legendary' },
  { value: 'Epic', label: '80-89 Epic' },
  { value: 'Rare', label: '70-79 Rare' },
  { value: 'Common', label: '<70 Common' },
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
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
    <section>
      <div className="view-bar">
        <div className="view-tabs" role="tablist" aria-label="Target board tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'spotted'}
            className={`view-tab ${tab === 'spotted' ? 'view-tab--active' : ''}`}
            onClick={() => setTab('spotted')}
          >
            Target spotted ({spotted.length}/{MAX_SPOTTED_SLOTS})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            className={`view-tab ${tab === 'active' ? 'view-tab--active' : ''}`}
            onClick={() => setTab('active')}
          >
            Active ({active.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'closed'}
            className={`view-tab ${tab === 'closed' ? 'view-tab--active' : ''}`}
            onClick={() => setTab('closed')}
          >
            Closed ({closed.length})
          </button>
        </div>

        <div className="view-controls">
          <div className="slot-meter" title="Max 10 Target spotted slots at once">
            <div className="slot-pips" aria-hidden="true">
              {Array.from({ length: MAX_SPOTTED_SLOTS }).map((_, idx) => (
                <span
                  key={idx}
                  className={`slot-pip ${
                    idx < spotted.length
                      ? slotsFull
                        ? 'slot-pip--full'
                        : 'slot-pip--used'
                      : ''
                  }`}
                />
              ))}
            </div>
            <span className="mono muted tabular">
              {spotted.length}/{MAX_SPOTTED_SLOTS}
            </span>
          </div>

          <button
            type="button"
            className="btn btn--accent btn--sm"
            onClick={onRunMockScout}
            disabled={!canRunMockScout || slotsFull}
          >
            <IconTarget size={14} />
            {slotsFull ? 'Board Full (10/10)' : canRunMockScout ? 'Scout Run' : 'No New Jobs'}
          </button>
        </div>
      </div>

      <div className="filter-bar" aria-label="Filter by rarity">
        {RARITIES.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`filter-chip ${rarityFilter === item.value ? 'filter-chip--active' : ''}`}
            onClick={() => setRarityFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">No targets in this view.</div>
      ) : (
        <div className="row-list">
          {visible.map((target) => {
            const rarity = getRarity(target.matchRating);
            const isLegendary = rarity === 'Legendary';
            const isEpic = rarity === 'Epic';
            const isExpanded = expandedId === target.id;

            return (
              <article
                key={target.id}
                className={`target-row ${
                  isLegendary ? 'target-row--legendary' : isEpic ? 'target-row--epic' : ''
                }`}
              >
                <div className="target-row-main">
                  <div className="rating-col tabular" title="Match rating">
                    <div className={`rating-big ${isLegendary ? 'rating-big--legendary' : ''}`}>
                      {target.matchRating}
                    </div>
                    <div
                      className={`rating-rarity ${
                        isLegendary
                          ? 'rating-rarity--legendary'
                          : isEpic
                            ? 'rating-rarity--epic'
                            : ''
                      }`}
                    >
                      {rarity}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="target-info-btn"
                    onClick={() => setExpandedId(isExpanded ? null : target.id)}
                    aria-expanded={isExpanded}
                  >
                    <div className="target-headline">
                      <span className="target-company-name">{target.company}</span>
                      <span className="target-role-name">{target.role}</span>
                    </div>
                    <div className="target-sub">
                      <span>{target.code}</span>
                      <span>{target.location}</span>
                      <span
                        className={`status-word ${
                          target.anchorHold || target.status === 'clutch_round'
                            ? 'status-word--accent'
                            : ''
                        }`}
                      >
                        {target.anchorHold ? 'Anchor halt' : getStatusLabel(target.status)}
                      </span>
                    </div>
                  </button>

                  <div className="row-actions">
                    {target.status === 'target_spotted' && (
                      <>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => onDodge(target.id)}
                        >
                          <IconClose size={12} />
                          Dodge
                        </button>
                        <button
                          type="button"
                          className="btn btn--accent btn--sm"
                          onClick={() => onLockIn(target.id)}
                        >
                          <IconCheck size={12} />
                          Lock in
                        </button>
                      </>
                    )}

                    {target.status === 'locked_in' && target.anchorHold && (
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onClearAnchorHalt(target.id)}
                      >
                        <IconHalt size={12} />
                        Release halt
                      </button>
                    )}

                    {target.status === 'locked_in' && !target.anchorHold && (
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLogMatchPlayed(target.id)}
                      >
                        <IconCheck size={12} />
                        Match played +10
                      </button>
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
                          <IconPing size={12} />
                          Ping +5
                        </button>
                        {target.status !== 'gone_dark' && (
                          <button
                            type="button"
                            className="btn btn--quiet btn--sm"
                            onClick={() => onMarkGoneDark(target.id)}
                          >
                            Gone dark
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--accent btn--sm"
                          onClick={() => onLogClutchRound(target.id)}
                        >
                          Clutch +50
                        </button>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => onLogRoundLost(target.id)}
                        >
                          <IconShield size={12} />
                          Lost +5
                        </button>
                      </>
                    )}

                    {target.status === 'clutch_round' && (
                      <>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => onLogRoundLost(target.id)}
                        >
                          Round lost
                        </button>
                        <button
                          type="button"
                          className="btn btn--accent btn--sm"
                          onClick={() => onLogMatchWon(target.id)}
                        >
                          Match won
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="target-drawer">
                    <span className="mono muted">SENTINEL // </span>
                    {target.sentinelSummary}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
