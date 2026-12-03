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
            Board slots ({spotted.length}/{MAX_SPOTTED_SLOTS})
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
          {slotsFull ? 'Full 10/10' : canRunMockScout ? 'Scout Run' : 'Queue Empty'}
        </button>
      </div>

      <div className="pill-tabs" role="tablist" aria-label="Target board views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'spotted'}
          className={`pill-tab ${tab === 'spotted' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('spotted')}
        >
          Target spotted ({spotted.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          className={`pill-tab ${tab === 'active' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('active')}
        >
          Active ({active.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'closed'}
          className={`pill-tab ${tab === 'closed' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('closed')}
        >
          Closed ({closed.length})
        </button>
      </div>

      <div className="chip-row" aria-label="Filter by rarity">
        {RARITIES.map((item) => (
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
        <div className="empty-note">No targets in this view.</div>
      ) : (
        <div className="card-stack">
          {visible.map((target) => {
            const rarity = getRarity(target.matchRating);
            const isLegendary = rarity === 'Legendary';
            const isEpic = rarity === 'Epic';

            return (
              <article
                key={target.id}
                className={`item-card ${isLegendary ? 'item-card--legendary' : ''}`}
              >
                <div className="item-top">
                  <div>
                    <div className="item-company">{target.company}</div>
                    <div className="item-role">{target.role}</div>
                    <div className="item-meta">
                      <span>{target.code}</span>
                      <span>{target.location}</span>
                      <span
                        className={`status-tag ${
                          target.anchorHold
                            ? 'status-tag--warn'
                            : target.status === 'clutch_round'
                              ? 'status-tag--accent'
                              : ''
                        }`}
                      >
                        {target.anchorHold ? 'Anchor halt' : getStatusLabel(target.status)}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`rating-badge tabular ${
                      isLegendary
                        ? 'rating-badge--legendary'
                        : isEpic
                          ? 'rating-badge--epic'
                          : ''
                    }`}
                    title="Match rating"
                  >
                    <div className="rating-val">{target.matchRating}</div>
                    <div className="rating-tier">{rarity}</div>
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
                        Lock in
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onDodge(target.id)}
                      >
                        <IconClose size={12} />
                        Dodge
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
                      Release Anchor halt
                    </button>
                  )}

                  {target.status === 'locked_in' && !target.anchorHold && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onLogMatchPlayed(target.id)}
                    >
                      <IconCheck size={12} />
                      Match played (+10 XP)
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
                        Clutch round (+50)
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => onLogPingSent(target.id)}
                      >
                        <IconPing size={12} />
                        Ping sent (+5)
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
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLogRoundLost(target.id)}
                      >
                        <IconShield size={12} />
                        Round lost (+5)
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
                        Match won, season complete
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLogRoundLost(target.id)}
                      >
                        Round lost (+5)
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
