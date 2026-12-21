import { capitalize, STATUSES } from '../utils/format.js';

export const SeverityBadge = ({ value }) => <span className={`severity severity-${value}`}>{capitalize(value)}</span>;

/** The status, with a small bar showing how far along the workflow it is. */
export const StatusBadge = ({ value }) => (
  <span className={`status status-${value}`}>
    <span className="status-bar" aria-hidden="true">
      {STATUSES.map((step, index) => <i key={step} className={index <= STATUSES.indexOf(value) ? 'done' : undefined} />)}
    </span>
    {capitalize(value)}
  </span>
);
