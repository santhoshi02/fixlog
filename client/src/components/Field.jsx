import { useId } from 'react';

/** A labelled input, textarea or select with an accessible error message. */
export default function Field({ label, error, optional, as: Control = 'input', ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} {optional && <span className="muted">(optional)</span>}
      </label>
      <Control id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}
