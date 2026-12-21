import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { getStats, listIncidents } from '../api/incidents.js';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Overview from '../components/Overview.jsx';
import { capitalize, formatDate, formatDuration, SEVERITIES } from '../utils/format.js';
import { useNow } from '../utils/useNow.js';

export default function IncidentListPage() {
  // Filters live in the URL, so a view can be shared and survives a refresh.
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const query = params.toString();
  const activeSearch = params.get('search') ?? '';

  function setFilter(name, value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value);
      else next.delete(name);
      if (name !== 'page') next.delete('page');
      return next;
    });
  }

  // Follow the URL when it changes elsewhere, e.g. the back button. The URL holds
  // the trimmed text, so keep what was typed if only the spaces differ.
  useEffect(() => {
    setSearch((typed) => (typed.trim() === activeSearch ? typed : activeSearch));
  }, [activeSearch]);

  // Search once typing pauses, instead of on every key press. Depending on
  // query restarts the timer when a filter changes, so it never uses old params.
  useEffect(() => {
    if (search.trim() === activeSearch) return undefined;
    const timer = setTimeout(() => setFilter('search', search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, query]);

  useEffect(() => {
    // Aborting stops a slow, older response from replacing a newer one.
    const controller = new AbortController();
    setError(null);
    listIncidents(query, controller.signal)
      .then(setData)
      .catch((err) => err.name !== 'AbortError' && setError(err));
    return () => controller.abort();
  }, [query, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    // The list shows its own error; without stats the band just shows a plain title.
    getStats(controller.signal).then(setStats).catch(() => {});
    return () => controller.abort();
  }, [attempt]);

  return (
    <>
      {/* The counts cover all incidents, so they are hidden when a search or severity narrows the list. */}
      <Overview
        stats={stats}
        status={params.get('status') ?? ''}
        showCounts={!activeSearch && !params.get('severity')}
        onStatus={(value) => setFilter('status', value)}
      />

      <div className="filters" role="search">
        <input type="search" aria-label="Search incidents" placeholder="Search title, service or assignee" maxLength="100" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Severity" value={params.get('severity') ?? ''} onChange={(e) => setFilter('severity', e.target.value)}>
          <option value="">Severity: all</option>
          {SEVERITIES.map((severity) => <option key={severity} value={severity}>{capitalize(severity)}</option>)}
        </select>
      </div>

      <ErrorMessage error={error} onRetry={() => setAttempt(attempt + 1)} />
      {!error && !data && <p className="muted">Loading incidents…</p>}
      {!error && data && <IncidentResults data={data} filtered={query !== ''} onPage={(page) => setFilter('page', String(page))} onClear={() => { setSearch(''); setParams({}); }} />}
    </>
  );
}

/** How long an incident took to fix or, if it is still active, has been running. */
function Elapsed({ incident, now }) {
  const end = incident.resolvedAt ? new Date(incident.resolvedAt) : now;
  return (
    <p className={`elapsed ${incident.resolvedAt ? '' : 'elapsed-active'}`}>
      <strong>{formatDuration(end - new Date(incident.createdAt))}</strong>
      <span>{incident.resolvedAt ? 'to fix' : 'and running'}</span>
    </p>
  );
}

function IncidentResults({ data, filtered, onPage, onClear }) {
  const now = useNow(30_000);

  // An old link, or incidents deleted since, can point past the last page.
  if (data.items.length === 0 && data.total > 0) {
    return (
      <div className="empty">
        <h2>There are no incidents on this page</h2>
        <button type="button" className="button button-plain" onClick={() => onPage(data.pages)}>Go to the last page</button>
      </div>
    );
  }

  if (data.items.length === 0) {
    return filtered ? (
      <div className="empty">
        <h2>No incidents match</h2>
        <button type="button" className="button button-plain" onClick={onClear}>Clear filters</button>
      </div>
    ) : (
      <div className="empty">
        <h2>No incidents yet</h2>
        <p>When something breaks, report it here to start its timeline.</p>
        <Link to="/incidents/new" className="button">Report incident</Link>
      </div>
    );
  }

  return (
    <>
      <ul className="incidents">
        {data.items.map((incident) => (
          <li key={incident._id} className="row">
            <Elapsed incident={incident} now={now} />
            <div>
              <Link to={`/incidents/${incident._id}`}>{incident.title}</Link>
              <p className="meta">
                <span className="service">{incident.service}</span>
                <span>{incident.assignee || 'Unassigned'}</span>
                <time dateTime={incident.createdAt}>{formatDate(incident.createdAt)}</time>
              </p>
            </div>
            <SeverityBadge value={incident.severity} />
            <StatusBadge value={incident.status} />
          </li>
        ))}
      </ul>
      {data.pages > 1 && (
        <nav className="pagination" aria-label="Pages">
          <button type="button" className="button button-plain" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button type="button" className="button button-plain" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>Next</button>
        </nav>
      )}
    </>
  );
}
