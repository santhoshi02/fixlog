import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { createIncident, getIncident, updateIncident } from '../api/incidents.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Field from '../components/Field.jsx';
import SeverityPicker from '../components/SeverityPicker.jsx';

const EMPTY = { title: '', service: '', severity: 'medium', assignee: '', description: '' };

/** Used for both reporting (/incidents/new) and editing (/incidents/:id/edit). */
export default function IncidentFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(id ? null : EMPTY);
  const [original, setOriginal] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return undefined;
    const controller = new AbortController();
    getIncident(id, controller.signal)
      .then((incident) => {
        const loaded = Object.fromEntries(Object.keys(EMPTY).map((key) => [key, incident[key]]));
        setOriginal(loaded);
        setForm(loaded);
      })
      .catch((err) => err.name !== 'AbortError' && setError(err));
    return () => controller.abort();
  }, [id]);

  async function handleSubmit(event) {
    event.preventDefault();
    // Send only what was edited, so saving does not undo other people's changes.
    const changes = id && Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== original[key]));
    if (id && Object.keys(changes).length === 0) {
      navigate(`/incidents/${id}`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = id ? await updateIncident(id, changes) : await createIncident(form);
      navigate(`/incidents/${saved._id}`);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  // Validation rules live on the server; its messages are shown per field.
  const field = (name) => ({
    name,
    value: form[name],
    error: error?.fields?.[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <div className="narrow">
      <h1>{id ? 'Edit incident' : 'Report an incident'}</h1>
      <ErrorMessage error={error} />
      {!form && !error && <p className="muted">Loading incident…</p>}
      {form && (
        <form onSubmit={handleSubmit} noValidate>
          <Field label="What is broken?" maxLength="120" autoFocus {...field('title')} />
          <Field label="Affected service" maxLength="60" placeholder="payments-api" {...field('service')} />
          <SeverityPicker {...field('severity')} />
          <Field label="Assignee" optional maxLength="60" {...field('assignee')} />
          <Field as="textarea" rows="5" label="Details" optional maxLength="2000" {...field('description')} />
          <div className="actions">
            <button className="button" disabled={saving}>{saving ? 'Saving…' : id ? 'Save changes' : 'Report incident'}</button>
            <Link to={id ? `/incidents/${id}` : '/'} className="button button-plain">Cancel</Link>
          </div>
        </form>
      )}
    </div>
  );
}
