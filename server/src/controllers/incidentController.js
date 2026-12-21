import * as incidents from '../services/incidentService.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch here.

export async function list(req, res) {
  res.json(await incidents.listIncidents(req.valid.query));
}

export async function stats(_req, res) {
  res.json(await incidents.getStats());
}

export async function get(req, res) {
  res.json(await incidents.getIncident(req.valid.params.id));
}

export async function create(req, res) {
  res.status(201).json(await incidents.createIncident(req.valid.body));
}

export async function update(req, res) {
  res.json(await incidents.updateIncident(req.valid.params.id, req.valid.body));
}

export async function changeStatus(req, res) {
  res.json(await incidents.changeStatus(req.valid.params.id, req.valid.body));
}

export async function addNote(req, res) {
  res.status(201).json(await incidents.addNote(req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await incidents.deleteIncident(req.valid.params.id);
  res.status(204).end();
}
