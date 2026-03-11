// scripts/attendanceIndexes.js
// ════════════════════════════════════════════════════════════════
//  شغّليه مرة واحدة بس:  node scripts/attendanceIndexes.js
//  أو حطّي الـ index definitions جوا الـ Schema نفسه
// ════════════════════════════════════════════════════════════════
// scripts/attendanceIndexes.js
// ════════════════════════════════════════════════════════════════
//  Run once:
//  node scripts/attendanceIndexes.js
//
//  Safe script:
//  ✔ لا ينهار لو الـ index موجودة
//  ✔ يتخطى الموجود ويكمل الباقي
// ════════════════════════════════════════════════════════════════

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

async function safeIndex(collection, keys, options) {
  try {
    await collection.createIndex(keys, options);
    console.log('✅', options.name);
  } catch (err) {
    if (err.codeName === 'IndexOptionsConflict') {
      console.log('⚠️ already exists:', options.name);
    } else {
      console.error('❌ error creating', options.name, err.message);
    }
  }
}

async function createIndexes() {

  const uri =
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    process.env.DB_URI;

  if (!uri) {
    throw new Error('MongoDB URI not found in .env');
  }

  await mongoose.connect(uri);
  console.log('Connected ✅');

  const db = mongoose.connection.db;

  // ─────────────────────────────────────────────────────────────
  // DailyAttendanceSummary
  // ─────────────────────────────────────────────────────────────
  const das = db.collection('dailyattendancesummaries');

  await safeIndex(
    das,
    { user: 1, date: -1 },
    { background: true, name: 'user_date' }
  );

  await safeIndex(
    das,
    { user: 1, date: -1, decisionType: 1 },
    { background: true, name: 'user_date_decisionType' }
  );

  await safeIndex(
    das,
    { branch: 1, date: -1 },
    { background: true, name: 'branch_date' }
  );

  await safeIndex(
    das,
    { 'branchesVisited.branch': 1, date: -1 },
    { background: true, name: 'branchesVisited_date' }
  );

  await safeIndex(
    das,
    { decisionType: 1, date: -1 },
    { background: true, name: 'decisionType_date' }
  );

  // ─────────────────────────────────────────────────────────────
  // Attendance (raw)
  // ─────────────────────────────────────────────────────────────
  const att = db.collection('attendances');

  await safeIndex(
    att,
    { user: 1, checkInTime: -1 },
    { background: true, name: 'user_checkInTime' }
  );

  await safeIndex(
    att,
    { user: 1, branch: 1, checkInTime: -1 },
    { background: true, name: 'user_branch_checkInTime' }
  );

  await safeIndex(
    att,
    { branch: 1, checkInTime: -1 },
    { background: true, name: 'branch_checkInTime' }
  );

  // ─────────────────────────────────────────────────────────────
  // Users
  // ─────────────────────────────────────────────────────────────
  const users = db.collection('users');

  await safeIndex(
    users,
    { branches: 1 },
    { background: true, name: 'users_branches' }
  );

  await safeIndex(
    users,
    { name: 1 },
    { background: true, name: 'users_name' }
  );

  console.log('\n🎉 All indexes processed successfully');

  await mongoose.disconnect();
  process.exit(0);
}

createIndexes().catch(err => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});