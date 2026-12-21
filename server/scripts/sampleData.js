import { Incident } from '../src/models/Incident.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const samples = [
  {
    title: 'Checkout requests timing out',
    service: 'payments-api',
    severity: 'critical',
    status: 'investigating',
    assignee: 'Priya',
    description: 'About 20% of checkout calls return 504 after the 14:00 deploy.',
    age: 50 * MINUTE,
    notes: [{ after: 12 * MINUTE, author: 'Priya', message: 'Connection pool is saturated. Comparing with the previous release.' }],
  },
  {
    title: 'Nightly backup job did not run',
    service: 'postgres-backup',
    severity: 'high',
    status: 'open',
    description: 'No backup file for last night in the storage bucket.',
    age: 5 * HOUR,
  },
  {
    title: 'Staging TLS certificate expires this week',
    service: 'ingress',
    severity: 'medium',
    status: 'open',
    assignee: 'Rahul',
    age: 26 * HOUR,
  },
  {
    title: 'Worker pods restarting repeatedly',
    service: 'email-worker',
    severity: 'high',
    status: 'resolved',
    assignee: 'Meera',
    description: 'Pods killed with OOMKilled every few minutes.',
    age: 72 * HOUR,
    resolvedAfter: 3 * HOUR,
    rootCause: 'Attachments were loaded fully into memory',
    resolution: 'Switched to streaming uploads',
  },
  {
    title: 'Dashboard images load slowly',
    service: 'web-frontend',
    severity: 'low',
    status: 'resolved',
    assignee: 'Rahul',
    age: 120 * HOUR,
    resolvedAfter: 6 * HOUR,
    rootCause: 'CDN caching was disabled for the images path',
    resolution: 'Restored the cache rule',
  },
];

function toDocument({ age, resolvedAfter, notes = [], ...fields }) {
  const start = Date.now() - age;
  const at = (offset) => new Date(start + offset);
  const timeline = [{ type: 'created', message: 'Incident reported', createdAt: at(0) }];

  if (fields.status !== 'open') {
    timeline.push({ type: 'status', message: 'Status changed from open to investigating', createdAt: at(5 * MINUTE) });
  }
  for (const { after, ...note } of notes) {
    timeline.push({ type: 'note', ...note, createdAt: at(after) });
  }
  if (resolvedAfter) {
    timeline.push({
      type: 'status',
      message: `Resolved. Root cause: ${fields.rootCause}. Fix: ${fields.resolution}`,
      createdAt: at(resolvedAfter),
    });
  }

  return { ...fields, createdAt: at(0), resolvedAt: resolvedAfter ? at(resolvedAfter) : null, timeline };
}

export async function insertSampleData() {
  const created = await Incident.create(samples.map(toDocument));
  return created.length;
}
