export default function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert" role="alert">
      <span>{error.message}</span>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}
