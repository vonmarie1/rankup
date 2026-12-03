import { useState, type FormEvent } from 'react';
import {
  IconCheck,
  IconClose,
  IconHalt,
  IconPing,
  IconPlus,
  IconShield,
  IconTarget,
} from '../components/Icons';
import type { AgentRequestItem, RarityTier, TargetItem } from '../types/rankup';
import {
  MAX_SPOTTED_SLOTS,
  getRarity,
  getRarityLabel,
  getStatusLabel,
  isExpiredNoReply,
} from '../utils/gameLogic';

type BoardTab = 'spotted' | 'active' | 'closed';
type RarityFilter = 'All' | RarityTier;

interface ManualJobInput {
  company: string;
  role: string;
  location: string;
  source: string;
  jobUrl: string;
  matchRating: number;
  requestScore: boolean;
}

interface TargetBoardScreenProps {
  targets: TargetItem[];
  slotsFull: boolean;
  scoutSearching: boolean;
  latestScoutRequest: AgentRequestItem | null;
  busy: boolean;
  onRequestScout: () => void;
  onAddManualJob: (input: ManualJobInput) => Promise<boolean>;
  onLockIn: (id: string) => void;
  onDodge: (id: string) => void;
  onClearAnchorHalt: (id: string) => void;
  onLogMatchPlayed: (id: string) => void;
  onLogPingSent: (id: string) => void;
  onMarkGoneDark: (id: string) => void;
  onLogClutchRound: (id: string) => void;
  onLogRoundLost: (id: string) => void;
  onLogMatchWon: (id: string) => void;
  onRestoreTarget: (id: string) => void;
  onDeleteTarget: (id: string) => void;
}

const SCORE_FILTERS: Array<{ value: RarityFilter; label: string }> = [
  { value: 'All', label: 'All scores' },
  { value: 'Legendary', label: '90+ Top Match' },
  { value: 'Epic', label: '80-89 Strong' },
  { value: 'Rare', label: '70-79 Good' },
  { value: 'Common', label: 'Under 70 Low' },
];

