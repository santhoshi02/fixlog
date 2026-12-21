import { useState } from 'react';
import { addNote } from '../api/incidents.js';
import { formatDate, formatDuration } from '../utils/format.js';
import ErrorMessage from './ErrorMessage.jsx';
import Field from './Field.jsx';

const EMPTY = { message: '', author: '' };

/** Time since the report, so the pace of the response is easy to follow. */
function offset(entry, incident) {
  const ms = new Date(entry.createdAt) - new Date(incident.createdAt);
  return ms < 60_000 ? '0m' : `+${formatDuration(ms)}`;
}

export default function Timeline({ incident, onChange }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onChange(await addNote(incident._id, form));
      setForm({ ...EMPTY, author: form.author });
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>Timeline</h2>
      <ol className="timeline">
        {incident.timeline.map((entry) => (
          <li key={entry._id} className={`entry entry-${entry.type}`}>
            <span className="offset">{offset(entry, incident)}</span>
            <p>{entry.message}</p>
            <p className="muted">
              {entry.author && `${entry.author}, `}
              <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
            </p>
          </li>
        ))}
      </ol>
      <form className="note-form" onSubmit={handleSubmit} noValidate>
        <ErrorMessage error={error} />
        <Field as="textarea" rows="2" label="Add a note" name="message" maxLength="1000" value={form.message} onChange={update} error={error?.fields?.message} />
        <Field label="Your name" optional name="author" maxLength="60" value={form.author} onChange={update} error={error?.fields?.author} />
        <button className="button" disabled={saving}>{saving ? 'Saving…' : 'Add note'}</button>
      </form>
    </section>
  );
}
