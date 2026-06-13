
// const LeaveSetting = require('../models/LeaveSetting');

// async function getEffectiveLeaveSettings({ userId, role, branchId, date  } = {}) {
//   // build $or dynamically so we only query relevant scopeIds when available
//   const orClauses = [{ scope: 'global' }];

//   if (branchId) orClauses.push({ scope: 'branch', scopeId: branchId });
 
// if (role) {
//   orClauses.push({
//     scope: 'role',
//     role: role
//   });
// }

//   if (userId) orClauses.push({ scope: 'user', scopeId: userId });


//   const targetDate = date ? new Date(date) : new Date();
// const now = new Date();


// const scopesQuery = {
//   scope: { $in: ['global','branch','role','user'] },
//   active: true,
//   effectiveFrom: { $lte: targetDate },
//   $and: [
//     {
//       $or: [
//         { effectiveTo: null },
//         { effectiveTo: { $gte: targetDate } }
//       ]
//     },
//     {
//       $or: orClauses
//     }
//   ]
// };

//   const settings = await LeaveSetting.find(scopesQuery).lean();

//   // define priority order: global -> branch -> role -> user (later overrides earlier)
//   const order = { global: 0, branch: 1, role: 2, user: 3 };
//   settings.sort((a, b) => (order[a.scope] || 0) - (order[b.scope] || 0));

//   const result = { annualDays: null, sickDays: null, unpaidAllowed: true, accrualPerYear: null, carryoverLimit: 0 };


// let appliedScope = null;
// let appliedScopeId = null;

//   for (const s of settings) {
//     const vals = s.values || {};

//       let appliedHere = false;

//     for (const k of Object.keys(vals)) {
//       if (typeof vals[k] !== 'undefined' && vals[k] !== null) {
//         result[k] = vals[k];
//               appliedHere = true;

//       }
//     }
    
//   if (appliedHere) {
//     appliedScope = s.scope;
//     appliedScopeId = s.scopeId || null;
//   }
//   }

//   // sensible fallbacks
//   if (result.annualDays === null) result.annualDays = 21;
//   if (result.sickDays === null) result.sickDays = 10;
//   if (result.accrualPerYear === null) result.accrualPerYear = result.annualDays;

//   // normalize types
//   result.annualDays = Number(result.annualDays);
//   result.sickDays = Number(result.sickDays);
//   result.accrualPerYear = Number(result.accrualPerYear);
//   result.carryoverLimit = Number(result.carryoverLimit || 0);
//   result.unpaidAllowed = Boolean(result.unpaidAllowed);
// result._scope = appliedScope;
// result._scopeId = appliedScopeId;

//   console.log({
//   scopes: settings.map(s => ({
//     scope: s.scope,
//     scopeId: s.scopeId,
//     values: s.values
//   }))
// });

//   return result;
// }

// module.exports = getEffectiveLeaveSettings;

//==================================================================================================


// const LeaveSetting = require('../models/LeaveSetting');
// const normalizeDay = require('./normalizeDay');

// async function getEffectiveLeaveSettings({
//   userId,
//   role,
//   branchId,
//   date
// } = {}) {

//   const targetDate = normalizeDay(date || new Date());

//   // build $or dynamically
//   const orClauses = [{ scope: 'global' }];

//   if (branchId) orClauses.push({ scope: 'branch', scopeId: branchId });
//   if (role) orClauses.push({ scope: 'role', role });
//   if (userId) orClauses.push({ scope: 'user', scopeId: userId });

//   const scopesQuery = {
//     active: true,
//     scope: { $in: ['global', 'branch', 'role', 'user'] },
//     effectiveFrom: { $lte: targetDate },
//     $and: [
//       {
//         $or: [
//           { effectiveTo: null },
//           { effectiveTo: { $gte: targetDate } }
//         ]
//       },
//       {
//         $or: orClauses
//       }
//     ]
//   };

//   const settings = await LeaveSetting.find(scopesQuery).lean();

//   // priority: global → branch → role → user
//   const order = { global: 0, branch: 1, role: 2, user: 3 };
//   settings.sort((a, b) => (order[a.scope] || 0) - (order[b.scope] || 0));

//   const result = {
//     annualDays: null,
//     sickDays: null,
//     unpaidAllowed: true,
//     accrualPerYear: null,
//     carryoverLimit: 0
//   };

//   let appliedScope = null;
//   let appliedScopeId = null;

//   for (const s of settings) {
//     const vals = s.values || {};
//     let appliedHere = false;

//     for (const key of Object.keys(vals)) {
//       if (vals[key] !== undefined && vals[key] !== null) {
//         result[key] = vals[key];
//         appliedHere = true;
//       }
//     }

//     if (appliedHere) {
//       appliedScope = s.scope;
//       appliedScopeId = s.scopeId || null;
//     }
//   }

//   // sensible defaults
//   if (result.annualDays === null) result.annualDays = 21;
//   if (result.sickDays === null) result.sickDays = 10;
//   if (result.accrualPerYear === null)
//     result.accrualPerYear = result.annualDays;

//   // normalize types
//   result.annualDays = Number(result.annualDays);
//   result.sickDays = Number(result.sickDays);
//   result.accrualPerYear = Number(result.accrualPerYear);
//   result.carryoverLimit = Number(result.carryoverLimit || 0);
//   result.unpaidAllowed = Boolean(result.unpaidAllowed);

//   result._scope = appliedScope;
//   result._scopeId = appliedScopeId;

//   return result;
// }

// module.exports = getEffectiveLeaveSettings;






























// //---------------------------------------------------------------

// // helpers/getEffectiveLeaveSettings.js
// // ✅ tenantId في الـ LeaveSetting query — بنجيب settings الشركة بس
// // ✅ المنطق الأصلي محفوظ 100%

// const LeaveSetting = require('../models/LeaveSetting');
// const normalizeDay = require('./normalizeDay');

// async function getEffectiveLeaveSettings({
//   tenantId,   // ✅ مطلوب دايماً
//   userId,
//   role,
//   branchId,
//   date,
// } = {}) {
//   const targetDate = normalizeDay(date || new Date());

//   const orClauses = [{ scope: 'global' }];
//   if (branchId) orClauses.push({ scope: 'branch', scopeId: branchId });
//   if (role)     orClauses.push({ scope: 'role',   role });
//   if (userId)   orClauses.push({ scope: 'user',   scopeId: userId });

//   // ✅ tenantId في الـ query
//   const scopesQuery = {
//     active:        true,
//     scope:         { $in: ['global', 'branch', 'role', 'user'] },
//     effectiveFrom: { $lte: targetDate },
//     $and: [
//       { $or: [{ effectiveTo: null }, { effectiveTo: { $gte: targetDate } }] },
//       { $or: orClauses },
//     ],
//   };

//   if (tenantId) scopesQuery.tenantId = tenantId;

//   const settings = await LeaveSetting.find(scopesQuery).lean();

//   const order = { global: 0, branch: 1, role: 2, user: 3 };
//   settings.sort((a, b) => (order[a.scope] || 0) - (order[b.scope] || 0));

//   const result = {
//     annualDays:    null,
//     sickDays:      null,
//     unpaidAllowed: true,
//     accrualPerYear: null,
//     carryoverLimit: 0,
//   };

//   let appliedScope   = null;
//   let appliedScopeId = null;

//   for (const s of settings) {
//     const vals       = s.values || {};
//     let appliedHere  = false;
//     for (const key of Object.keys(vals)) {
//       if (vals[key] !== undefined && vals[key] !== null) {
//         result[key]  = vals[key];
//         appliedHere  = true;
//       }
//     }
//     if (appliedHere) { appliedScope = s.scope; appliedScopeId = s.scopeId || null; }
//   }

//   // Sensible defaults
//   if (result.annualDays === null)    result.annualDays    = 21;
//   if (result.sickDays === null)      result.sickDays      = 10;
//   if (result.accrualPerYear === null) result.accrualPerYear = result.annualDays;

//   // Normalize types
//   result.annualDays     = Number(result.annualDays);
//   result.sickDays       = Number(result.sickDays);
//   result.accrualPerYear = Number(result.accrualPerYear);
//   result.carryoverLimit = Number(result.carryoverLimit || 0);
//   result.unpaidAllowed  = Boolean(result.unpaidAllowed);
//   result._scope         = appliedScope;
//   result._scopeId       = appliedScopeId;

//   return result;
// }

// module.exports = getEffectiveLeaveSettings;








//---------------------tz-------------------------------------------
// helpers/getEffectiveLeaveSettings.js

/**
 * 🎯 Purpose:
 * Resolve the effective leave policy for a user based on:
 * - Tenant
 * - Branch
 * - Role
 * - User-specific overrides
 *
 * ⚠️ IMPORTANT:
 * - This function is TIMEZONE-AWARE
 * - All calculations MUST use the provided timezone (branch timezone)
 *
 * 🧠 Logic:
 * - Fetch all matching policies
 * - Sort them by priority (global → branch → role → user)
 * - Merge values progressively (higher scope overrides lower)
 */




const LeaveSetting     = require('../models/LeaveSetting');
const User = require('../models/User');

const { normalizeDay,getDayBoundaries ,isValidTimezone  } = require('./normalizeDay'); // ✅ destructure
const Tenant           = require('../models/Tenant');

async function getEffectiveLeaveSettings({
  tenantId,
  userId,
  role,
  branchId,
  date,
  timezone,
} = {}) {


  // ✅ Validate timezone early to avoid silent bugs

   if (!timezone||!isValidTimezone(timezone)) {
    throw new Error('timezone is required');
  }
  

  /**
   * ✅ Normalize base date
   * WHY:
   * - Prevent timezone drift
   * - Avoid server local time issues
   * - Ensure consistent daily boundaries
   */



  // ✅ جيب tenant timezone
  //let tz = 'UTC';


    const tz = timezone || 'UTC';
      // const baseDate = date ? new Date(date) : new Date();
const baseDate = normalizeDay(date || new Date(), tz);


let isMultiBranch = false;

if (userId) {
  const user = await User.findOne({
  _id: userId,
  tenantId
}).select('branches').lean();
  isMultiBranch = user?.branches?.length > 1;
}

  // if (tenantId) {
  //   const tenant = await Tenant.findById(tenantId).select('timezone').lean();
  //   tz = tenant?.timezone || 'UTC';
  // }

  // ✅ normalizeDay مع timezone
  //const targetDate = normalizeDay(date || new Date(), tz);


  /**
   * 🧠 Build scope filters
   * Order doesn't matter here — sorting happens later
   */
  const orClauses = [{ scope: 'global' }];

    // Branch-level policy (always include if provided)

  // if (branchId)
  // orClauses.push({ scope: 'branch', scopeId: branchId });
if (branchId && !isMultiBranch) {
  orClauses.push({
    scope: 'branch',
    scopeId: branchId
  });
}

  // if (branchId && !isMultiBranch) orClauses.push({ scope: 'branch', scopeId: branchId });


    // Role-level policy
  
  if (role)     orClauses.push({ scope: 'role',   role });
    // User-specific override (highest priority)

  if (userId)   orClauses.push({ scope: 'user',   scopeId: userId });


 /**
   * 🧠 Get day boundaries in the given timezone
   * This is used for accurate overlap queries
   */
  const bounds = getDayBoundaries(baseDate, tz);

if (!bounds?.queryStart || !bounds?.queryEnd) {
  throw new Error('Invalid date or timezone boundaries');
}

const { queryStart, queryEnd } = bounds;

  // const { queryStart, queryEnd } = getDayBoundaries(baseDate, tz);

  /**
   * 🔍 Query matching policies
   *
   * Logic:
   * - Policy must be active
   * - Must overlap with the target date
   * - Must match at least one scope
   */





  // const scopesQuery = {
  //   active:        true,
  //   scope:         { $in: ['global', 'branch', 'role', 'user'] },
  //   effectiveFrom: { $lte: targetDate },
  //   $and: [
  //     { $or: [{ effectiveTo: null }, { effectiveTo: { $gte: targetDate } }] },
  //     { $or: orClauses },
  //   ],
  // };
const scopesQuery = {
  active: true,
  scope: { $in: ['global', 'branch', 'role', 'user'] },
  effectiveFrom: { $lte: queryEnd },
  $and: [
    { $or: [{ effectiveTo: null }, { effectiveTo: { $gte: queryStart } }] },
    { $or: orClauses },
  ],
};

  // ✅ Multi-tenant isolation

  if (tenantId) scopesQuery.tenantId = tenantId;

  const settings = await LeaveSetting.find(scopesQuery).lean();
/**
   * 🧠 Sort policies by priority
   * Order:
   * global → branch → role → user
   */
  const order = { global: 0, branch: 1, role: 2, user: 3 };
  settings.sort((a, b) => (order[a.scope] ?? 99) - (order[b.scope] ?? 99));


/**
   * 🧾 Default result
   * These will be overridden by policies
   */
  const result = {
    annualDays:     null,
    sickDays:       null,
    unpaidAllowed:  true,
    accrualPerYear: null,
    carryoverLimit: 0,
  };

  let appliedScope   = null;
  let appliedScopeId = null;
  let appliedPolicy = null;

 /**
   * 🔄 Merge policies
   * Higher priority overrides lower
   */

  for (const s of settings) {
    const vals      = s.values || {};
    let appliedHere = false;
    for (const key of Object.keys(vals)) {
      if (vals[key] !== undefined && vals[key] !== null) {
        result[key] = vals[key];
        appliedHere = true;
      }
    }
    if (appliedHere) { appliedScope = s.scope; appliedScopeId = s.scopeId || null;
      appliedPolicy = s;
     }
  }


 /**
   * 🧠 Apply sensible defaults
   */


  // Sensible defaults
  if (result.annualDays    === null) result.annualDays    = 21;
  if (result.sickDays      === null) result.sickDays      = 10;
  if (result.accrualPerYear === null) result.accrualPerYear = result.annualDays;


  /**
   * 🔢 Normalize types
   */
  
  result.annualDays     = Number(result.annualDays);
  result.sickDays       = Number(result.sickDays);
  result.accrualPerYear = Number(result.accrualPerYear);
  result.carryoverLimit = Number(result.carryoverLimit || 0);
  result.unpaidAllowed  = Boolean(result.unpaidAllowed);

  /**
   * 🧾 Metadata (useful for debugging / UI)
   */
  result._scope         = appliedScope;
  result._scopeId       = appliedScopeId;
  result._role =
  appliedPolicy?.role || null;
result.timezoneSnapshot =
  appliedPolicy?.timezoneSnapshot || null;
  return result;

}

module.exports = getEffectiveLeaveSettings;