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
    <section>
      <div className="view-bar">
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          {(
            [
              { id: 'all', label: `All (${logs.length})` },
              { id: 'scout', label: 'Scout' },
              { id: 'sentinel', label: 'Sentinel' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-chip ${agentFilter === item.id ? 'filter-chip--active' : ''}`}
              onClick={() => setAgentFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="mono muted tabular">COST {formatCostUsd(totalCost)}</span>
      </div>

      <div className="log-wrap">
        <table className="log-table tabular">
          <thead>
            <tr>
              <th>Time</th>
              <th>Agent</th>
              <th>Model</th>
              <th>Cost</th>
              <th>Result</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => (
              <tr key={entry.id}>
                <td className="mono muted" style={{ whiteSpace: 'nowrap' }}>
                  {entry.time}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{entry.agentName}</td>
                <td className="mono muted" style={{ whiteSpace: 'nowrap' }}>
                  {entry.model}
                </td>
                <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                  {formatCostUsd(entry.costUsd)}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {entry.targetCode ? `${entry.targetCode} · ` : ''}
                  {entry.result}
                </td>
                <td style={{ color: 'var(--text-dim)' }}>{entry.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
