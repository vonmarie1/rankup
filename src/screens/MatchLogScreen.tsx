import { useState } from 'react';
import type { AgentId, MatchLogEntry } from '../types/rankup';
import { formatCostUsd } from '../utils/gameLogic';

interface MatchLogScreenProps {
  logs: MatchLogEntry[];
}

type AgentFilter = 'all' | AgentId;

export function MatchLogScreen({ logs }: MatchLogScreenProps) {
  const [agentFilter, setAgentFilter] = useState<AgentFilter>('all');
  const filtered =
    agentFilter === 'all' ? logs : logs.filter((entry) => entry.agentId === agentFilter);
  const totalCost = filtered.reduce((sum, entry) => sum + entry.costUsd, 0);

  return (
    <div className="tabular">
      <div className="chip-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {(
            [
              { id: 'all', label: `All (${logs.length})` },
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
          Total {formatCostUsd(totalCost)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-note">
          No activity logged yet. Once Scout or Sentinel finishes a run, every timestamp, model, cost, and reason appears here.
        </div>
      ) : (
        <div>
          {filtered.map((entry) => (
            <div key={entry.id} className="log-item">
              <div className="log-top">
                <span style={{ fontWeight: 600 }}>
                  {entry.agentName} ({entry.agentId === 'scout' ? 'Finder' : 'Scorer'}) · {entry.model}
                </span>
                <span style={{ color: 'var(--ink-muted)' }}>
                  {entry.time} · {formatCostUsd(entry.costUsd)}
                </span>
              </div>
              <div className="log-result">
                {entry.targetCode ? `${entry.targetCode} — ` : ''}
                {entry.result}
              </div>
              <div className="log-reason">{entry.reason}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
