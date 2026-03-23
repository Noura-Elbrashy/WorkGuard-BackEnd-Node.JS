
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


//---------------------------------------------------------------

// helpers/getEffectiveLeaveSettings.js
// ✅ tenantId في الـ LeaveSetting query — بنجيب settings الشركة بس
// ✅ المنطق الأصلي محفوظ 100%

const LeaveSetting = require('../models/LeaveSetting');
const normalizeDay = require('./normalizeDay');

async function getEffectiveLeaveSettings({
  tenantId,   // ✅ مطلوب دايماً
  userId,
  role,
  branchId,
  date,
} = {}) {
  const targetDate = normalizeDay(date || new Date());

  const orClauses = [{ scope: 'global' }];
  if (branchId) orClauses.push({ scope: 'branch', scopeId: branchId });
  if (role)     orClauses.push({ scope: 'role',   role });
  if (userId)   orClauses.push({ scope: 'user',   scopeId: userId });

  // ✅ tenantId في الـ query
  const scopesQuery = {
    active:        true,
    scope:         { $in: ['global', 'branch', 'role', 'user'] },
    effectiveFrom: { $lte: targetDate },
    $and: [
      { $or: [{ effectiveTo: null }, { effectiveTo: { $gte: targetDate } }] },
      { $or: orClauses },
    ],
  };

  if (tenantId) scopesQuery.tenantId = tenantId;

  const settings = await LeaveSetting.find(scopesQuery).lean();

  const order = { global: 0, branch: 1, role: 2, user: 3 };
  settings.sort((a, b) => (order[a.scope] || 0) - (order[b.scope] || 0));

  const result = {
    annualDays:    null,
    sickDays:      null,
    unpaidAllowed: true,
    accrualPerYear: null,
    carryoverLimit: 0,
  };

  let appliedScope   = null;
  let appliedScopeId = null;

  for (const s of settings) {
    const vals       = s.values || {};
    let appliedHere  = false;
    for (const key of Object.keys(vals)) {
      if (vals[key] !== undefined && vals[key] !== null) {
        result[key]  = vals[key];
        appliedHere  = true;
      }
    }
    if (appliedHere) { appliedScope = s.scope; appliedScopeId = s.scopeId || null; }
  }

  // Sensible defaults
  if (result.annualDays === null)    result.annualDays    = 21;
  if (result.sickDays === null)      result.sickDays      = 10;
  if (result.accrualPerYear === null) result.accrualPerYear = result.annualDays;

  // Normalize types
  result.annualDays     = Number(result.annualDays);
  result.sickDays       = Number(result.sickDays);
  result.accrualPerYear = Number(result.accrualPerYear);
  result.carryoverLimit = Number(result.carryoverLimit || 0);
  result.unpaidAllowed  = Boolean(result.unpaidAllowed);
  result._scope         = appliedScope;
  result._scopeId       = appliedScopeId;

  return result;
}

module.exports = getEffectiveLeaveSettings;