export function TargetBoardScreen({
  targets,
  slotsFull,
  scoutSearching,
  latestScoutRequest,
  busy,
  onRequestScout,
  onAddManualJob,
  onLockIn,
  onDodge,
  onClearAnchorHalt,
  onLogMatchPlayed,
  onLogPingSent,
  onMarkGoneDark,
  onLogClutchRound,
  onLogRoundLost,
  onLogMatchWon,
  onRestoreTarget,
  onDeleteTarget,
}: TargetBoardScreenProps) {
  const [tab, setTab] = useState<BoardTab>('spotted');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('Remote');
  const [source, setSource] = useState('Direct');
  const [jobUrl, setJobUrl] = useState('');
  const [scoreText, setScoreText] = useState('');
  const [savingJob, setSavingJob] = useState(false);

  // Only status === 'target_spotted' counts toward the 10-job inbox cap
  const spotted = targets.filter((t) => t.status === 'target_spotted');
  const active = targets.filter(
    (t) =>
      ['locked_in', 'match_played', 'ping_sent', 'gone_dark', 'clutch_round'].includes(t.status) &&
      !isExpiredNoReply(t),
  );
  const closed = targets.filter(
    (t) => ['dodged', 'round_lost', 'match_won'].includes(t.status) || isExpiredNoReply(t),
  );

  const sourceList = tab === 'spotted' ? spotted : tab === 'active' ? active : closed;
  const visible = sourceList.filter((t) => {
    if (rarityFilter === 'All') return true;
    if (t.matchRating === null || t.matchRating === 0) return false;
    return getRarity(t.matchRating) === rarityFilter;
  });

  const scoutFailed = latestScoutRequest?.status === 'failed';

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    setSavingJob(true);

    const parsedScore = scoreText.trim() === '' ? 0 : Number(scoreText);
    const requestScore = scoreText.trim() === '';

    const ok = await onAddManualJob({
      company: company.trim(),
      role: role.trim(),
      location: location.trim() || 'Remote',
      source: source.trim() || 'Manual',
      jobUrl: jobUrl.trim(),
      matchRating: Number.isFinite(parsedScore) ? parsedScore : 0,
      requestScore,
    });

    setSavingJob(false);
    if (ok) {
      setCompany('');
      setRole('');
      setLocation('Remote');
      setSource('Direct');
      setJobUrl('');
      setScoreText('');
      setShowAddForm(false);
      setTab('spotted');
    }
  }

  return (
    <div>
      <div className="slot-strip tabular">
        <div>
          <div style={{ fontSize: 12, fontWeight: 600 }}>
            Job inbox ({spotted.length}/{MAX_SPOTTED_SLOTS} max)
          </div>
          <div className="slot-pips" style={{ marginTop: 5 }} aria-hidden="true">
            {Array.from({ length: MAX_SPOTTED_SLOTS }).map((_, idx) => (
              <span
                key={idx}
                className={`slot-pip ${
                  idx < spotted.length ? (slotsFull ? 'slot-pip--full' : 'slot-pip--used') : ''
                }`}
              />
            ))}
          </div>
          {scoutSearching && (
            <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 4, fontWeight: 500 }}>
              Scout is searching...
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => setShowAddForm((v) => !v)}
            disabled={slotsFull}
          >
            <IconPlus size={12} />
            {showAddForm ? 'Cancel' : 'Add Job'}
          </button>
          <button
            type="button"
            className="btn btn--accent btn--sm"
            onClick={onRequestScout}
            disabled={slotsFull || scoutSearching || busy}
          >
            <IconTarget size={13} />
            {scoutSearching ? 'Scout is searching...' : slotsFull ? 'Full 10/10' : 'Find Jobs'}
          </button>
        </div>
      </div>

      {scoutFailed && (
        <div className="inline-error" role="alert">
          <span>
            Last Scout run failed:{' '}
            {latestScoutRequest.errorMessage || 'Unknown error from Scout.'}
          </span>
        </div>
      )}

      {showAddForm && (
        <form className="add-job-form" onSubmit={handleAddSubmit}>
          <div className="add-job-grid">
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name"
              className="mini-input"
            />
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Job title / role"
              className="mini-input"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (e.g. Remote)"
              className="mini-input"
            />
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Source (e.g. LinkedIn)"
              className="mini-input"
            />
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="Job link (optional)"
              className="mini-input"
            />
            <input
              type="number"
              min={0}
              max={100}
              value={scoreText}
              onChange={(e) => setScoreText(e.target.value)}
              placeholder="Score 0-100 (blank = ask Sentinel)"
              className="mini-input"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 10 }}>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--sm" disabled={savingJob}>
              {savingJob ? 'Saving...' : 'Save Job'}
            </button>
          </div>
        </form>
      )}

      <div className="pill-tabs" role="tablist" aria-label="Job list views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'spotted'}
          className={`pill-tab ${tab === 'spotted' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('spotted')}
        >
          New Jobs ({spotted.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          className={`pill-tab ${tab === 'active' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('active')}
        >
          In Progress ({active.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'closed'}
          className={`pill-tab ${tab === 'closed' ? 'pill-tab--active' : ''}`}
          onClick={() => setTab('closed')}
        >
          Finished ({closed.length})
        </button>
      </div>

      <div className="chip-row" aria-label="Filter by fit score">
        {SCORE_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`soft-chip ${rarityFilter === item.value ? 'soft-chip--active' : ''}`}
            onClick={() => setRarityFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty-note">
          {tab === 'spotted'
            ? 'No new jobs yet. Click Find Jobs to ask Scout, or Add Job to enter one yourself.'
            : 'No jobs in this view yet.'}
        </div>
      ) : (
        <div className="card-stack">
          {visible.map((target) => {
            const hasScore = target.matchRating !== null && target.matchRating > 0;
            const rarity = getRarity(target.matchRating);
            const scoreLabel = getRarityLabel(target.matchRating);
            const isTop = hasScore && rarity === 'Legendary';
            const isStrong = hasScore && rarity === 'Epic';
            const expiredSilent = isExpiredNoReply(target);

            return (
              <article
                key={target.id}
                className={`item-card ${isTop ? 'item-card--legendary' : ''}`}
              >
                <div className="item-top">
                  <div>
                    <div className="item-company">{target.company}</div>
                    <div className="item-role">{target.role}</div>
                    <div className="item-meta">
                      <span>{target.location}</span>
                      <span>{target.source}</span>
                      {target.jobUrl && (
                        <a
                          href={target.jobUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--accent)', fontWeight: 500 }}
                        >
                          Open link
                        </a>
                      )}
                      <span
                        className={`status-tag ${
                          target.anchorHold
                            ? 'status-tag--warn'
                            : target.status === 'clutch_round'
                              ? 'status-tag--accent'
                              : ''
                        }`}
                      >
                        {target.anchorHold
                          ? 'Needs Final Check'
                          : expiredSilent
                            ? 'No reply (closed)'
                            : getStatusLabel(target.status)}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`rating-badge tabular ${
                      isTop
                        ? 'rating-badge--legendary'
                        : isStrong
                          ? 'rating-badge--epic'
                          : ''
                    }`}
                    title="Fit score out of 100"
                  >
                    <div className="rating-val">{hasScore ? target.matchRating : '--'}</div>
                    <div className="rating-tier">{scoreLabel}</div>
                  </div>
                </div>

                <p className="item-note">{target.sentinelSummary}</p>

                <div className="item-actions">
                  {target.status === 'target_spotted' && (
                    <>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => onLockIn(target.id)}
                        disabled={busy}
                      >
                        <IconCheck size={12} />
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onDodge(target.id)}
                        disabled={busy}
                      >
                        <IconClose size={12} />
                        Skip
                      </button>
                    </>
                  )}

                  {target.status === 'locked_in' && target.anchorHold && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onClearAnchorHalt(target.id)}
                      disabled={busy}
                    >
                      <IconHalt size={12} />
                      Clear Hold
                    </button>
                  )}

                  {target.status === 'locked_in' && !target.anchorHold && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => onLogMatchPlayed(target.id)}
                      disabled={busy}
                    >
                      <IconCheck size={12} />
                      Mark Applied (+10 XP)
                    </button>
                  )}

                  {!expiredSilent &&
                    (target.status === 'match_played' ||
                      target.status === 'ping_sent' ||
                      target.status === 'gone_dark') && (
                    <>
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLogClutchRound(target.id)}
                        disabled={busy}
                      >
                        Got Interview (+50 XP)
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => onLogPingSent(target.id)}
                        disabled={busy}
                      >
                        <IconPing size={12} />
                        Sent Follow-Up (+5 XP)
                      </button>
                      {target.status !== 'gone_dark' && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onMarkGoneDark(target.id)}
                          disabled={busy}
                        >
                          No Reply (14d)
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLogRoundLost(target.id)}
                        disabled={busy}
                      >
                        <IconShield size={12} />
                        Rejected (+5 XP)
                      </button>
                    </>
                  )}

                  {target.status === 'clutch_round' && (
                    <>
                      <button
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => onLogMatchWon(target.id)}
                        disabled={busy}
                      >
                        Got Offer
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLogRoundLost(target.id)}
                        disabled={busy}
                      >
                        Rejected (+5 XP)
                      </button>
                    </>
                  )}

                  {target.status === 'dodged' && (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => onRestoreTarget(target.id)}
                      disabled={busy || slotsFull}
                    >
                      {slotsFull ? 'Inbox Full' : 'Restore'}
                    </button>
                  )}

                  {confirmDeleteId === target.id ? (
                    <>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteTarget(target.id);
                        }}
                        disabled={busy}
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      style={{ marginLeft: 'auto', color: 'var(--ink-muted)' }}
                      onClick={() => setConfirmDeleteId(target.id)}
                      disabled={busy}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
