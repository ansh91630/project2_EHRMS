const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connect to MongoDB using MONGO_URI, or fall back to an in-memory MongoDB server
 * when USE_IN_MEMORY_DB=true (useful for local demos/tests without mongod installed).
 */
async function connectDB() {
  const useMemory = process.env.USE_IN_MEMORY_DB === 'true';

  if (useMemory) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    console.log(`MongoDB connected (in-memory): ${uri}`);
    return uri;
  }

  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hrms_db';
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${uri}`);
  return uri;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
