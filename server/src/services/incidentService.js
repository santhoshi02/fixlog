import { Incident, STATUSES, TRANSITIONS } from '../models/Incident.js';
import { ApiError } from '../utils/ApiError.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const notFound = () => new ApiError(404, 'Incident not found');

export async function listIncidents({ status, severity, search, page, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { service: pattern }, { assignee: pattern }];
  }

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getStats() {
  const [byStatus, unresolvedCritical, [resolution]] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.countDocuments({ severity: 'critical', status: { $ne: 'resolved' } }),
    Incident.aggregate([
      { $match: { status: 'resolved' } },
      { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
    ]),
  ]);

  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const { _id, count } of byStatus) counts[_id] = count;

  return { counts, unresolvedCritical, avgResolutionMs: resolution?.avgMs ?? null };
}

export async function getIncident(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw notFound();
  return incident;
}

export function createIncident(data) {
  return Incident.create({ ...data, timeline: [{ type: 'created', message: 'Incident reported' }] });
}

export async function updateIncident(id, changes) {
  const incident = await getIncident(id);

  // Severity and assignee affect who responds, so changes to them are logged.
  for (const field of ['severity', 'assignee']) {
    if (changes[field] !== undefined && changes[field] !== incident[field]) {
      incident.timeline.push({
        type: 'edit',
        message: `Changed ${field} from ${incident[field] || 'unassigned'} to ${changes[field] || 'unassigned'}`,
      });
    }
  }

  incident.set(changes);
  return incident.save();
}

export async function changeStatus(id, { status: next, rootCause, resolution }) {
  const { status: current } = await getIncident(id);
  if (!TRANSITIONS[current].includes(next)) {
    throw new ApiError(409, `Cannot move an incident from ${current} to ${next}`);
  }

  const resolving = next === 'resolved';
  const reopening = current === 'resolved';
  let message = `Status changed from ${current} to ${next}`;
  if (resolving) message = `Resolved. Root cause: ${rootCause}. Fix: ${resolution}`;
  if (reopening) message = 'Incident reopened';

  // Matching on the current status makes the change atomic: if someone else
  // moved the incident since we read it, nothing matches and we return 409.
  const updated = await Incident.findOneAndUpdate(
    { _id: id, status: current },
    {
      $set: {
        status: next,
        rootCause: resolving ? rootCause : '',
        resolution: resolving ? resolution : '',
        resolvedAt: resolving ? new Date() : null,
      },
      $push: { timeline: { type: 'status', message } },
    },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'This incident was just changed by someone else. Reload and try again.');
  return updated;
}

export async function addNote(id, { message, author = '' }) {
  const incident = await Incident.findByIdAndUpdate(
    id,
    { $push: { timeline: { type: 'note', message, author } } },
    { returnDocument: 'after' },
  );
  if (!incident) throw notFound();
  return incident;
}

export async function deleteIncident(id) {
  const incident = await Incident.findByIdAndDelete(id);
  if (!incident) throw notFound();
}
