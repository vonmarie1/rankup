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
  return (
    <section>
      <div className="view-bar">
        <span className="mono muted">COMMS // {items.length} ITEMS WAITING ON YOU</span>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">Comms clear.</div>
      ) : (
        <div className="row-list">
          {items.map((item) => (
            <article
              key={item.id}
              className={`target-row ${item.urgent ? 'target-row--legendary' : ''}`}
            >
              <div className="target-row-main" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
                <div>
                  <div className="target-sub" style={{ marginTop: 0, marginBottom: 4 }}>
                    <span className={item.urgent ? 'status-word--accent' : 'status-word'}>
                      {item.label}
                    </span>
                    <span>{item.targetCode}</span>
                  </div>
                  <div className="target-company-name">{item.title}</div>
                  <div className="target-role-name" style={{ marginTop: 3 }}>
                    {item.detail}
                  </div>
                </div>

                <div className="row-actions">
                  {item.kind === 'anchor_halt' && (
                    <button
                      type="button"
                      className="btn btn--accent btn--sm"
                      onClick={() => onClearAnchorHalt(item.targetId)}
                    >
                      <IconHalt size={12} />
                      Release Anchor halt
                    </button>
                  )}

                  {item.kind === 'gone_dark' && (
                    <>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() => onLogRoundLost(item.targetId)}
                      >
                        <IconShield size={12} />
                        Round lost
                      </button>
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLogPingSent(item.targetId)}
                      >
                        <IconPing size={12} />
                        Ping sent +5
                      </button>
                    </>
                  )}

                  {item.kind === 'decision' && (
                    <>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() => onDodge(item.targetId)}
                      >
                        <IconClose size={12} />
                        Dodge
                      </button>
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLockIn(item.targetId)}
                      >
                        <IconCheck size={12} />
                        Lock in
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
