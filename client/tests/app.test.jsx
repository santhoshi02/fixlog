import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';
import { formatClock, formatDuration } from '../src/utils/format.js';

const incident = {
  _id: '507f1f77bcf86cd799439011',
  title: 'Checkout is failing',
  service: 'payments',
  severity: 'high',
  status: 'investigating',
  assignee: '',
  description: '',
  rootCause: '',
  resolution: '',
  createdAt: '2026-01-01T00:00:00Z',
  resolvedAt: null,
  timeline: [{ _id: 't1', type: 'created', message: 'Incident reported', author: '', createdAt: '2026-01-01T00:00:00Z' }],
};
const stats = { counts: { open: 0, investigating: 1, resolved: 0 }, unresolvedCritical: 0, avgResolutionMs: null };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
/** Replaces fetch with a handler that receives (url, options). */
const mockApi = (handler) => vi.stubGlobal('fetch', vi.fn(async (url, options) => handler(url, options)));
const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('incident list', () => {
  it('shows incidents and filters them by severity', async () => {
    mockApi((url) => json(url.endsWith('/stats') ? stats : { items: [incident], total: 1, page: 1, pages: 1 }));
    open('/');
    expect(await screen.findByRole('link', { name: incident.title })).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Severity'), 'high');
    await vi.waitFor(() => expect(fetch.mock.calls.some(([url]) => url.includes('severity=high'))).toBe(true));
  });

  it('filters by status tab and hides overall counts once the list is narrowed', async () => {
    mockApi((url) => json(url.endsWith('/stats') ? stats : { items: [incident], total: 1, page: 1, pages: 1 }));
    open('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Investigating 1' }));
    await vi.waitFor(() => expect(fetch.mock.calls.at(-1)[0]).toContain('status=investigating'));
    await userEvent.selectOptions(screen.getByLabelText('Severity'), 'high');
    expect(screen.getByRole('button', { name: 'Investigating' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('leads with unresolved critical incidents', async () => {
    mockApi((url) => json(url.endsWith('/stats') ? { ...stats, unresolvedCritical: 1 } : { items: [], total: 0, page: 1, pages: 1 }));
    open('/');
    expect(await screen.findByRole('heading', { name: '1 critical incident needs fixing' })).toBeTruthy();
  });

  it('keeps a filter that is changed while a search is still pending', async () => {
    mockApi((url) => json(url.endsWith('/stats') ? stats : { items: [incident], total: 1, page: 1, pages: 1 }));
    open('/');
    await userEvent.type(screen.getByLabelText('Search incidents'), 'api');
    await userEvent.selectOptions(screen.getByLabelText('Severity'), 'high');
    await vi.waitFor(() => {
      const url = fetch.mock.calls.at(-1)[0];
      expect(url).toContain('search=api');
      expect(url).toContain('severity=high');
    });
  });

  it('keeps a trailing space when typing pauses mid-search', async () => {
    mockApi((url) => json(url.endsWith('/stats') ? stats : { items: [incident], total: 1, page: 1, pages: 1 }));
    open('/');
    const box = screen.getByLabelText('Search incidents');
    await userEvent.type(box, 'payments ');
    await vi.waitFor(() => expect(fetch.mock.calls.at(-1)[0]).toContain('search=payments'));
    await userEvent.type(box, 'api');
    expect(box.value).toBe('payments api');
  });

  it('offers the last page when the page number is too high', async () => {
    mockApi((url) => {
      if (url.endsWith('/stats')) return json(stats);
      const past = url.includes('page=5');
      return json({ items: past ? [] : [incident], total: 11, page: past ? 5 : 2, pages: 2 });
    });
    open('/?page=5');
    await userEvent.click(await screen.findByRole('button', { name: 'Go to the last page' }));
    expect(await screen.findByText('Page 2 of 2')).toBeTruthy();
    expect(fetch.mock.calls.at(-1)[0]).toContain('page=2');
  });

  it('shows an error and recovers on retry', async () => {
    let online = false;
    mockApi((url) => {
      if (!online) throw new TypeError('Failed to fetch');
      return json(url.endsWith('/stats') ? stats : { items: [], total: 0, page: 1, pages: 1 });
    });
    open('/');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Cannot reach the server/);
    online = true;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No incidents yet')).toBeTruthy();
  });
});

describe('incident form', () => {
  it('shows server validation next to the field and keeps the input', async () => {
    mockApi(() => json({ error: { message: 'Validation failed', details: [{ field: 'service', message: 'Service is required' }] } }, 400));
    open('/incidents/new');
    await userEvent.type(screen.getByLabelText('What is broken?'), 'Login is down');
    await userEvent.click(screen.getByRole('button', { name: 'Report incident' }));
    expect(await screen.findByText('Service is required')).toBeTruthy();
    expect(screen.getByLabelText('What is broken?').value).toBe('Login is down');
  });
});

describe('choosing a severity', () => {
  it('sends the chosen severity', async () => {
    mockApi(() => json(incident));
    open('/incidents/new');
    await userEvent.click(screen.getByRole('radio', { name: /Critical/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Report incident' }));
    expect(await screen.findByText('Timeline')).toBeTruthy();
    const post = fetch.mock.calls.find(([, options]) => options.method === 'POST');
    expect(JSON.parse(post[1].body).severity).toBe('critical');
  });
});

describe('editing an incident', () => {
  const patches = () => fetch.mock.calls.filter(([, options]) => options.method === 'PATCH');

  it('sends only the fields that were changed', async () => {
    mockApi(() => json(incident));
    open(`/incidents/${incident._id}/edit`);
    await userEvent.type(await screen.findByLabelText('What is broken?'), ' again');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Timeline')).toBeTruthy();
    expect(patches().map(([, options]) => JSON.parse(options.body))).toEqual([{ title: 'Checkout is failing again' }]);
  });

  it('returns to the incident without saving when nothing changed', async () => {
    mockApi(() => json(incident));
    open(`/incidents/${incident._id}/edit`);
    await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Timeline')).toBeTruthy();
    expect(patches()).toEqual([]);
  });
});

describe('incident detail', () => {
  it('resolves an incident with a root cause and fix', async () => {
    const fix = { status: 'resolved', rootCause: 'Bad config', resolution: 'Rolled back' };
    mockApi((_url, options) =>
      json(options.method === 'POST' ? { ...incident, ...JSON.parse(options.body), resolvedAt: '2026-01-01T02:00:00Z' } : incident),
    );
    open(`/incidents/${incident._id}`);
    expect(await screen.findByRole('timer')).toBeTruthy();
    await userEvent.type(await screen.findByLabelText('Root cause'), fix.rootCause);
    await userEvent.type(screen.getByLabelText('What fixed it'), fix.resolution);
    await userEvent.click(screen.getByRole('button', { name: 'Mark as resolved' }));
    expect(await screen.findByRole('button', { name: 'Reopen incident' })).toBeTruthy();
    expect(screen.getByText('2h')).toBeTruthy();
    expect(screen.getByText(/Nice work/)).toBeTruthy();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual(fix);
  });
});

describe('adding a note', () => {
  it('adds a note and shows it in the timeline', async () => {
    const note = { message: 'Checking logs', author: 'Asha' };
    mockApi((_url, options) => {
      if (options.method !== 'POST') return json(incident);
      // The API answers with the whole incident, including the new entry.
      const entry = { ...JSON.parse(options.body), _id: 'n1', type: 'note', createdAt: '2026-01-01T02:00:00Z' };
      return json({ ...incident, timeline: [...incident.timeline, entry] }, 201);
    });
    open(`/incidents/${incident._id}`);
    await userEvent.type(await screen.findByLabelText('Add a note'), note.message);
    await userEvent.type(screen.getByLabelText(/Your name/), note.author);
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(await screen.findByText(note.message, { selector: '.entry p' })).toBeTruthy();
    expect(screen.getByText(/^Asha,/)).toBeTruthy();
    const [url, options] = fetch.mock.calls.at(-1);
    expect(url).toBe(`/api/incidents/${incident._id}/notes`);
    expect(JSON.parse(options.body)).toEqual(note);
  });
});

describe('deleting an incident', () => {
  const deletes = () => fetch.mock.calls.filter(([, options]) => options.method === 'DELETE').map(([url]) => url);
  const mockDelete = () =>
    mockApi((url, options) => {
      if (options.method === 'DELETE') return new Response(null, { status: 204 });
      if (url.endsWith('/stats')) return json(stats);
      return json(url.endsWith(incident._id) ? incident : { items: [], total: 0, page: 1, pages: 1 });
    });

  it('deletes the incident and returns to the list when the user confirms', async () => {
    mockDelete();
    vi.stubGlobal('confirm', vi.fn(() => true));
    open(`/incidents/${incident._id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('No incidents yet')).toBeTruthy();
    expect(deletes()).toEqual([`/api/incidents/${incident._id}`]);
  });

  it('keeps the incident when the user cancels', async () => {
    mockDelete();
    vi.stubGlobal('confirm', vi.fn(() => false));
    open(`/incidents/${incident._id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(deletes()).toEqual([]);
    expect(screen.getByRole('heading', { name: incident.title })).toBeTruthy();
  });
});

describe('formatDuration', () => {
  it.each([[10_000, 'under 1m'], [45 * 60_000, '45m'], [90 * 60_000, '1h 30m'], [26 * 3_600_000, '1d 2h'], [48 * 3_600_000, '2d']])(
    'formats %i ms as %s',
    (ms, text) => expect(formatDuration(ms)).toBe(text),
  );
});

describe('formatClock', () => {
  it.each([[-5000, '0:00:00'], [3_012_000, '0:50:12'], [93_605_000, '1d 2:00:05']])(
    'formats %i ms as %s',
    (ms, text) => expect(formatClock(ms)).toBe(text),
  );
});
