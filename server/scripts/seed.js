import { connectDb, disconnectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Incident } from '../src/models/Incident.js';
import { insertSampleData } from './sampleData.js';

try {
  await connectDb(env.mongoUri);
  // Never mix sample data into a database that is already in use.
  if ((await Incident.countDocuments()) > 0) {
    console.log('The database already has incidents, so no sample data was added.');
  } else {
    console.log(`Added ${await insertSampleData()} sample incidents.`);
  }
} catch (err) {
  console.error(`Seeding failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
