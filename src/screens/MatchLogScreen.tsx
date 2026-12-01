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
  const scoutRuns = logs.filter((entry) => entry.agentId === 'scout').length;
  const sentinelRuns = logs.filter((entry) => entry.agentId === 'sentinel').length;

  return (
    <section>
      <header className="screen-header">
        <div>
          <div className="screen-kicker">TELEMETRY // MATCH LOG</div>
          <h1 className="screen-title">Match Log</h1>
          <p className="screen-subtitle">
            Every agent action with timestamp, agent, model, cost, result, and reason.
          </p>
        </div>
      </header>

      <div className="kpi-strip tabular">
        <div className="kpi-box">
          <div className="kpi-label">Logged events</div>
          <div className="kpi-number kpi-number--accent">{filtered.length}</div>
          <div className="kpi-meta">Showing {agentFilter === 'all' ? 'all agents' : agentFilter}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Scout runs</div>
          <div className="kpi-number">{scoutRuns}</div>
          <div className="kpi-meta">Finder actions</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Sentinel runs</div>
          <div className="kpi-number">{sentinelRuns}</div>
          <div className="kpi-meta">Fit checker actions</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Total cost</div>
          <div className="kpi-number">{formatCostUsd(totalCost)}</div>
          <div className="kpi-meta">Filtered rows sum</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-group" aria-label="Filter Match log by agent">
          {(
            [
              { id: 'all', label: 'All agents' },
              { id: 'scout', label: 'Scout' },
              { id: 'sentinel', label: 'Sentinel' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-btn ${agentFilter === item.id ? 'filter-btn--active' : ''}`}
              onClick={() => setAgentFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table className="hud-table tabular">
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
                <td style={{ whiteSpace: 'nowrap' }}>
                  <span className="tag">{entry.agentName}</span>
                </td>
                <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                  {entry.model}
                </td>
                <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                  {formatCostUsd(entry.costUsd)}
                </td>
                <td style={{ whiteSpace: 'nowrap', fontWeight: 500 }}>
                  {entry.targetCode ? `${entry.targetCode} // ` : ''}
                  {entry.result}
                </td>
                <td style={{ color: 'var(--text-secondary)' }}>{entry.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
