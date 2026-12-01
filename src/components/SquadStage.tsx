import { SQUAD_AGENTS } from '../data/mockData';
import type { SquadCallout, StageState } from '../types/rankup';
import { MAX_SPOTTED_SLOTS } from '../utils/gameLogic';

interface SquadStageProps {
  stage: StageState;
  callouts: SquadCallout[];
  spottedCount: number;
}

export function SquadStage({ stage, callouts, spottedCount }: SquadStageProps) {
  const lockedAgents = SQUAD_AGENTS.filter((a) => !a.liveInV1);
  const animClass = `stage-anim--${stage.kind}`;

  return (
    <aside className="squad-rail" aria-label="Live Squad Stage and Callouts">
      <div className="stage-box">
        <div className="stage-head">
          <span className="stage-kicker">LIVE STAGE // V1</span>
          <span className="mono muted tabular">
            SLOTS {spottedCount}/{MAX_SPOTTED_SLOTS}
          </span>
        </div>

        <div key={stage.seq} className={`stage-canvas ${animClass}`}>
          <svg
            viewBox="0 0 320 184"
            width="100%"
            height="184"
            role="img"
            aria-label={`Live tactical stage: ${stage.headline}`}
          >
            {/* Flat tactical floor grid */}
            <line x1="16" y1="140" x2="304" y2="140" stroke="#252B36" strokeWidth="1" />
            <line x1="48" y1="140" x2="24" y2="174" stroke="#1E232C" strokeWidth="1" />
            <line x1="112" y1="140" x2="104" y2="174" stroke="#1E232C" strokeWidth="1" />
            <line x1="208" y1="140" x2="216" y2="174" stroke="#1E232C" strokeWidth="1" />
            <line x1="272" y1="140" x2="296" y2="174" stroke="#1E232C" strokeWidth="1" />
            <line x1="160" y1="22" x2="160" y2="140" stroke="#1D222B" strokeWidth="1" strokeDasharray="3 4" />

            {/* Zone markers */}
            <text x="20" y="20" fill="#565F6E" fontSize="9" fontFamily="var(--font-mono)">
              SCOUT // LIVE
            </text>
            <text
              x="300"
              y="20"
              fill="#565F6E"
              fontSize="9"
              fontFamily="var(--font-mono)"
              textAnchor="end"
            >
              SENTINEL // LIVE
            </text>

            {/* Center handoff rail */}
            <line x1="94" y1="92" x2="226" y2="92" stroke="#252B36" strokeWidth="1" />

            {/* Moving target packet between Scout and Sentinel */}
            <g className="stage-packet">
              <polygon
                points="160,82 170,92 160,102 150,92"
                fill="#231E0E"
                stroke="#F5B800"
                strokeWidth="1.5"
              />
              <rect x="158" y="90" width="4" height="4" fill="#F5B800" />
            </g>

            {/* Scout radar pulse ring */}
            <g className="stage-pulse">
              <polygon
                points="82,66 100,84 82,102 64,84"
                fill="none"
                stroke="#F5B800"
                strokeWidth="1.2"
              />
            </g>

            {/* Armor shard drop indicator on Round lost */}
            <g className="stage-shard">
              <polygon
                points="160,34 170,40 168,54 160,60 152,54 150,40"
                fill="#231E0E"
                stroke="#F5B800"
                strokeWidth="1.6"
              />
              <line x1="160" y1="40" x2="160" y2="54" stroke="#F5B800" strokeWidth="1.4" />
            </g>

            {/* Clutch round target lock brackets */}
            <g className="stage-clutch">
              <polyline points="134,54 134,42 146,42" fill="none" stroke="#F5B800" strokeWidth="1.6" />
              <polyline points="186,54 186,42 174,42" fill="none" stroke="#F5B800" strokeWidth="1.6" />
              <polyline points="134,84 134,96 146,96" fill="none" stroke="#F5B800" strokeWidth="1.6" />
              <polyline points="186,84 186,96 174,96" fill="none" stroke="#F5B800" strokeWidth="1.6" />
            </g>

            {/* SCOUT 2D angular operator figure */}
            <g className="stage-scout">
              {/* Base shadow plate (flat solid, no blur) */}
              <polygon points="58,140 106,140 98,146 66,146" fill="#1C212A" />
              {/* Legs */}
              <polygon points="74,108 81,108 77,140 69,140" fill="#272D38" stroke="#8D96A6" strokeWidth="1.2" />
              <polygon points="84,108 91,108 96,140 88,140" fill="#272D38" stroke="#8D96A6" strokeWidth="1.2" />
              {/* Torso */}
              <polygon
                points="68,72 96,72 92,108 72,108"
                fill="#191D25"
                stroke="#F3F5F8"
                strokeWidth="1.5"
              />
              {/* Recon shoulder cape/arm */}
              <polygon points="58,76 68,72 68,94 60,98" fill="#232833" stroke="#8D96A6" strokeWidth="1.2" />
              <polygon points="96,72 108,78 104,96 94,92" fill="#232833" stroke="#8D96A6" strokeWidth="1.2" />
              {/* Chest chevron */}
              <polyline points="76,86 82,80 88,86" fill="none" stroke="#F5B800" strokeWidth="1.6" />
              {/* Head + sharp visor */}
              <polygon
                points="74,50 90,50 93,60 88,68 76,68 71,60"
                fill="#191D25"
                stroke="#F3F5F8"
                strokeWidth="1.5"
              />
              <polygon points="77,57 91,57 89,61 77,61" fill="#F5B800" />
            </g>

            {/* SENTINEL 2D angular operator figure */}
            <g className="stage-sentinel">
              {/* Base plate */}
              <polygon points="212,140 264,140 256,146 220,146" fill="#1C212A" />
              {/* Legs */}
              <polygon points="227,108 236,108 234,140 225,140" fill="#272D38" stroke="#8D96A6" strokeWidth="1.2" />
              <polygon points="240,108 249,108 251,140 242,140" fill="#272D38" stroke="#8D96A6" strokeWidth="1.2" />
              {/* Broad geometric torso */}
              <polygon
                points="220,70 256,70 251,108 225,108"
                fill="#191D25"
                stroke="#F3F5F8"
                strokeWidth="1.5"
              />
              {/* Guard shoulders */}
              <polygon points="211,72 220,70 221,95 213,93" fill="#232833" stroke="#8D96A6" strokeWidth="1.2" />
              <polygon points="256,70 265,72 263,93 255,95" fill="#232833" stroke="#8D96A6" strokeWidth="1.2" />
              {/* Sentinel hex emblem on chest */}
              <polygon
                points="238,78 244,82 243,92 238,96 233,92 232,82"
                fill="none"
                stroke="#F5B800"
                strokeWidth="1.5"
              />
              {/* Head + twin visor */}
              <polygon
                points="228,48 248,48 251,60 246,67 230,67 225,60"
                fill="#191D25"
                stroke="#F3F5F8"
                strokeWidth="1.5"
              />
              <polygon points="229,56 244,56 244,60 231,60" fill="#F5B800" />
            </g>

            {/* Live action banner along bottom of stage */}
            <rect x="16" y="156" width="288" height="20" fill="#0C0E11" stroke="#242933" strokeWidth="1" />
            <rect x="16" y="156" width="4" height="20" fill="#F5B800" />
            <text
              x="28"
              y="169"
              fill="#F3F5F8"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {stage.headline}
            </text>
          </svg>
        </div>

        {/* Locked v2 unit strip */}
        <div className="v2-strip" aria-label="Locked v2 squad slots">
          {lockedAgents.map((agent) => (
            <div key={agent.id} className="v2-chip" title={`${agent.name} (${agent.role}) - Coming in v2`}>
              <span>{agent.shortCode}</span>
              <span className="v2-chip-tag">V2</span>
            </div>
          ))}
        </div>
      </div>

      {/* Live agent callouts */}
      <div className="feed-box">
        <div className="stage-head">
          <span className="stage-kicker">SQUAD RADIO</span>
          <span className="mono muted">AUTO CALLOUTS</span>
        </div>

        <div className="feed-list" role="log" aria-live="polite">
          {callouts.map((item) => (
            <div
              key={item.id}
              className={`feed-entry ${item.highlight ? 'feed-entry--hot' : ''}`}
            >
              <div className="feed-meta">
                <span
                  className={`feed-speaker ${
                    item.speaker === 'Sentinel' ? 'feed-speaker--sentinel' : 'feed-speaker--scout'
                  }`}
                >
                  {item.speaker}
                </span>
                <span className="mono muted">{item.time}</span>
              </div>
              <div className="feed-line">{item.line}</div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
