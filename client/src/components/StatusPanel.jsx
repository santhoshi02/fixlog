import { useState } from 'react';
import { changeStatus } from '../api/incidents.js';
import ErrorMessage from './ErrorMessage.jsx';
import Field from './Field.jsx';

/** Shows only the next valid step for the incident's current status. */
export default function StatusPanel({ incident, onChange }) {
  const [form, setForm] = useState({ rootCause: '', resolution: '' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(body) {
    setSaving(true);
    setError(null);
    try {
      onChange(await changeStatus(incident._id, body));
      setForm({ rootCause: '', resolution: '' });
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  if (incident.status === 'investigating') {
    return (
      <form
        className="panel"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit({ status: 'resolved', ...form });
        }}
      >
        <h2>Resolve incident</h2>
        <ErrorMessage error={error} />
        <Field as="textarea" rows="2" label="Root cause" name="rootCause" maxLength="1000" value={form.rootCause} onChange={update} error={error?.fields?.rootCause} />
        <Field as="textarea" rows="2" label="What fixed it" name="resolution" maxLength="1000" value={form.resolution} onChange={update} error={error?.fields?.resolution} />
        <button className="button" disabled={saving}>{saving ? 'Saving…' : 'Mark as resolved'}</button>
      </form>
    );
  }

  const isOpen = incident.status === 'open';
  return (
    <section className="panel">
      <h2>{isOpen ? 'Next step' : 'Resolution'}</h2>
      <ErrorMessage error={error} />
      {isOpen ? (
        <p>Nobody has started on this incident yet.</p>
      ) : (
        <dl className="resolution">
          <dt>Root cause</dt>
          <dd>{incident.rootCause}</dd>
          <dt>What fixed it</dt>
          <dd>{incident.resolution}</dd>
        </dl>
      )}
      <button type="button" className={isOpen ? 'button' : 'button button-plain'} disabled={saving} onClick={() => submit({ status: 'investigating' })}>
        {isOpen ? 'Start investigating' : 'Reopen incident'}
      </button>
    </section>
  );
}
