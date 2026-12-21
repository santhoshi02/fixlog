export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
export const STATUSES = ['open', 'investigating', 'resolved'];

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDuration(ms) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return 'under 1m';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  return hours % 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours / 24}d`;
}

/** A running clock, e.g. 0:50:12 or 1d 2:00:05. */
export function formatClock(ms) {
  // A browser clock slightly behind the server must not show negative time.
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  const days = Math.floor(seconds / 86_400);
  const clock = `${Math.floor((seconds % 86_400) / 3600)}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return days ? `${days}d ${clock}` : clock;
}
