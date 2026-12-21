// Runs the API against a temporary in-memory MongoDB with sample data.
// Nothing is saved: all data is lost when the process stops.
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { insertSampleData } from './sampleData.js';

const mongo = await MongoMemoryServer.create();
await connectDb(mongo.getUri('fixlog-demo'));
await insertSampleData();

createApp().listen(env.port, (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`FixLog demo API on http://localhost:${env.port} (temporary data)`);
});
