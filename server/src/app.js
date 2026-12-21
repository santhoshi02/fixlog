import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import incidentRoutes from './routes/incidentRoutes.js';

const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

/** Builds the app without listening, so tests can use it directly. */
export function createApp() {
  const app = express();
  // Helmet's default CSP upgrades asset requests to HTTPS, which would leave a
  // blank page when the app is served over plain HTTP, e.g. on a local network.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    if (connected) {
      return res.json({ status: 'ok', database: 'connected' });
    }
    return res.status(503).json({ status: 'error', database: 'disconnected' });
  });
  app.use('/api/incidents', incidentRoutes);
  app.use('/api', notFound);

  // After `npm run build`, one process serves both the API and the React app.
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
