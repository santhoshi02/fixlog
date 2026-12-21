import { capitalize, formatDuration, STATUSES } from '../utils/format.js';

function headline({ counts, unresolvedCritical }) {
  const active = counts.open + counts.investigating;
  if (active === 0) return 'No active incidents';
  if (unresolvedCritical > 0) {
    return unresolvedCritical === 1 ? '1 critical incident needs fixing' : `${unresolvedCritical} critical incidents need fixing`;
  }
  return active === 1 ? '1 incident is active' : `${active} incidents are active`;
}

function tone(stats) {
  if (!stats) return '';
  if (stats.unresolvedCritical > 0) return 'tone-critical';
  return stats.counts.open + stats.counts.investigating === 0 ? 'tone-calm' : '';
}

/** The coloured band above the list: what needs attention, and status tabs. */
export default function Overview({ stats, status, showCounts, onStatus }) {
  const total = stats && STATUSES.reduce((sum, name) => sum + stats.counts[name], 0);
  const tabs = [['', 'All', total], ...STATUSES.map((name) => [name, capitalize(name), stats?.counts[name]])];

  return (
    <section className={`band ${tone(stats)}`}>
      <h1>{stats ? headline(stats) : 'Incidents'}</h1>
      <p className="band-note">
        {stats && stats.avgResolutionMs !== null
          ? `Incidents take ${formatDuration(stats.avgResolutionMs)} to fix on average.`
          : 'Track each incident from first report to root cause.'}
      </p>
      <div className="tabs" role="group" aria-label="Filter by status">
        {tabs.map(([value, label, count]) => (
          <button key={label} type="button" aria-pressed={status === value} onClick={() => onStatus(value)}>
            {label} {showCounts && count != null && <span className="count">{count}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
