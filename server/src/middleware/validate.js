import { ApiError } from '../utils/ApiError.js';

/**
 * Validates parts of the request against zod schemas, e.g. { params, body }.
 * Parsed values go on req.valid (Express 5 makes req.query read-only).
 */
export const validate = (schemas) => (req, _res, next) => {
  const details = [];
  req.valid = {};

  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (result.success) {
      req.valid[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        details.push({ field: issue.path.join('.'), message: issue.message });
      }
    }
  }

  next(details.length > 0 ? new ApiError(400, 'Validation failed', details) : undefined);
};
