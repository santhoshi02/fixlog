import { Link } from 'react-router';
import { capitalize, formatClock, formatDate, formatDuration, STATUSES } from '../utils/format.js';
import { useNow } from '../utils/useNow.js';
import { SeverityBadge } from './Badges.jsx';

function Clock({ incident }) {
  const resolved = incident.status === 'resolved';
  const now = useNow(1000, !resolved);
  const start = new Date(incident.createdAt);
  return (
    <div className="clock">
      <span>{resolved ? 'Fixed in' : 'Running for'}</span>
      <strong role={resolved ? undefined : 'timer'}>
        {resolved ? formatDuration(new Date(incident.resolvedAt) - start) : formatClock(now - start)}
      </strong>
    </div>
  );
}

/** When the incident reached each step. Steps not reached yet have no time. */
function stepTimes({ status, createdAt, resolvedAt, timeline }) {
  // Status entries alternate between investigating and resolved, so the latest
  // start of work is the last one, or the one before it once resolved.
  const changes = timeline.filter((entry) => entry.type === 'status');
  return {
    open: createdAt,
    investigating: changes.at(status === 'resolved' ? -2 : -1)?.createdAt,
    resolved: resolvedAt,
  };
}

/** The coloured band above one incident: title, live clock and progress. */
export default function IncidentHeader({ incident, justResolved, children }) {
  const current = STATUSES.indexOf(incident.status);
  const times = stepTimes(incident);
  let tone = '';
  if (incident.status === 'resolved') tone = 'tone-calm';
  else if (incident.severity === 'critical') tone = 'tone-critical';

  return (
    <section className={`band ${tone}`}>
      <Link to="/" className="back">All incidents</Link>
      <div className="band-top">
        <div>
          <SeverityBadge value={incident.severity} />
          <h1>{incident.title}</h1>
        </div>
        <Clock incident={incident} />
      </div>
      <ol className={`track ${justResolved ? 'track-finish' : ''}`}>
        {STATUSES.map((step, index) => (
          <li key={step} className={index <= current ? 'done' : undefined} aria-current={index === current ? 'step' : undefined}>
            <strong>{capitalize(step)}</strong>
            {times[step] && <time dateTime={times[step]}>{formatDate(times[step])}</time>}
          </li>
        ))}
      </ol>
      <div className="band-foot">
        <p role="status">{justResolved && 'Nice work. The root cause and fix are saved for next time.'}</p>
        {children}
      </div>
    </section>
  );
}
