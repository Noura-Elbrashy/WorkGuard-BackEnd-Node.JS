// migrations/migrate-add-transitThreshold.js
const mongoose = require('mongoose');
const Branch = require('./models/Branch'); // تأكدي المسار من مكان الملف
require('dotenv').config();

const MONGO = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/yourdb';
const DEFAULT_MINUTES = Number(process.env.DEFAULT_TRANSIT_THRESHOLD_MINUTES || 60);

async function run() {
  console.log('Connecting to', MONGO);
  await mongoose.connect(MONGO);

  try {
    const missingCount = await Branch.countDocuments({ transitThresholdMinutes: { $exists: false } });
    const nullCount = await Branch.countDocuments({ transitThresholdMinutes: null });
    console.log('Before update: missing:', missingCount, 'null:', nullCount);

    const res = await Branch.updateMany(
      { $or: [{ transitThresholdMinutes: { $exists: false } }, { transitThresholdMinutes: null }] },
      { $set: { transitThresholdMinutes: DEFAULT_MINUTES } }
    );

    // Depending on driver version, res.modifiedCount or res.nModified
    const modified = res.modifiedCount ?? res.nModified ?? 0;
    console.log('migration result:', modified, 'branches updated to default', DEFAULT_MINUTES);

    const afterMissing = await Branch.countDocuments({ transitThresholdMinutes: { $exists: false } });
    const afterNull = await Branch.countDocuments({ transitThresholdMinutes: null });
    console.log('After update: missing:', afterMissing, 'null:', afterNull);

  } catch (err) {
    console.error('migration failed', err);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

run();
