import { AgentGlyph, IconLock, IconTarget } from '../components/Icons';
import { SQUAD_AGENTS } from '../data/mockData';
import type { MatchLogEntry, StationId } from '../types/rankup';
import { formatCostUsd, getAgentStatsFromLog } from '../utils/gameLogic';

interface SquadScreenProps {
  logs: MatchLogEntry[];
  canRunMockScout: boolean;
  slotsFull: boolean;
  onRunMockScout: () => void;
  onFocusStation: (station: StationId) => void;
}

export function SquadScreen({
  logs,
  canRunMockScout,
  slotsFull,
  onRunMockScout,
  onFocusStation,
}: SquadScreenProps) {
  const liveAgents = SQUAD_AGENTS.filter((a) => a.liveInV1);
  const lockedAgents = SQUAD_AGENTS.filter((a) => !a.liveInV1);

  return (
    <div>
      <div className="section-label">
        <span>Active in v1</span>
        <span>2 working</span>
      </div>

      <div className="card-stack">
        {liveAgents.map((agent) => {
          const stats = getAgentStatsFromLog(agent.id, logs);
          return (
            <article key={agent.id} className="item-card">
              <div className="item-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="pin-dot pin-dot--accent" style={{ width: 32, height: 32 }}>
                    <AgentGlyph agentId={agent.id} size={16} />
                  </span>
                  <div>
                    <div className="item-company">
                      {agent.name} ({agent.role})
                    </div>
                    <div className="item-role">
                      {agent.id === 'scout'
                        ? 'Finds open jobs for your inbox'
                        : 'Grades each job from 0 to 100'}
                    </div>
                  </div>
                </div>
                <span className="status-tag status-tag--accent">Active</span>
              </div>

              <div className="item-meta tabular" style={{ marginTop: 10 }}>
                <span>Runs: {stats.runs}</span>
                <span>Cost: {formatCostUsd(stats.totalCostUsd)}</span>
                <span>AI: {agent.model}</span>
              </div>

              {agent.id === 'scout' && (
                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={onRunMockScout}
                    disabled={!canRunMockScout || slotsFull}
                  >
                    <IconTarget size={13} />
                    {slotsFull ? 'Inbox Full (10/10)' : canRunMockScout ? 'Find Jobs' : 'No More Sample Jobs'}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="section-label">
        <span>Locked roles</span>
        <span>Coming in v2</span>
      </div>

      <div>
        {lockedAgents.map((agent) => (
          <div key={agent.id} className="spec-row">
            <div>
              <div style={{ fontWeight: 600 }}>
                {agent.name} ({agent.role})
              </div>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onFocusStation(agent.id as StationId)}
            >
              <IconLock size={11} />
              Coming in v2
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
