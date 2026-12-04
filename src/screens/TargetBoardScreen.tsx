import { useEffect, useState, type FormEvent } from 'react';
import {
  IconAlert,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconExternalLink,
  IconHalt,
  IconPing,
  IconPlus,
  IconShield,
  IconTarget,
} from '../components/Icons';
import type {
  AgentRequestItem,
  RarityTier,
  SentinelPartKey,
  TargetItem,
} from '../types/rankup';
import {
  MAX_SPOTTED_SLOTS,
  formatPostedAgo,
  formatRelativeTime,
  getRarity,
  getRarityLabel,
  getStatusLabel,
  isExpiredNoReply,
  isSafeHttpUrl,
} from '../utils/gameLogic';

type BoardTab = 'spotted' | 'active' | 'closed';
type RarityFilter = 'All' | RarityTier;

interface ManualJobInput {
  company: string;
  role: string;
  location: string;
  source: string;
  jobUrl: string;
  matchRating: number | null;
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

const PART_LABELS: Array<{ key: SentinelPartKey; label: string }> = [
  { key: 'skills', label: 'Skills' },
  { key: 'seniority', label: 'Seniority' },
  { key: 'track', label: 'Track' },
  { key: 'pay', label: 'Pay' },
  { key: 'schedule', label: 'Schedule' },
];

function getBandTone(band: string): 'top' | 'strong' | 'default' {
  const lower = band.trim().toLowerCase();
  if (lower === 'top match') return 'top';
  if (lower === 'strong') return 'strong';
  return 'default';
}

function getChecklistStorageKey(targetId: string): string {
  return `rankup:checklist:${targetId}`;
}

function readChecklistForTarget(targetId: string): Record<number, boolean> {
  try {
    const raw = window.localStorage.getItem(getChecklistStorageKey(targetId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<number, boolean> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && v === true) {
        out[idx] = true;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeChecklistForTarget(targetId: string, state: Record<number, boolean>) {
  try {
    window.localStorage.setItem(getChecklistStorageKey(targetId), JSON.stringify(state));
  } catch {
    // Fallback gracefully if localStorage is blocked or unavailable
  }
}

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
  const [openFitIds, setOpenFitIds] = useState<Record<string, boolean>>({});
  const [openDescIds, setOpenDescIds] = useState<Record<string, boolean>>({});
  const [activeQuoteByTarget, setActiveQuoteByTarget] = useState<
    Record<string, SentinelPartKey | null>
  >({});
  const [checkedByTarget, setCheckedByTarget] = useState<
    Record<string, Record<number, boolean>>
  >({});

  useEffect(() => {
    setCheckedByTarget((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const t of targets) {
        if (t.sentinelDetail && t.sentinelDetail.hidden_instructions.length > 0 && !(t.id in next)) {
          next[t.id] = readChecklistForTarget(t.id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [targets]);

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
    if (t.matchRating === null) return false;
    return getRarity(t.matchRating) === rarityFilter;
  });

  const scoutFailed = latestScoutRequest?.status === 'failed';

  function toggleFit(id: string) {
    setOpenFitIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleDesc(id: string) {
    setOpenDescIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function togglePartQuote(targetId: string, key: SentinelPartKey) {
    setActiveQuoteByTarget((prev) => ({
      ...prev,
      [targetId]: prev[targetId] === key ? null : key,
    }));
  }

  function toggleChecklistItem(targetId: string, index: number) {
    setCheckedByTarget((prev) => {
      const currentForTarget = prev[targetId] ?? readChecklistForTarget(targetId);
      const nextForTarget: Record<number, boolean> = { ...currentForTarget };
      if (nextForTarget[index]) {
        delete nextForTarget[index];
      } else {
        nextForTarget[index] = true;
      }
      writeChecklistForTarget(targetId, nextForTarget);
      return { ...prev, [targetId]: nextForTarget };
    });
  }

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    setSavingJob(true);

    const blankScore = scoreText.trim() === '';
    const parsedScore = blankScore ? null : Number(scoreText);
    const finalScore =
      parsedScore !== null && Number.isFinite(parsedScore) ? parsedScore : null;

    const ok = await onAddManualJob({
      company: company.trim(),
      role: role.trim(),
      location: location.trim() || 'Remote',
      source: source.trim() || 'Manual',
      jobUrl: jobUrl.trim(),
      matchRating: finalScore,
      requestScore: finalScore === null,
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
              placeholder="Score 0-100 (blank = Unscored, ask Sentinel)"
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
            const hasScore = target.matchRating !== null;
            const detail = target.sentinelDetail;
            const bandLabel = detail?.band || getRarityLabel(target.matchRating);
            const bandTone = hasScore ? getBandTone(bandLabel) : 'default';
            const expiredSilent = isExpiredNoReply(target);
            const postedLabel = formatPostedAgo(target.daysSincePosted);
            const isHimalayas = target.source.trim().toLowerCase() === 'himalayas';
            const safeJobUrl = isSafeHttpUrl(target.jobUrl) ? target.jobUrl : null;
            const hasDescription = Boolean(target.jobDescription && target.jobDescription.trim());
            const fitOpen = Boolean(openFitIds[target.id]);
            const descOpen = Boolean(openDescIds[target.id]);
            const activePartKey = activeQuoteByTarget[target.id] ?? null;

            const hiddenInstructions = detail?.hidden_instructions ?? [];
            const targetChecklist = checkedByTarget[target.id] ?? {};
            const allChecked =
              hiddenInstructions.length > 0 &&
              hiddenInstructions.every((_, idx) => Boolean(targetChecklist[idx]));

            const scoredRel = formatRelativeTime(detail?.scored_at);
            const scoredFooterParts: string[] = [];
            if (detail?.model) scoredFooterParts.push(`Scored by ${detail.model}`);
            if (scoredRel) scoredFooterParts.push(scoredRel);

            return (
              <article
                key={target.id}
                className={`item-card ${bandTone === 'top' ? 'item-card--legendary' : ''}`}
              >
                <div className="item-top">
                  <div>
                    <div className="item-company">{target.company}</div>
                    <div className="item-role">{target.role}</div>
                    <div className="item-meta">
                      <span>{target.location}</span>
                      {isHimalayas ? (
                        <a
                          href="https://himalayas.app"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="himalayas-credit"
                        >
                          via Himalayas
                        </a>
                      ) : (
                        <span>{target.source}</span>
                      )}
                      {postedLabel && <span>{postedLabel}</span>}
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
                      bandTone === 'top'
                        ? 'rating-badge--legendary'
                        : bandTone === 'strong'
                          ? 'rating-badge--epic'
                          : ''
                    }`}
                    title="Fit score out of 100"
                  >
                    <div className="rating-val">{hasScore ? target.matchRating : '--'}</div>
                    <div className="rating-tier">{bandLabel}</div>
                  </div>
                </div>

                {/* Show sentinel_detail.summary when present; fall back to sentinel_summary only when sentinel_detail is null */}
                {detail ? (
                  detail.summary && <p className="item-note">{detail.summary}</p>
                ) : (
                  target.sentinelSummary && <p className="item-note">{target.sentinelSummary}</p>
                )}

                {/* Impossible-to-miss checklist when hidden_instructions exist */}
                {hiddenInstructions.length > 0 && (
                  <div className="fit-callout--checklist" role="region" aria-label="Before you apply, do this">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <span className="fit-callout-title" style={{ marginBottom: 0, color: '#7a4908' }}>
                        <IconAlert size={13} />
                        Before you apply, do this
                      </span>
                      {allChecked && (
                        <span className="status-tag status-tag--accent">All checked</span>
                      )}
                    </div>
                    <div className="checklist-items">
                      {hiddenInstructions.map((inst, idx) => {
                        const checked = Boolean(targetChecklist[idx]);
                        return (
                          <div
                            key={`${target.id}:${idx}`}
                            className="checklist-row"
                            role="checkbox"
                            aria-checked={checked}
                            tabIndex={0}
                            onClick={() => toggleChecklistItem(target.id, idx)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                toggleChecklistItem(target.id, idx);
                              }
                            }}
                          >
                            <span
                              className={`checklist-box ${checked ? 'checklist-box--checked' : ''}`}
                              aria-hidden="true"
                            >
                              {checked && <IconCheck size={11} />}
                            </span>
                            <span className={checked ? 'checklist-text--checked' : undefined}>
                              {inst}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Collapsible Fit details, Job description, and Open job link */}
                {(detail || hasDescription || safeJobUrl) && (
                  <div className="card-toggles">
                    {detail && (
                      <button
                        type="button"
                        className={`toggle-pill ${fitOpen ? 'toggle-pill--open' : ''}`}
                        onClick={() => toggleFit(target.id)}
                        aria-expanded={fitOpen}
                      >
                        <span>Fit details</span>
                        {detail.red_flags.length > 0 && (
                          <span className="status-tag status-tag--warn">
                            {detail.red_flags.length} flag
                            {detail.red_flags.length === 1 ? '' : 's'}
                          </span>
                        )}
                        <span className="toggle-chevron">
                          <IconChevronDown size={12} />
                        </span>
                      </button>
                    )}

                    {hasDescription && (
                      <button
                        type="button"
                        className={`toggle-pill ${descOpen ? 'toggle-pill--open' : ''}`}
                        onClick={() => toggleDesc(target.id)}
                        aria-expanded={descOpen}
                      >
                        <span>Job description</span>
                        <span className="toggle-chevron">
                          <IconChevronDown size={12} />
                        </span>
                      </button>
                    )}

                    {safeJobUrl && (
                      <a
                        href={safeJobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn--sm"
                        style={{ textDecoration: 'none' }}
                      >
                        <IconExternalLink size={12} />
                        Open job
                      </a>
                    )}
                  </div>
                )}

                {/* Expandable Sentinel panel from sentinel_detail */}
                {detail && fitOpen && (
                  <div className="fit-details-box tabular">
                    <div className="fit-head-row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span
                          className={`status-tag ${
                            bandTone === 'top' || bandTone === 'strong' ? 'status-tag--accent' : ''
                          }`}
                        >
                          {bandLabel}
                        </span>
                        {hasScore && <span>{target.matchRating}/100</span>}
                      </span>
                    </div>

                    {detail.summary && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-body)' }}>{detail.summary}</div>
                    )}

                    {/* 5 Part Bars with hover tooltip & tap-to-reveal quote */}
                    <div>
                      <div className="fit-subhead">
                        <span>Breakdown</span>
                        <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>
                          Hover or tap a bar for quote
                        </span>
                      </div>
                      <div className="parts-stack">
                        {PART_LABELS.map(({ key, label }) => {
                          const part = detail.parts[key];
                          const hasPart = Boolean(part);
                          const score = part ? part.score : null;
                          const quote = part?.quote ? part.quote : 'Not stated in the post';
                          const isSelected = activePartKey === key;

                          return (
                            <button
                              key={key}
                              type="button"
                              className={`part-btn ${isSelected ? 'part-btn--active' : ''}`}
                              title={`${label}: ${quote}`}
                              aria-expanded={isSelected}
                              onClick={() => togglePartQuote(target.id, key)}
                            >
                              <div className="part-top">
                                <span>{label}</span>
                                <span>{hasPart && score !== null ? `${score}/10` : '--/10'}</span>
                              </div>
                              <div className="part-bar-track" aria-hidden="true">
                                <div
                                  className="part-bar-fill"
                                  style={{
                                    width:
                                      hasPart && score !== null
                                        ? `${Math.max(0, Math.min(100, score * 10))}%`
                                        : '0%',
                                  }}
                                />
                              </div>
                              {isSelected && <div className="part-quote">{quote}</div>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {detail.reasons.length > 0 && (
                      <div className="fit-callout fit-callout--green">
                        <div className="fit-callout-title">Reasons</div>
                        <ul className="fit-list">
                          {detail.reasons.map((reason, idx) => (
                            <li key={idx}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {detail.gaps.length > 0 && (
                      <div className="fit-callout fit-callout--amber">
                        <div className="fit-callout-title">Gaps</div>
                        <ul className="fit-list">
                          {detail.gaps.map((gap, idx) => (
                            <li key={idx}>{gap}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {detail.red_flags.length > 0 && (
                      <div className="fit-callout fit-callout--red">
                        <div className="fit-callout-title">
                          <IconAlert size={12} />
                          Red flags
                        </div>
                        <ul className="fit-list">
                          {detail.red_flags.map((flag, idx) => (
                            <li key={idx}>{flag}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {scoredFooterParts.length > 0 && (
                      <div className="fit-footer-meta">{scoredFooterParts.join(' · ')}</div>
                    )}
                  </div>
                )}

                {/* Collapsible plain-text Job description (never rendered as HTML) */}
                {hasDescription && descOpen && (
                  <div className="job-desc-box">{target.jobDescription}</div>
                )}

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
