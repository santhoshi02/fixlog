import mongoose from 'mongoose';

export async function connectDb(uri) {
  // Fail after 5s rather than the 30s default when MongoDB is not running.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
