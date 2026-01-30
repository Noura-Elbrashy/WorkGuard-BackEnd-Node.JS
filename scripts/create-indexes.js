require('dotenv').config();
const mongoose = require('mongoose');

async function ensureIndex(collection, keys, options = {}) {
  try {
    await collection.createIndex(keys, options);
    console.log(`✅ Index created on ${collection.collectionName}`, keys);
  } catch (err) {
    if (err.codeName === 'IndexOptionsConflict') {
      console.log(`ℹ️ Index already exists (options conflict)`, keys);
    } else if (err.codeName === 'IndexKeySpecsConflict') {
      console.log(`ℹ️ Index already exists`, keys);
    } else {
      throw err;
    }
  }
}

async function run() {
  if (!process.env.MONGO_URI) {
    throw new Error('❌ MONGO_URI is not defined in .env');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  await ensureIndex(
    db.collection('users'),
    { isActive: 1, branch: 1 }
  );

  // ❗ email index موجود Unique → نسيبه
  await ensureIndex(
    db.collection('users'),
    { name: 1 }
  );

  await ensureIndex(
    db.collection('payrollruns'),
    { 'period.year': 1, status: 1, user: 1 }
  );

  await ensureIndex(
    db.collection('userleaveyears'),
    { user: 1, year: 1 },
    { unique: true }
  );

  await ensureIndex(
    db.collection('logs'),
    { action: 1, 'metadata.year': 1, createdAt: -1 }
  );

  console.log('🚀 All required indexes are ensured');
  process.exit(0);
}

run().catch(err => {
  console.error('❌ Index creation failed:', err.message);
  process.exit(1);
});
