const BASE = '/api/incidents';

/** Carries the API's message plus per-field messages, keyed by field name. */
export class RequestError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.fields = Object.fromEntries(details.map((d) => [d.field, d.message]));
  }
}

async function request(path = '', { body, ...options } = {}) {
  let response;
  try {
    response = await fetch(BASE + path, {
      ...options,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new RequestError('Cannot reach the server. Check that it is running.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new RequestError(
      data?.error?.message ?? 'The server is not responding correctly. Try again shortly.',
      response.status,
      data?.error?.details,
    );
  }
  return data;
}

export const listIncidents = (params, signal) => request(`?${new URLSearchParams(params)}`, { signal });
export const getStats = (signal) => request('/stats', { signal });
export const getIncident = (id, signal) => request(`/${id}`, { signal });
export const createIncident = (body) => request('', { method: 'POST', body });
export const updateIncident = (id, body) => request(`/${id}`, { method: 'PATCH', body });
export const changeStatus = (id, body) => request(`/${id}/status`, { method: 'POST', body });
export const addNote = (id, body) => request(`/${id}/notes`, { method: 'POST', body });
export const deleteIncident = (id) => request(`/${id}`, { method: 'DELETE' });
