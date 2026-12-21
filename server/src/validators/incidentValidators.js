import { z } from 'zod';
import { SEVERITIES, STATUSES } from '../models/Incident.js';

const requiredText = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const optionalText = (label, max) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`).optional();

const severity = z.enum(SEVERITIES, { error: `Severity must be one of: ${SEVERITIES.join(', ')}` });
const status = z.enum(STATUSES, { error: `Status must be one of: ${STATUSES.join(', ')}` });

export const idParams = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid incident id'),
});

// strictObject rejects unknown keys, so clients cannot set status, resolvedAt
// or timeline directly and bypass the workflow rules.
export const createBody = z.strictObject({
  title: requiredText('Title', 5, 120),
  service: requiredText('Service', 1, 60),
  severity,
  description: optionalText('Description', 2000),
  assignee: optionalText('Assignee', 60),
});

export const updateBody = createBody
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export const statusBody = z
  .strictObject({
    status,
    rootCause: optionalText('Root cause', 1000),
    resolution: optionalText('Resolution', 1000),
  })
  .superRefine((body, ctx) => {
    if (body.status !== 'resolved') return;
    if (!body.rootCause) {
      ctx.addIssue({ code: 'custom', path: ['rootCause'], message: 'Root cause is required to resolve' });
    }
    if (!body.resolution) {
      ctx.addIssue({ code: 'custom', path: ['resolution'], message: 'Resolution is required to resolve' });
    }
  });

export const noteBody = z.strictObject({
  message: requiredText('Note', 1, 1000),
  author: optionalText('Author', 60),
});

export const listQuery = z.object({
  status: status.optional(),
  severity: severity.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
