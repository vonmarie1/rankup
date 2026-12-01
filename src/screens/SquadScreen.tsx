import { AgentGlyph, IconLock, IconTarget } from '../components/Icons';
import { SQUAD_AGENTS } from '../data/mockData';
import type { MatchLogEntry } from '../types/rankup';
import { formatCostUsd, getAgentStatsFromLog } from '../utils/gameLogic';

interface SquadScreenProps {
  logs: MatchLogEntry[];
  canRunMockScout: boolean;
  slotsFull: boolean;
  onRunMockScout: () => void;
}

export function SquadScreen({
  logs,
  canRunMockScout,
  slotsFull,
  onRunMockScout,
}: SquadScreenProps) {
  const liveAgents = SQUAD_AGENTS.filter((a) => a.liveInV1);
  const lockedAgents = SQUAD_AGENTS.filter((a) => !a.liveInV1);

  return (
    <section>
      <div className="view-bar">
        <span className="mono muted">V1 LIVE SQUAD // 2 ONLINE · 6 LOCKED</span>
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

      <div className="squad-live-grid">
        {liveAgents.map((agent) => {
          const stats = getAgentStatsFromLog(agent.id, logs);
          return (
            <article key={agent.id} className="squad-live-card">
              <div className="squad-card-top">
                <div className="squad-identity">
                  <div className="squad-icon">
                    <AgentGlyph agentId={agent.id} size={18} />
                  </div>
                  <div>
                    <h2 className="squad-name">{agent.name}</h2>
                    <div className="squad-role">{agent.role}</div>
                  </div>
                </div>
                <span className="mono status-word--accent">LIVE</span>
              </div>

              <div className="squad-metrics tabular">
                <div>
                  <div className="squad-metric-val">{stats.runs}</div>
                  <div className="mono muted">RUNS</div>
                </div>
                <div>
                  <div className="squad-metric-val">{formatCostUsd(stats.totalCostUsd)}</div>
                  <div className="mono muted">COST</div>
                </div>
                <div>
                  <div className="mono" style={{ paddingTop: 6 }}>
                    {agent.model}
                  </div>
                  <div className="mono muted">MODEL</div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mono muted" style={{ marginBottom: 10 }}>
        LOCKED // COMING IN V2
      </div>

      <div className="squad-locked-grid">
        {lockedAgents.map((agent) => (
          <div key={agent.id} className="squad-locked-card">
            <div>
              <div className="squad-locked-name">{agent.name}</div>
              <div className="mono muted">{agent.role} · Coming in v2</div>
            </div>
            <IconLock size={14} />
          </div>
        ))}
      </div>
    </section>
  );
}
