import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDb(env.mongoUri);
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  console.error('Start MongoDB, or check MONGODB_URI in server/.env');
  process.exit(1);
}

const server = createApp().listen(env.port, (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`FixLog API listening on http://localhost:${env.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
