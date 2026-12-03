import { useState } from 'react';
import type { AgentId, MatchLogEntry } from '../types/rankup';
import { formatActivityResult, formatCostUsd } from '../utils/gameLogic';

interface MatchLogScreenProps {
  logs: MatchLogEntry[];
}

type AgentFilter = 'all' | AgentId;

export function MatchLogScreen({ logs }: MatchLogScreenProps) {
  const [agentFilter, setAgentFilter] = useState<AgentFilter>('all');

  // Show the latest 30 match_log rows, newest first
  const latestThirty = logs.slice(0, 30);
  const filtered =
    agentFilter === 'all'
      ? latestThirty
      : latestThirty.filter((entry) => entry.agentId === agentFilter);

  const totalCost = filtered.reduce((sum, entry) => sum + entry.costUsd, 0);

  return (
    <div className="tabular">
      <div className="chip-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {(
            [
              { id: 'all', label: `Latest (${latestThirty.length})` },
              { id: 'scout', label: 'Scout (Finder)' },
              { id: 'sentinel', label: 'Sentinel (Scorer)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`soft-chip ${agentFilter === item.id ? 'soft-chip--active' : ''}`}
              onClick={() => setAgentFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
          Cost {formatCostUsd(totalCost)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-note">
          No activity logged yet. Once Scout or Sentinel finishes a run, every timestamp, result, reason, and model appears here.
        </div>
      ) : (
        <div>
          {filtered.map((entry) => {
            const readableResult = formatActivityResult(entry.agentId, entry.result);
            const roleWord = entry.agentId === 'scout' ? 'Finder' : 'Scorer';
            return (
              <div key={entry.id} className="log-item">
                <div className="log-top">
                  <span style={{ fontWeight: 600 }}>
                    {entry.agentName} ({roleWord})
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {entry.manilaTime} (Manila)
                  </span>
                </div>
                <div className="log-result">{readableResult}</div>
                {entry.reason && <div className="log-reason">{entry.reason}</div>}
                <div className="item-meta" style={{ marginTop: 4 }}>
                  <span>Model: {entry.model}</span>
                  <span>Cost: {formatCostUsd(entry.costUsd)}</span>
                  {entry.targetCode && <span>{entry.targetCode}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
