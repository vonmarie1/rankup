import type { SeasonZeroPreview, SeasonZeroRow, SeasonZeroStatus } from '../types/rankup';
import { XP_REWARDS } from './gameLogic';

const REQUIRED_COLUMNS = [
  'company',
  'role',
  'source',
  'job_url',
  'old_status',
  'status',
  'applied',
  'reached_interview',
  'pings_sent',
  'last_activity_at',
] as const;

const ALLOWED_STATUSES = new Set<SeasonZeroStatus>([
  'match_played',
  'gone_dark',
  'round_lost',
  'clutch_round',
  'dodged',
]);

function parseCsvRecords(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  return records.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function parseCountFlag(value: string): number {
  const trimmed = value.trim().toLowerCase();
  if (trimmed === '' || trimmed === 'false' || trimmed === 'no') return 0;
  if (trimmed === 'true' || trimmed === 'yes') return 1;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

function parseTimestamp(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return new Date().toISOString();
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

export function parseSeasonZeroCsv(fileName: string, csvText: string): SeasonZeroPreview {
  const records = parseCsvRecords(csvText);
  if (records.length < 2) {
    throw new Error('The CSV file is empty or only contains headers.');
  }

  const headerRow = records[0].map((col) => col.trim().toLowerCase());
  const colIndex = new Map<string, number>();
  headerRow.forEach((name, idx) => colIndex.set(name, idx));

  const missing = REQUIRED_COLUMNS.filter((col) => !colIndex.has(col));
  if (missing.length > 0) {
    throw new Error(`CSV is missing required column(s): ${missing.join(', ')}.`);
  }

  const rows: SeasonZeroRow[] = [];

  for (let i = 1; i < records.length; i++) {
    const lineNum = i + 1;
    const rec = records[i];
    const get = (name: (typeof REQUIRED_COLUMNS)[number]) =>
      (rec[colIndex.get(name)!] ?? '').trim();

    const company = get('company');
    const role = get('role');
    if (!company || !role) {
      throw new Error(`Row ${lineNum} is missing company or role.`);
    }

    const rawStatus = get('status').toLowerCase() as SeasonZeroStatus;
    if (!ALLOWED_STATUSES.has(rawStatus)) {
      throw new Error(
        `Row ${lineNum} has unsupported status "${get('status')}". Expected match_played, gone_dark, round_lost, clutch_round, or dodged.`,
      );
    }

    const jobUrlRaw = get('job_url');
    rows.push({
      company,
      role,
      source: get('source') || 'Season 0',
      jobUrl: jobUrlRaw === '' ? null : jobUrlRaw,
      oldStatus: get('old_status'),
      status: rawStatus,
      applied: parseCountFlag(get('applied')),
      reachedInterview: parseCountFlag(get('reached_interview')),
      pingsSent: parseCountFlag(get('pings_sent')),
      lastActivityAt: parseTimestamp(get('last_activity_at')),
      dedupeKey: `${company.trim().toLowerCase()}|${role.trim().toLowerCase()}`,
    });
  }

  if (rows.length === 0) {
    throw new Error('No valid job rows found in the CSV file.');
  }

  const applied = rows.reduce((sum, r) => sum + r.applied, 0);
  const interviews = rows.reduce((sum, r) => sum + r.reachedInterview, 0);
  const pings = rows.reduce((sum, r) => sum + r.pingsSent, 0);
  const rejections = rows.filter((r) => r.status === 'round_lost').length;
  const seasonZeroXp =
    applied * XP_REWARDS.matchPlayed +
    pings * XP_REWARDS.pingSent +
    interviews * XP_REWARDS.clutchRound +
    rejections * XP_REWARDS.roundLost;

  return {
    fileName,
    rows,
    rowCount: rows.length,
    applied,
    interviews,
    pings,
    rejections,
    seasonZeroXp,
  };
}
