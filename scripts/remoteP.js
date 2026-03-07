/**
 * fix-index.js
 * ─────────────────────────────────────
 * شغّلي هذا الـ script مرة واحدة فقط لحذف الـ index القديم
 * وإنشاء الـ index الصح بـ partialFilterExpression
 *
 * تشغيل: node fix-index.js
 */
require('dotenv').config();
const mongoose = require('mongoose');

// ← غيري الـ connection string لديكِ
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/clinicApp';

async function fixIndex() {
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const collection = mongoose.connection.collection('remotepermissions');

  // 1️⃣ اعرضي كل الـ indexes الموجودة
  const indexes = await collection.indexes();
  console.log('\n📋 Current indexes:');
  indexes.forEach(idx => console.log(' -', JSON.stringify(idx)));

  // 2️⃣ احذفي الـ index القديم (بدون partialFilterExpression)
  try {
    await collection.dropIndex('user_1_branch_1_date_1');
    console.log('\n🗑️  Dropped old index: user_1_branch_1_date_1');
  } catch (e) {
    // لو مش موجود — مش مشكلة
    console.log('\n⚠️  Old index not found or already dropped:', e.message);
  }

  // 3️⃣ أنشئي الـ index الصح مع partialFilterExpression
  await collection.createIndex(
    { user: 1, branch: 1, date: 1 },
    {
      unique: true,
      partialFilterExpression: { isActive: true },
      name: 'user_1_branch_1_date_1_active'
    }
  );
  console.log('✅ Created new partial unique index: user_1_branch_1_date_1_active');

  // 4️⃣ تأكيد
  const newIndexes = await collection.indexes();
  console.log('\n📋 Updated indexes:');
  newIndexes.forEach(idx => console.log(' -', idx.name, idx.partialFilterExpression ? '(partial)' : ''));

  await mongoose.disconnect();
  console.log('\n✅ Done — disconnect');
}

fixIndex().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});