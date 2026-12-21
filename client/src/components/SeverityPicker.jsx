import { capitalize, SEVERITIES } from '../utils/format.js';

const HINTS = {
  critical: 'People cannot work or pay',
  high: 'A main feature is broken',
  medium: 'Slower or harder, but usable',
  low: 'Minor or cosmetic',
};

export default function SeverityPicker({ name, value, error, onChange }) {
  return (
    <fieldset className="field severity-picker">
      <legend>Severity</legend>
      <div>
        {SEVERITIES.map((severity) => (
          <label key={severity} className={`choice choice-${severity}`}>
            <input type="radio" name={name} value={severity} checked={value === severity} onChange={onChange} />
            <span><strong>{capitalize(severity)}</strong> <small>{HINTS[severity]}</small></span>
          </label>
        ))}
      </div>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}
