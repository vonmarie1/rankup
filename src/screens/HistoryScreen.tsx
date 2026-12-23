import type { MatchLogEntry, TargetItem } from '../types/rankup';
import { historyLine, jobName, plain } from '../utils/jobs';

export function HistoryScreen({ logs, jobs }: { logs: MatchLogEntry[]; jobs: TargetItem[] }) {
  if (logs.length === 0) return <p className="empty">Nothing yet. Your helpers' work will show up here.</p>;
  const companies = new Map(jobs.map((job) => [job.code, jobName(job)]));

  return (
    <ul className="history">
      {logs.slice(0, 30).map((log) => (
        <li key={log.id}>
          <details>
            <summary>
              <span>{historyLine(log.agentId, log.result, log.targetCode && companies.get(log.targetCode))}</span>
              <time>{log.manilaTime}</time>
            </summary>
            <p>{plain(log.reason) || 'No details saved.'}</p>
            {log.model && log.model !== 'none' && <p className="fine">Used {log.model}</p>}
          </details>
        </li>
      ))}
    </ul>
  );
}
