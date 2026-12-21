import mongoose from 'mongoose';

export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
export const STATUSES = ['open', 'investigating', 'resolved'];

/** The statuses each status may move to. Resolved -> investigating is a reopen. */
export const TRANSITIONS = {
  open: ['investigating'],
  investigating: ['resolved'],
  resolved: ['investigating'],
};

const timelineEntrySchema = new mongoose.Schema({
  type: { type: String, enum: ['created', 'status', 'edit', 'note'], required: true },
  message: { type: String, required: true },
  author: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    service: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: '', maxlength: 2000 },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    assignee: { type: String, default: '', maxlength: 60 },
    rootCause: { type: String, default: '' },
    resolution: { type: String, default: '' },
    resolvedAt: { type: Date, default: null },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true },
);

// Supports the default list view: filter by status, newest first.
incidentSchema.index({ status: 1, createdAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
