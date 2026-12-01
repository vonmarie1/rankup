import { AgentGlyph, IconLock, IconTarget } from '../components/Icons';
import { SQUAD_AGENTS } from '../data/mockData';
import type { MatchLogEntry } from '../types/rankup';
import { formatCostUsd, getAgentStatsFromLog } from '../utils/gameLogic';

interface SquadScreenProps {
  logs: MatchLogEntry[];
  canRunMockScout: boolean;
  onRunMockScout: () => void;
}

export function SquadScreen({
  logs,
  canRunMockScout,
  onRunMockScout,
}: SquadScreenProps) {
  const liveCount = SQUAD_AGENTS.filter((a) => a.liveInV1).length;
  const lockedCount = SQUAD_AGENTS.length - liveCount;
  const totalCost = logs.reduce((sum, entry) => sum + entry.costUsd, 0);

  return (
    <section>
      <header className="screen-header">
        <div>
          <div className="screen-kicker">ROSTER // V1 SQUAD</div>
          <h1 className="screen-title">Squad</h1>
          <p className="screen-subtitle">
            Only Scout and Sentinel are live in v1. Remaining agents unlock in v2.
          </p>
        </div>
        <div className="screen-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={onRunMockScout}
            disabled={!canRunMockScout}
          >
            <IconTarget size={15} />
            {canRunMockScout ? 'Queue Scout Run (Mock)' : 'Mock Queue Empty'}
          </button>
        </div>
      </header>

      <div className="kpi-strip tabular">
        <div className="kpi-box">
          <div className="kpi-label">Live in v1</div>
          <div className="kpi-number kpi-number--accent">{liveCount}</div>
          <div className="kpi-meta">Scout + Sentinel online</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Locked for v2</div>
          <div className="kpi-number">{lockedCount}</div>
          <div className="kpi-meta">Support through Squad leader</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Logged runs</div>
          <div className="kpi-number">{logs.length}</div>
          <div className="kpi-meta">Computed from Match log</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Logged model cost</div>
          <div className="kpi-number">{formatCostUsd(totalCost)}</div>
          <div className="kpi-meta">Simulated v1 telemetry</div>
        </div>
      </div>

      <div className="squad-grid">
        {SQUAD_AGENTS.map((agent) => {
          const stats = getAgentStatsFromLog(agent.id, logs);

          return (
            <article
              key={agent.id}
              className={`agent-card ${agent.liveInV1 ? 'agent-card--live' : 'agent-card--locked'}`}
            >
              <div className="agent-head">
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div
                    className={`agent-icon-box ${
                      agent.liveInV1 ? 'agent-icon-box--live' : 'agent-icon-box--locked'
                    }`}
                  >
                    <AgentGlyph agentId={agent.id} size={18} />
                  </div>
                  <div>
                    <h2 className="agent-name">{agent.name}</h2>
                    <div className="agent-role">{agent.role}</div>
                  </div>
                </div>
                {agent.liveInV1 ? (
                  <span className="tag tag--live">Live</span>
                ) : (
                  <span className="tag tag--locked">
                    <IconLock size={11} />
                    Locked
                  </span>
                )}
              </div>

              <div className="agent-body">
                <p className="agent-desc">{agent.summary}</p>

                {agent.liveInV1 ? (
                  <div className="agent-stats tabular">
                    <div className="agent-stat">
                      <div className="agent-stat-val">{stats.runs}</div>
                      <div className="agent-stat-lbl">Runs</div>
                    </div>
                    <div className="agent-stat">
                      <div className="agent-stat-val">{formatCostUsd(stats.totalCostUsd)}</div>
                      <div className="agent-stat-lbl">Cost</div>
                    </div>
                    <div className="agent-stat">
                      <div className="agent-stat-val" style={{ fontSize: 13, paddingTop: 4 }}>
                        {agent.model.split('-')[0].toUpperCase()}
                      </div>
                      <div className="agent-stat-lbl">Model</div>
                    </div>
                  </div>
                ) : (
                  <div className="mono muted" style={{ marginTop: 'auto', fontSize: 11 }}>
                    No v1 runs. Scheduled for v2 rollout.
                  </div>
                )}
              </div>

              {agent.liveInV1 ? (
                <div className="agent-foot">
                  <span className="mono muted">{agent.model}</span>
                  {agent.id === 'scout' ? (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={onRunMockScout}
                      disabled={!canRunMockScout}
                    >
                      Run now
                    </button>
                  ) : (
                    <span className="mono">Auto on spotted</span>
                  )}
                </div>
              ) : (
                <div className="agent-foot agent-foot--locked">
                  <span>Coming in v2</span>
                  <IconLock size={13} />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
