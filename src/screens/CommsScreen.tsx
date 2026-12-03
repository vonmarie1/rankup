import { IconCheck, IconClose, IconHalt, IconPing, IconShield } from '../components/Icons';
import type { CommsItem } from '../types/rankup';

interface CommsScreenProps {
  items: CommsItem[];
  onLockIn: (targetId: string) => void;
  onDodge: (targetId: string) => void;
  onClearAnchorHalt: (targetId: string) => void;
  onLogPingSent: (targetId: string) => void;
  onLogRoundLost: (targetId: string) => void;
}

export function CommsScreen({
  items,
  onLockIn,
  onDodge,
  onClearAnchorHalt,
  onLogPingSent,
  onLogRoundLost,
}: CommsScreenProps) {
  if (items.length === 0) {
    return <div className="empty-note">All clear. Nothing waiting on you right now.</div>;
  }

  return (
    <div className="card-stack">
      {items.map((item) => (
        <article
          key={item.id}
          className={`item-card ${item.urgent ? 'item-card--legendary' : ''}`}
        >
          <div className="item-meta" style={{ marginTop: 0, marginBottom: 6 }}>
            <span className={`status-tag ${item.urgent ? 'status-tag--warn' : ''}`}>
              {item.label}
            </span>
          </div>

          <div className="item-company">{item.title}</div>
          <p className="item-note">{item.detail}</p>

          <div className="item-actions">
            {item.kind === 'anchor_halt' && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onClearAnchorHalt(item.targetId)}
              >
                <IconHalt size={12} />
                Clear Hold
              </button>
            )}

            {item.kind === 'gone_dark' && (
              <>
                <button
                  type="button"
                  className="btn btn--accent btn--sm"
                  onClick={() => onLogPingSent(item.targetId)}
                >
                  <IconPing size={12} />
                  Sent Follow-Up (+5 XP)
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onLogRoundLost(item.targetId)}
                >
                  <IconShield size={12} />
                  Rejected
                </button>
              </>
            )}

            {item.kind === 'decision' && (
              <>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => onLockIn(item.targetId)}
                >
                  <IconCheck size={12} />
                  Approve
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onDodge(item.targetId)}
                >
                  <IconClose size={12} />
                  Skip
                </button>
              </>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
