/**
 * Migration Script
 * -----------------
 * Adds adminScope to existing admin users
 *
 * Rules:
 * - Admin with no branches  => GLOBAL
 * - Admin with branches     => BRANCH
 * - Non-admin users ignored
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function migrateAdminScope() {
  try {
    console.log('🔄 Starting adminScope migration...');

    const admins = await User.find({
      role: 'admin',
      $or: [
        { adminScope: { $exists: false } },
        { adminScope: null }
      ]
    }).select('_id branches adminScope');

    console.log(`👀 Found ${admins.length} admin(s) without adminScope`);

    let updated = 0;

    for (const admin of admins) {
      const hasBranches =
        Array.isArray(admin.branches) && admin.branches.length > 0;

      admin.adminScope = {
        type: hasBranches ? 'BRANCH' : 'GLOBAL',
        branches: hasBranches ? admin.branches : []
      };

      await admin.save();
      updated++;

      console.log(
        `✅ Updated admin ${admin._id} → ${admin.adminScope.type}`
      );
    }

    console.log(`🎉 Migration finished. Updated ${updated} admin(s).`);
    process.exit(0);

  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
}

// 🔌 Connect & run
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('🟢 MongoDB connected');
    return migrateAdminScope();
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });
