
// //old code:
// // // IF user is multi-branch
// // // → ignore branch policy completely

// // // ELSE
// // // → branch policy allowed

// const AttendancePolicy = require('../models/AttendancePolicy');
// const normalizeDay = require('./normalizeDay');
// async function getEffectiveAttendancePolicy({
//   userId,
//   role,
//   branchId,
//   date = new Date()
// }) {
// // date = new Date(date);
// // date.setUTCHours(0, 0, 0, 0);

// date = normalizeDay(date);


//   const scopeConditions = [
//     { scope: 'global' }
//   ];

//   if (branchId) {
//     scopeConditions.push({
//       scope: 'branch',
//       scopeId: branchId
//     });
//   }

//   if (role) {
//     scopeConditions.push({
//       scope: 'role',
//       role
//     });
//   }

//   if (userId) {
//     scopeConditions.push({
//       scope: 'user',
//       scopeId: userId
//     });
//   }

//   const policies = await AttendancePolicy.find({
//     active: true,
//     $and: [
//       { $or: scopeConditions },
//       { effectiveFrom: { $lte: date } },
//       {
//         $or: [
//           { effectiveTo: null },
//           { effectiveTo: { $gte: date } }
//         ]
//       }
//     ]
//   }).lean();

//   // أولوية
//   const priority = {
//     global: 1,
//     branch: 2,
//     role: 3,
//     user: 4
//   };

//   // policies.sort(
//   //   (a, b) => priority[a.scope] - priority[b.scope]
//   // );
// policies.sort(
//   (a, b) => (priority[a.scope] || 0) - (priority[b.scope] || 0)
// );

// const winningPolicy = policies[policies.length - 1]; // أعلى أولوية

//   // القاعدة الافتراضية
//   const result = {
//     grace: {
//       lateMinutes: 0,
//       earlyLeaveMinutes: 0
//     },
//     rates: {
//       latePerMinute: 0,
//       earlyLeavePerMinute: 0,
//       transitPerMinute: 0
//     },
//     absence: {
      
//       // markDayAbsent: true,
//       // dayRate: 1,
//        deductSalary: true,
//     // deductionType: 'percentage',
//     //  percentage: 100,
//     dayRate: 1,
//     paid: false,
//     }
//   };

//   // override تدريجي
//   // for (const p of policies) {
//   //   if (p.grace) Object.assign(result.grace, p.grace);
//   //   if (p.rates) Object.assign(result.rates, p.rates);
//   //   if (p.absence) Object.assign(result.absence, p.absence);
//   // }
// if (winningPolicy?.grace)
//   Object.assign(result.grace, winningPolicy.grace);

// if (winningPolicy?.rates)
//   Object.assign(result.rates, winningPolicy.rates);

// if (winningPolicy?.absence) {
//   Object.assign(result.absence, winningPolicy.absence);
// }


// result.policyId = winningPolicy?._id || null;
// result.scope = winningPolicy?.scope || 'default';

// result.version = winningPolicy?.version || 1;

//   // result.version = policies
//   // .map(p => p.version || 1)
//   // .sort((a, b) => b - a)[0] || 1;

  
// result.dailySalarySnapshot = null; // payroll يحسبها
// result.capturedAt = new Date();

//   return result;
// }


// module.exports = getEffectiveAttendancePolicy;
//-------------------------------------------


//IF user is multi-branch
// → ignore branch policy completely

// ELSE
// → branch policy allowed

// const AttendancePolicy = require('../models/AttendancePolicy');
// const normalizeDay = require('./normalizeDay');
// const User = require('../models/User');

// async function getEffectiveAttendancePolicy({
//   userId,
//   role,
//   branchId,
//   date = new Date()
// }) {
//   date = normalizeDay(date);

//   const user = await User.findById(userId).lean();

//   // const isMultiBranch =
//   //   Array.isArray(user?.branches) && user.branches.length > 1;

// const isMultiBranch = 
//   (Array.isArray(user.branches) && user.branches.length > 1) ||
//   (user.branch && Array.isArray(user.branches) && user.branches.length > 1);


//   const scopeConditions = [{ scope: 'global' }];

//   // ✅ branch policy ONLY if single-branch
//   if (!isMultiBranch && branchId) {



//     // scopeConditions.push({
//     //   scope: 'branch',
//     //   scopeId: branchId
//     // });

// scopeConditions.push({
//   scope: 'branch',
//   scopeBranch: branchId  // Matches your schema
// });
//   }

//   if (role) {
//     scopeConditions.push({ scope: 'role', role });
//   }

//   if (userId) {
//     scopeConditions.push({
//       scope: 'user',
//       scopeId: userId
//     });
//   }

//   const policies = await AttendancePolicy.find({
//     active: true,
//     $and: [
//       { $or: scopeConditions },
//       { effectiveFrom: { $lte: date } },
//       {
//         $or: [
//           { effectiveTo: null },
//           { effectiveTo: { $gte: date } }
//         ]
//       }
//     ]
//   }).lean();

//   //📊 Log found policies for debugging
//   console.log('🔍 Policy Resolution:', {
//     userId,
//     branchId,
//     isMultiBranch,
//     foundPolicies: policies.map(p => ({
//       scope: p.scope,
//       id: p._id,
//       version: p.version
//     }))
//   });


//   const priority = { global: 1, branch: 2, role: 3, user: 4 };
//   policies.sort((a, b) => (priority[a.scope] || 0) - (priority[b.scope] || 0));

//   const winningPolicy = policies.at(-1);

//   // defaults
//   const result = {
//     grace: { lateMinutes: 0, earlyLeaveMinutes: 0 },
//     rates: { latePerMinute: 0, earlyLeavePerMinute: 0, transitPerMinute: 0 },
//     absence: { deductSalary: true, dayRate: 1, paid: false }
//   };

//   if (winningPolicy?.grace) Object.assign(result.grace, winningPolicy.grace);
//   if (winningPolicy?.rates) Object.assign(result.rates, winningPolicy.rates);
//   if (winningPolicy?.absence) Object.assign(result.absence, winningPolicy.absence);

//   result.policyId = winningPolicy?._id || null;
//   result.scope = winningPolicy?.scope || 'default';
//   result.version = winningPolicy?.version || 1;
//   result.dailySalarySnapshot = null;
//   result.capturedAt = new Date();

//   return result;
// }
// module.exports = getEffectiveAttendancePolicy;

//=======================================================
//new
// const AttendancePolicy = require('../models/AttendancePolicy');
// const normalizeDay = require('./normalizeDay');
// const User = require('../models/User');

// /**
//  * 🎯 Get Effective Attendance Policy
//  * 
//  * Priority (Highest to Lowest):
//  * 1. User-specific (scope: 'user', scopeId: userId)
//  * 2. Role-specific (scope: 'role', role: 'admin'|'staff')
//  * 3. Branch-specific (scope: 'branch', scopeId: branchId) - ONLY for single-branch employees
//  * 4. Global (scope: 'global')
//  * 
//  * Multi-branch employees: Branch policies are IGNORED
//  */


// // Cache for performance
// const policyCache = new Map();
// const POLICY_TTL = 30 * 60 * 1000; // 30 min

// function makePolicyKey({ userId, role, branchId, date }) {
//   return [
//     userId || 'ALL',
//     role || 'NO_ROLE',
//     branchId || 'NO_BRANCH',
//     normalizeDay(date).toISOString().slice(0, 10)
//   ].join('|');
// }
// async function getEffectiveAttendancePolicy({
//   userId,
//   role,
//   branchId,
//   date = new Date()
// }) {
//   date = normalizeDay(date);


//   // ================================
//   // 🔐 Cache Check
//   const cacheKey = makePolicyKey({ userId, role, branchId, date });
// const cached = policyCache.get(cacheKey);

// if (cached && Date.now() < cached.expiresAt) {
//   return cached.data;
// }
//   // ================================
//   // 🔍 Check if Multi-Branch Employee
//   // ================================

  
//   // const user = await User.findById(userId).lean();
//   // if (!user) {
//   //   throw new Error(`User ${userId} not found for policy resolution`);
//   // }

//   // const isMultiBranch = 
//   //   Array.isArray(user.branches) && user.branches.length > 1;

// const user = userId ? await User.findById(userId).lean() : null;

// // لو مفيش user — بنحدد isMultiBranch من عدد الـ branches المبعوتة
// const isMultiBranch = user
//   ? Array.isArray(user.branches) && user.branches.length > 1
//   : false; // في الـ Add form — بنعتبره single branch
//   // ================================
//   // 📋 Build Scope Conditions
//   // ================================
//   const scopeConditions = [
//     { scope: 'global' } // Always include global as fallback
//   ];

//   // ✅ Branch policy ONLY for single-branch employees
//   if (!isMultiBranch && branchId) {
//     scopeConditions.push({
//       scope: 'branch',
//       scopeId: branchId // ✅ Uses scopeId (matches schema)
//     });
//   }

//   // Role policy
//   if (role) {
//     scopeConditions.push({
//       scope: 'role',
//       role:role // ✅ Uses role field directly (matches schema)
//     });
//   }

//   // User-specific policy (highest priority)
//   if (userId) {
//     scopeConditions.push({
//       scope: 'user',
//       scopeId: userId // ✅ Uses scopeId (matches schema)
//     });
//   }



//   // ================================
//   // 🔍 Query Active Policies
//   // ================================
//   const policies = await AttendancePolicy.find({
//     active: true,
//     $and: [
//       { $or: scopeConditions },
//       { effectiveFrom: { $lte: date } },
//       {
//         $or: [
//           { effectiveTo: null },
//           { effectiveTo: { $gte: date } }
//         ]
//       }
//     ]
//   }).lean();

//   // ================================
//   // 🎯 Sort by Priority
//   // ================================
//   const priority = {
//     global: 1,
//     branch: 2,
//     role: 3,
//     user: 4
//   };

//   policies.sort((a, b) => {
//     const priorityDiff = (priority[a.scope] || 0) - (priority[b.scope] || 0);
    
//     // If same priority level, prefer newer version (if versions exist)
//     if (priorityDiff === 0 && a.version && b.version) {
//       return a.version - b.version;
//     }
    
//     return priorityDiff;
//   });

//   // Highest priority = last element
//   // const winningPolicy = policies[policies.length - 1];
// const winningPolicy = policies.at(-1)|| null;
//   // ================================
//   // 📊 Log Selection (Debugging)
//   // ================================
//   console.log('🔍 Policy Resolution:', {
//     userId: userId?.toString().slice(-6),
//     role,
//     branchId: branchId?.toString().slice(-6),
//     isMultiBranch,
//     foundPolicies: policies.length,
//     scopes: policies.map(p => p.scope),
//     selected: winningPolicy?.scope || 'none'
//   });

//   if (winningPolicy) {
//     console.log('✅ Selected Policy:', {
//       scope: winningPolicy.scope,
//       id: winningPolicy._id.toString().slice(-6),
//       grace: winningPolicy.grace,
//       rates: winningPolicy.rates
//     });
//   } else {
//     console.warn('⚠️ No policy found - using hard defaults');
//   }

//   // ================================
//   // 🏗️ Build Result with Defaults
//   // ================================
//   const result = {
//     grace: {
//       lateMinutes: 0,
//       earlyLeaveMinutes: 0
//     },
//     rates: {
//       latePerMinute: 0,
//       earlyLeavePerMinute: 0,
//       transitPerMinute: 0
//     },
//     absence: {
//       deductSalary: true,
//       dayRate: 1,
//       paid: false
//     }
//   };

//   // ✅ Merge winning policy values
//   if (winningPolicy?.grace) {
//     Object.assign(result.grace, winningPolicy.grace);
//   }
//   if (winningPolicy?.rates) {
//     Object.assign(result.rates, winningPolicy.rates);
//   }
//   if (winningPolicy?.absence) {
//     Object.assign(result.absence, winningPolicy.absence);
//   }


// // ================================
// // 🎯 Resolve Scope Name
// //=================================
//   let scopeName = null;

// if (winningPolicy) {

//   if (winningPolicy.scope === 'branch' && winningPolicy.scopeId) {
//     const branch = await require('../models/Branch')
//       .findById(winningPolicy.scopeId)
//       .select('name')
//       .lean();

//     scopeName = branch?.name || null;
//   }

//   if (winningPolicy.scope === 'role') {
//     scopeName = winningPolicy.role;
//   }

//   if (winningPolicy.scope === 'user') {
//     const user = await User.findById(winningPolicy.scopeId)
//       .select('name')
//       .lean();

//     scopeName = user?.name || null;
//   }

//   if (winningPolicy.scope === 'global') {
//     scopeName = 'Global Policy';
//   }
// }


//   // Metadata
//   result.policyId = winningPolicy?._id || null;
//   result.scope = winningPolicy?.scope || 'default';

// result.scopeId = winningPolicy?.scopeId || null; 
// result.role = winningPolicy?.role || null;  
//   result.version = winningPolicy?.version || 1;
//   result.dailySalarySnapshot = null;
//   result.capturedAt = new Date();
// result.scopeName = scopeName;

// // ================================
//   policyCache.set(cacheKey, {
//   data: result,
//   expiresAt: Date.now() + POLICY_TTL
// });

//   return result;
// }




// module.exports = {
//   getEffectiveAttendancePolicy,
//   clearPolicyCache: () => policyCache.clear()
// };




























// //-------------------------------------------------------------------------

// // helpers/getEffectiveAttendancePolicy.js
// // ✅ tenantId مضاف في كل query داخل الـ helper
// // ✅ المنطق الأصلي محفوظ 100%

// const AttendancePolicy = require('../models/AttendancePolicy');
// const normalizeDay     = require('./normalizeDay');
// const User             = require('../models/User');
// const Branch           = require('../models/Branch');

// // ─────────────────────────────────────────────────────────────
// // Cache
// // ─────────────────────────────────────────────────────────────
// const policyCache = new Map();
// const POLICY_TTL  = 30 * 60 * 1000; // 30 min

// function makePolicyKey({ tenantId, userId, role, branchId, date }) {
//   return [
//     tenantId  || 'NO_TENANT',
//     userId    || 'ALL',
//     role      || 'NO_ROLE',
//     branchId  || 'NO_BRANCH',
//     normalizeDay(date).toISOString().slice(0, 10),
//   ].join('|');
// }

// // ─────────────────────────────────────────────────────────────
// // Main function
// // ─────────────────────────────────────────────────────────────
// async function getEffectiveAttendancePolicy({
//   tenantId,          // ✅ مطلوب دايماً
//   userId,
//   role,
//   branchId,
//   date = new Date(),
// }) {
//   date = normalizeDay(date);

//   // Cache check — tenantId جزء من الـ cache key
//   const cacheKey = makePolicyKey({ tenantId, userId, role, branchId, date });
//   const cached   = policyCache.get(cacheKey);
//   if (cached && Date.now() < cached.expiresAt) return cached.data;

//   // ─────────────────────────────────────────────────────────
//   // Multi-branch check
//   // ─────────────────────────────────────────────────────────
//   // ✅ tenantId في الـ User.findById (findOne بـ tenantId أأمن)
//   const user = userId
//     ? await User.findOne({ _id: userId, ...(tenantId ? { tenantId } : {}) }).lean()
//     : null;

//   const isMultiBranch = user
//     ? Array.isArray(user.branches) && user.branches.length > 1
//     : false;

//   // ─────────────────────────────────────────────────────────
//   // Scope conditions
//   // ─────────────────────────────────────────────────────────
//   const scopeConditions = [{ scope: 'global' }];

//   if (!isMultiBranch && branchId)
//     scopeConditions.push({ scope: 'branch', scopeId: branchId });

//   if (role)
//     scopeConditions.push({ scope: 'role', role });

//   if (userId)
//     scopeConditions.push({ scope: 'user', scopeId: userId });

//   // ─────────────────────────────────────────────────────────
//   // Query — ✅ tenantId في الـ AttendancePolicy.find
//   // ─────────────────────────────────────────────────────────
//   const query = {
//     active: true,
//     $and: [
//       { $or: scopeConditions },
//       { effectiveFrom: { $lte: date } },
//       { $or: [{ effectiveTo: null }, { effectiveTo: { $gte: date } }] },
//     ],
//   };

//   // ✅ لو عندنا tenantId نضيفه
//   if (tenantId) query.tenantId = tenantId;

//   const policies = await AttendancePolicy.find(query).lean();

//   // ─────────────────────────────────────────────────────────
//   // Sort by priority
//   // ─────────────────────────────────────────────────────────
//   const priority = { global: 1, branch: 2, role: 3, user: 4 };

//   policies.sort((a, b) => {
//     const diff = (priority[a.scope] || 0) - (priority[b.scope] || 0);
//     if (diff === 0 && a.version && b.version) return a.version - b.version;
//     return diff;
//   });

//   const winningPolicy = policies.at(-1) || null;

//   // ─────────────────────────────────────────────────────────
//   // Debug log
//   // ─────────────────────────────────────────────────────────
//   console.log('🔍 Policy Resolution:', {
//     tenantId:     tenantId?.toString().slice(-6),
//     userId:       userId?.toString().slice(-6),
//     role,
//     branchId:     branchId?.toString().slice(-6),
//     isMultiBranch,
//     foundPolicies: policies.length,
//     scopes:       policies.map(p => p.scope),
//     selected:     winningPolicy?.scope || 'none',
//   });

//   if (winningPolicy) {
//     console.log('✅ Selected Policy:', {
//       scope: winningPolicy.scope,
//       id:    winningPolicy._id.toString().slice(-6),
//       grace: winningPolicy.grace,
//       rates: winningPolicy.rates,
//     });
//   } else {
//     console.warn('⚠️ No policy found - using hard defaults');
//   }

//   // ─────────────────────────────────────────────────────────
//   // Build result with defaults
//   // ─────────────────────────────────────────────────────────
//   const result = {
//     grace:   { lateMinutes: 0, earlyLeaveMinutes: 0 },
//     rates:   { latePerMinute: 0, earlyLeavePerMinute: 0, transitPerMinute: 0 },
//     absence: { deductSalary: true, dayRate: 1, paid: false },
//   };

//   if (winningPolicy?.grace)   Object.assign(result.grace,   winningPolicy.grace);
//   if (winningPolicy?.rates)   Object.assign(result.rates,   winningPolicy.rates);
//   if (winningPolicy?.absence) Object.assign(result.absence, winningPolicy.absence);

//   // ─────────────────────────────────────────────────────────
//   // Resolve scope name
//   // ✅ tenantId في كل الـ sub-queries
//   // ─────────────────────────────────────────────────────────
//   let scopeName = null;

//   if (winningPolicy) {
//     if (winningPolicy.scope === 'branch' && winningPolicy.scopeId) {
//       // ✅ tenantId في الـ Branch query
//       const branchDoc = await Branch.findOne({
//         _id:      winningPolicy.scopeId,
//         ...(tenantId ? { tenantId } : {}),
//       }).select('name').lean();
//       scopeName = branchDoc?.name || null;
//     }

//     if (winningPolicy.scope === 'role')
//       scopeName = winningPolicy.role;

//     if (winningPolicy.scope === 'user') {
//       // ✅ tenantId في الـ User query
//       const userDoc = await User.findOne({
//         _id:      winningPolicy.scopeId,
//         ...(tenantId ? { tenantId } : {}),
//       }).select('name').lean();
//       scopeName = userDoc?.name || null;
//     }

//     if (winningPolicy.scope === 'global')
//       scopeName = 'Global Policy';
//   }

//   // ─────────────────────────────────────────────────────────
//   // Metadata
//   // ─────────────────────────────────────────────────────────
//   result.policyId           = winningPolicy?._id    || null;
//   result.scope              = winningPolicy?.scope  || 'default';
//   result.scopeId            = winningPolicy?.scopeId || null;
//   result.role               = winningPolicy?.role   || null;
//   result.version            = winningPolicy?.version || 1;
//   result.dailySalarySnapshot = null;
//   result.capturedAt         = new Date();
//   result.scopeName          = scopeName;

//   // Cache
//   policyCache.set(cacheKey, { data: result, expiresAt: Date.now() + POLICY_TTL });

//   return result;
// }

// module.exports = {
//   getEffectiveAttendancePolicy,
//   clearPolicyCache: () => policyCache.clear(),
// };









//-------------------------tz-------------------------------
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

// // ✅ fallback لو مفيش timezone
//   if (!tz||!isValidTimezone(tz)) {
//     [tenant, branch] = await Promise.all([
//       tenantId
//         ? Tenant.findById(tenantId).select('timezone').lean()
//         : null,
//       branchId
//         ? Branch.findOne({ _id: branchId, ...(tenantId ? { tenantId } : {}) })
//             .select('timezone').lean()
//         : null,
//     ]);

//     tz = resolveTimezone(branch, tenant);

//     // ✅ warning
//     if (!branch?.timezone) {
//       console.warn('⚠️ Fallback to tenant timezone', {
//         tenantId,
//         branchId,
//         userId,
//       });
//     }
//   }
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

  // console.log('🔍 Policy Resolution:', {
  //   tenantId:      tenantId?.toString().slice(-6),
  // timezone: tz,      
  //   userId:        userId?.toString().slice(-6),
  //   role,
  //   branchId:      branchId?.toString().slice(-6),
  //   // isMultiBranch,
  //   foundPolicies: policies.length,
  //   scopes:        policies.map(p => p.scope),
  //   selected:      winningPolicy?.scope || 'none',
  // });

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