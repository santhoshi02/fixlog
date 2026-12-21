import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { deleteIncident, getIncident } from '../api/incidents.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import IncidentHeader from '../components/IncidentHeader.jsx';
import StatusPanel from '../components/StatusPanel.jsx';
import Timeline from '../components/Timeline.jsx';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [incident, setIncident] = useState(null);
  const [error, setError] = useState(null);
  const [justResolved, setJustResolved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIncident(null);
    setError(null);
    setJustResolved(false);
    getIncident(id, controller.signal)
      .then(setIncident)
      .catch((err) => err.name !== 'AbortError' && setError(err));
    return () => controller.abort();
  }, [id]);

  async function handleDelete() {
    if (!window.confirm('Delete this incident and its timeline? This cannot be undone.')) return;
    try {
      await deleteIncident(id);
      navigate('/');
    } catch (err) {
      setError(err);
    }
  }

  function handleStatusChange(next) {
    setIncident(next);
    setJustResolved(next.status === 'resolved');
  }

  if (!incident) {
    return (
      <>
        <ErrorMessage error={error} />
        {error ? <Link to="/">Back to incidents</Link> : <p className="muted">Loading incident…</p>}
      </>
    );
  }

  return (
    <>
      <IncidentHeader incident={incident} justResolved={justResolved}>
        <div className="actions">
          <Link to="edit" className="button button-ghost">Edit</Link>
          <button type="button" className="button button-ghost" onClick={handleDelete}>Delete</button>
        </div>
      </IncidentHeader>
      <ErrorMessage error={error} />

      <div className="detail">
        <div>
          {incident.description && <p className="description">{incident.description}</p>}
          <Timeline incident={incident} onChange={setIncident} />
        </div>
        <aside>
          <dl className="facts">
            <dt>Service</dt><dd>{incident.service}</dd>
            <dt>Assignee</dt><dd>{incident.assignee || 'Unassigned'}</dd>
          </dl>
          <StatusPanel incident={incident} onChange={handleStatusChange} />
        </aside>
      </div>
    </>
  );
}
