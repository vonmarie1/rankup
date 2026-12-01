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
  const haltCount = items.filter((i) => i.kind === 'anchor_halt').length;
  const darkCount = items.filter((i) => i.kind === 'gone_dark').length;
  const decisionCount = items.filter((i) => i.kind === 'decision').length;

  return (
    <section>
      <header className="screen-header">
        <div>
          <div className="screen-kicker">NEEDS-YOU TRAY // COMMS</div>
          <h1 className="screen-title">Comms</h1>
          <p className="screen-subtitle">
            Items waiting on your call: Anchor halt holds, Gone dark follow-ups, and high-rating Target spotted roles.
          </p>
        </div>
      </header>

      <div className="kpi-strip tabular">
        <div className="kpi-box">
          <div className="kpi-label">Open comms</div>
          <div className="kpi-number kpi-number--accent">{items.length}</div>
          <div className="kpi-meta">Total items waiting on you</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Anchor halt</div>
          <div className="kpi-number">{haltCount}</div>
          <div className="kpi-meta">Final check holds</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Gone dark</div>
          <div className="kpi-number">{darkCount}</div>
          <div className="kpi-meta">No reply in 14+ days</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Lock in / Dodge</div>
          <div className="kpi-number">{decisionCount}</div>
          <div className="kpi-meta">Spotted targets rated 70+</div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-box">
          Comms clear. No Anchor halt, Gone dark thread, or pending Lock in decision right now.
        </div>
      ) : (
        <div className="comms-list">
          {items.map((item) => (
            <article
              key={item.id}
              className={`comms-item ${item.urgent ? 'comms-item--urgent' : ''}`}
            >
              <div>
                <div className="action-row">
                  <span className={`tag ${item.urgent ? 'tag--live' : ''}`}>
                    {item.kind === 'anchor_halt' && <IconHalt size={11} />}
                    {item.label}
                  </span>
                  <span className="mono muted">{item.targetCode}</span>
                </div>
                <h2 className="comms-title">{item.title}</h2>
                <p className="comms-detail">{item.detail}</p>
              </div>

              <div className="action-row">
                {item.kind === 'anchor_halt' && (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onClearAnchorHalt(item.targetId)}
                  >
                    <IconCheck size={13} />
                    Release Anchor halt
                  </button>
                )}

                {item.kind === 'gone_dark' && (
                  <>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onLogRoundLost(item.targetId)}
                    >
                      <IconShield size={13} />
                      Round lost (+5 XP)
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onLogPingSent(item.targetId)}
                    >
                      <IconPing size={13} />
                      Ping sent (+5 XP)
                    </button>
                  </>
                )}

                {item.kind === 'decision' && (
                  <>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onDodge(item.targetId)}
                    >
                      <IconClose size={13} />
                      Dodge
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onLockIn(item.targetId)}
                    >
                      <IconCheck size={13} />
                      Lock in
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
