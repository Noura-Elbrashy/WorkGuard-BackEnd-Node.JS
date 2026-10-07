
//helpers/getEffectiveAttendancePolicy

// 🚨 POLICY RESOLUTION RULE:
// - Multi-branch users DO NOT use branch policies
// - Priority order:
//   User > Role > Global
// - Branch policies apply ONLY for single-branch users

const mongoose = require('mongoose');
const AttendancePolicy = require('../models/AttendancePolicy');
const { normalizeDay, resolveTimezone ,isValidTimezone, getDayBoundaries} = require('./normalizeDay'); // ✅
const User   = require('../models/User');
const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant'); // ✅ جديد

const policyCache = new Map();
const POLICY_TTL  = 30 * 60 * 1000;


// formatDateKey(date, timezone),
//     timezone || 'UTC' 

function formatDateKey(date, timezone = 'UTC') {
  return normalizeDay(date, timezone).toISOString().slice(0, 10);
}

function makePolicyKey({ tenantId, userId, role, branchId, date, timezone }) {
  const tz = timezone || 'UTC';

  return [
    tenantId  || 'NO_TENANT',
    userId    || 'ALL',
    role      || 'NO_ROLE',
    branchId  || 'NO_BRANCH',
    formatDateKey(date, tz),
    tz
  ].join('|');
}

async function getEffectiveAttendancePolicy({
  tenantId,
  userId,
  role,
  branchId,
  date = new Date(),
   timezone
  
}) {
   let tz = timezone;
  let tenant = null;
  let branch = null;


const validBranchId =
  branchId && mongoose.Types.ObjectId.isValid(branchId)
    ? branchId
    : null;

if (!tz || !isValidTimezone(tz)) {
  [tenant, branch] = await Promise.all([
    tenantId
      ? Tenant.findById(tenantId).select('timezone').lean()
      : null,

    validBranchId
      ? Branch.findOne({
          _id: validBranchId,
          ...(tenantId ? { tenantId } : {}),
        }).select('timezone').lean()
      : null,
  ]);
}
  // ✅ normalize باستخدام tz
  //date = normalizeDay(date, tz);
// console.log("🚨 BEFORE BRANCH QUERY", {
//   branchId,
//   type: typeof branchId
// });

  const { summaryDate } = getDayBoundaries(date, tz);
date = summaryDate;


  // Cache check
  //const cacheKey = makePolicyKey({ tenantId, userId, role, branchId, date });

  const cacheKey = makePolicyKey({ tenantId, userId, role, branchId, date, timezone: tz });

  const cached   = policyCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  // Multi-branch check
  const user = userId
    ? await User.findOne({ _id: userId, ...(tenantId ? { tenantId } : {}) }).lean()
    : null;

  const isMultiBranch = user
    ? Array.isArray(user.branches) && user.branches.length > 1
    : false;

  // Scope conditions
  const scopeConditions = [{ scope: 'global' }];
  // if (!isMultiBranch && branchId)
  //   //if (branchId)
  //   scopeConditions.push({ scope: 'branch', scopeId: branchId });

  if (!isMultiBranch && validBranchId)
  scopeConditions.push({ scope: 'branch', scopeId: validBranchId });

  if (role)
    scopeConditions.push({ scope: 'role', role });
  if (userId)
    scopeConditions.push({ scope: 'user', scopeId: userId });
// console.log('POLICY INPUT:', { branchId });
  const query = {
    active: true,
    $and: [
      { $or: scopeConditions },
      { effectiveFrom: { $lte: date } },
      { $or: [{ effectiveTo: null }, { effectiveTo: { $gte: date } }] },
    ],
  };
  if (tenantId) query.tenantId = tenantId;

  const policies = await AttendancePolicy.find(query).lean();

  const priority = { global: 1, branch: 2, role: 3, user: 4 };
  policies.sort((a, b) => {
    const diff = (priority[a.scope] || 0) - (priority[b.scope] || 0);
    if (diff === 0 && a.version && b.version) return a.version - b.version;
    return diff;
  });

  const winningPolicy = policies.at(-1) || null;


  const result = {
    grace:   { lateMinutes: 0, earlyLeaveMinutes: 0 ,gapMinutes: 0 },
    rates:   { latePerMinute: 0, earlyLeavePerMinute: 0, transitPerMinute: 0, gapPerMinute: 0 },
    absence: { deductSalary: true, dayRate: 1, paid: false },
  };

  if (winningPolicy?.grace)   Object.assign(result.grace,   winningPolicy.grace);
  if (winningPolicy?.rates)   Object.assign(result.rates,   winningPolicy.rates);
  if (winningPolicy?.absence) Object.assign(result.absence, winningPolicy.absence);

  // Resolve scope name
  let scopeName = null;
  if (winningPolicy) {
    if (winningPolicy.scope === 'branch' && winningPolicy.scopeId) {
      const branchDoc = await Branch.findOne({
        _id: winningPolicy.scopeId,
        ...(tenantId ? { tenantId } : {}),
      }).select('name').lean();
      scopeName = branchDoc?.name || null;
    }
    if (winningPolicy.scope === 'role')   scopeName = winningPolicy.role;
    if (winningPolicy.scope === 'user') {
      const userDoc = await User.findOne({
        _id: winningPolicy.scopeId,
        ...(tenantId ? { tenantId } : {}),
      }).select('name').lean();
      scopeName = userDoc?.name || null;
    }
    if (winningPolicy.scope === 'global') scopeName = 'Global Policy';
  }

  result.policyId            = winningPolicy?._id     || null;
  result.scope               = winningPolicy?.scope   || 'default';
  result.scopeId             = winningPolicy?.scopeId || null;
  result.role                = winningPolicy?.role    || null;
  result.version             = winningPolicy?.version || 1;
 result.timezone = winningPolicy?.timezone || tz;              
  result.dailySalarySnapshot = null;
  result.capturedAt   = new Date();
 // result.capturedAt = normalizeDay(new Date(), tz);

  result.scopeName           = scopeName;
result.name = winningPolicy?.name || null;
result.effectiveFrom = winningPolicy?.effectiveFrom || null;
result.effectiveTo = winningPolicy?.effectiveTo || null;

  policyCache.set(cacheKey, { data: result, expiresAt: Date.now() + POLICY_TTL });
  return result;
}

module.exports = {
  getEffectiveAttendancePolicy,
  clearPolicyCache: () => policyCache.clear(),
};