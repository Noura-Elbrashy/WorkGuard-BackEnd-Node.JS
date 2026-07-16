// Guards = WRITE / ACTIONS
//security/scopeGuard.js
//مسؤول عن التحقق من الوصول للـ resources.
// const User = require('../models/User');

// const isGlobalAdmin  = (admin) =>
//   admin.adminScope?.type === 'GLOBAL';

// const allowedBranches = (admin) =>
//   admin.adminScope?.branches?.map(String) || [];


// /* =========================
//    USER ACCESS
// ========================= */

// async function canAccessUser(admin, userId){

//   if (isGlobalAdmin (admin)) return true;

//   const user = await User.findById(userId)
//     .select('branches')
//     .lean();

//   if (!user) return false;

//   const allowed = allowedBranches(admin);

//   return user.branches?.some(b =>
//     allowed.includes(String(b))
//   );
// }


// /* =========================
//    BRANCH ACCESS
// ========================= */

// async function canAccessBranch(admin, branchId){

//   if (isGlobalAdmin(admin)) return true;

//   return allowedBranches(admin)
//     .includes(String(branchId));
// }


// /* =========================
//    GENERIC RESOURCE
// ========================= */

// async function canAccessScopedResource(admin, record){

//   if (isGlobalAdmin(admin)) return true;

//   const allowed = allowedBranches(admin);

//   // branch-based record
//   if (record.branch){
//     return allowed.includes(String(record.branch));
//   }

//   // user-based record
//   if (record.user){
//     return canAccessUser(admin, record.user);
//   }

//   return false;
// }

// async function canAccessAnyBranch(adminUser) {

//   if (!adminUser) return false;

//   if (adminUser.adminScope?.type === 'GLOBAL') {
//     return true;
//   }

//   if (
//     adminUser.adminScope?.type === 'BRANCH' &&
//     Array.isArray(adminUser.adminScope.branches) &&
//     adminUser.adminScope.branches.length
//   ) {
//     return true;
//   }

//   return false;
// };

// function userWithinScope(admin, user){

//   if (isGlobalAdmin(admin)) return true;

//   const allowed = allowedBranches(admin);

//   return user.branches?.some(b =>
//     allowed.includes(String(b))
//   );
// }

// async function getScopedUserIds(admin){

//   if (isGlobalAdmin(admin)) return null; // null = no filter

//   const users = await User.find({
//     branches: { $in: allowedBranches(admin) }
//   }).select('_id');

//   return users.map(u => u._id);
// }


// // function canModifyPermission(admin, permission){

// //  if (admin.adminScope?.type === 'GLOBAL'){
// //    return true;
// //  }

// //  if (!permission.branchId){
// //    return false;
// //  }

// //  return admin.adminScope.branches.includes(
// //    permission.branchId.toString()
// //  );
// // }

// function canModifyPermission(admin, permission) {
//   // السوبر أدمن يعدّل أي إذن
//   if (isGlobalAdmin(admin)) return true;

//   // استخرج الـ branchId بغض النظر عن اسم الحقل
//   const rawBranch = permission.branch ?? permission.branchId ?? null;

//   // إذن global (branchId = null) → branch admin ما يعدلوش
//   if (rawBranch === null || rawBranch === undefined) return false;

//   return allowedBranches(admin).includes(String(rawBranch));
// }
// module.exports = {
//   isGlobalAdmin,
//   canAccessUser,
//   canAccessBranch,
//   canAccessScopedResource,
//   canAccessAnyBranch,
//   userWithinScope,
//   getScopedUserIds,
//   canModifyPermission,
// };



//======================= 1 safe تحسين اداء========
// const User = require('../models/User');


// function getAllowedBranchesSet(admin){

//   if (!admin._allowedBranchesSet){

//     const branches =
//       admin.adminScope?.branches?.map(String) || [];

//     admin._allowedBranchesSet = new Set(branches);

//   }

//   return admin._allowedBranchesSet;
// }

// const isGlobalAdmin  = (admin) =>
//   admin.adminScope?.type === 'GLOBAL';

// // const allowedBranches = (admin) =>
// //   admin.adminScope?.branches?.map(String) || [];

// const allowedBranches = (admin) => {

//   if (!admin._allowedBranchesArray){

//     admin._allowedBranchesArray =
//       admin.adminScope?.branches?.map(String) || [];

//   }

//   return admin._allowedBranchesArray;
// };
// /* =========================
//    USER ACCESS
// ========================= */

// async function canAccessUser(admin, userId){

//   if (isGlobalAdmin (admin)) return true;

//   const user = await User.findById(userId)
//     .select('branches')
//     .lean();

//   if (!user) return false;

//   // const allowed = allowedBranches(admin);

//   // return user.branches?.some(b =>
//   //   allowed.includes(String(b))
//   // );
//   const allowedSet = getAllowedBranchesSet(admin);

// return user.branches?.some(b =>
//   allowedSet.has(String(b))
// );
// }


// /* =========================
//    BRANCH ACCESS
// ========================= */

// async function canAccessBranch(admin, branchId){

//   if (isGlobalAdmin(admin)) return true;

//   // return allowedBranches(admin)
//   //   .includes(String(branchId));
//   const allowedSet = getAllowedBranchesSet(admin);

// return allowedSet.has(String(branchId));

// }


// /* =========================
//    GENERIC RESOURCE
// ========================= */

// async function canAccessScopedResource(admin, record){

//   if (isGlobalAdmin(admin)) return true;

//   // const allowed = allowedBranches(admin);

//   // // branch-based record
//   // if (record.branch){
//   //   return allowed.includes(String(record.branch));
//   // }
// const allowedSet = getAllowedBranchesSet(admin);

// if (record.branch){
//   return allowedSet.has(String(record.branch));
// }
//   // user-based record
//   if (record.user){
//     return canAccessUser(admin, record.user);
//   }

//   return false;
// }

// async function canAccessAnyBranch(adminUser) {

//   if (!adminUser) return false;

//   if (adminUser.adminScope?.type === 'GLOBAL') {
//     return true;
//   }

//   if (
//     adminUser.adminScope?.type === 'BRANCH' &&
//     Array.isArray(adminUser.adminScope.branches) &&
//     adminUser.adminScope.branches.length
//   ) {
//     return true;
//   }

//   return false;
// };

// function userWithinScope(admin, user){

//   if (isGlobalAdmin(admin)) return true;

//   // const allowed = allowedBranches(admin);

//   // return user.branches?.some(b =>
//   //   allowed.includes(String(b))
//   // );
//   const allowedSet = getAllowedBranchesSet(admin);

// return user.branches?.some(b =>
//   allowedSet.has(String(b))
// );
// }

// async function getScopedUserIds(admin){

//   if (isGlobalAdmin(admin)) return null; // null = no filter

//   // const users = await User.find({
//   //   branches: { $in: allowedBranches(admin) }
//   // }).select('_id');

//   const users = await User.find({
//   branches: { $in: allowedBranches(admin) }
// })
// .select('_id')
// .lean();
//   return users.map(u => u._id);
// }


// // function canModifyPermission(admin, permission){

// //  if (admin.adminScope?.type === 'GLOBAL'){
// //    return true;
// //  }

// //  if (!permission.branchId){
// //    return false;
// //  }

// //  return admin.adminScope.branches.includes(
// //    permission.branchId.toString()
// //  );
// // }

// function canModifyPermission(admin, permission) {
//   // السوبر أدمن يعدّل أي إذن
//   if (isGlobalAdmin(admin)) return true;

//   // استخرج الـ branchId بغض النظر عن اسم الحقل
//   const rawBranch = permission.branch ?? permission.branchId ?? null;

//   // إذن global (branchId = null) → branch admin ما يعدلوش
//   if (rawBranch === null || rawBranch === undefined) return false;

//   // return allowedBranches(admin).includes(String(rawBranch));
// const allowedSet = getAllowedBranchesSet(admin);

// return allowedSet.has(String(rawBranch));

// }
// module.exports = {
//   isGlobalAdmin,
//   canAccessUser,
//   canAccessBranch,
//   canAccessScopedResource,
//   canAccessAnyBranch,
//   userWithinScope,
//   getScopedUserIds,
//   canModifyPermission,
//   getAllowedBranchesSet

// };

//==================================
//

















































//========================================== نسخه عاليه الاداء 

// Guards = WRITE / ACTIONS
// security/scopeGuard.js
// ✅ SECURITY-HARDENED:
//    - No object mutation (لا تعديل على admin object)
//    - WeakMap للـ memoization (آمن من memory leaks)
//    - Cache TTL قصير للـ security checks
//    - كل الـ exports نفس الأسماء الأصلية بالظبط



// const User = require('../models/User');

// /* ============================================================
//    CONSTANTS
//    ============================================================ */

// const CACHE_TTL_MS = 30_000;  // 30s (مش 60s) — أقل خطر أمني
// const CACHE_MAX    = 5_000;

// /* ============================================================
//    WeakMap MEMOIZATION  –  بدل تعديل الـ admin object
//    WeakMap = لو الـ admin object اتمسح من الـ memory،
//    الـ cache بتاعه بيتمسح تلقائياً (no memory leak)
//    ============================================================ */

// // WeakMap<adminObject, { set: Set<string>, arr: string[] }>
// const branchesCache = new WeakMap();

// function getAllowedBranchesSet(admin) {
//   // لو موجود في الـ WeakMap — رجّعه مباشرة
//   let memo = branchesCache.get(admin);
//   if (memo) return memo.set;

//   const arr = admin?.adminScope?.branches?.map(String) ?? [];
//   memo = { set: new Set(arr), arr };
//   branchesCache.set(admin, memo);  // ✅ لا يعدّل admin object نفسه
//   return memo.set;
// }

// function allowedBranches(admin) {
//   let memo = branchesCache.get(admin);
//   if (memo) return memo.arr;

//   getAllowedBranchesSet(admin); // يبني الـ memo
//   return branchesCache.get(admin).arr;
// }

// // امسح الـ memoized branches لو صلاحيات الـ admin اتغيرت
// function clearAdminMemo(admin) {
//   branchesCache.delete(admin);
// }

// /* ============================================================
//    LRU CACHE
//    ============================================================ */

// class LRUCache {
//   constructor(max = CACHE_MAX, ttl = CACHE_TTL_MS) {
//     this.max   = max;
//     this.ttl   = ttl;
//     this.store = new Map();
//   }

//   _expired(e) { return Date.now() - e.ts > this.ttl; }

//   get(key) {
//     const e = this.store.get(key);
//     if (!e) return undefined;
//     if (this._expired(e)) { this.store.delete(key); return undefined; }
//     this.store.delete(key);
//     this.store.set(key, e);
//     return e.value;
//   }

//   set(key, value) {
//     if (this.store.has(key)) this.store.delete(key);
//     else if (this.store.size >= this.max)
//       this.store.delete(this.store.keys().next().value);
//     this.store.set(key, { value, ts: Date.now() });
//   }

//   delete(key) { this.store.delete(key); }
//   clear()     { this.store.clear(); }
//   get size()  { return this.store.size; }
// }

// const scopeCache = new LRUCache();

// /* ============================================================
//    INVERTED INDEX  –  O(1) invalidation
//    ============================================================ */

// const adminIndex = new Map();  // adminId  → Set<cacheKey>
// const userIndex  = new Map();  // userId   → Set<cacheKey>

// function _setCached(adminId, userId, key, value) {
//   scopeCache.set(key, value);

//   const aId = String(adminId);
//   if (!adminIndex.has(aId)) adminIndex.set(aId, new Set());
//   adminIndex.get(aId).add(key);

//   if (userId !== undefined) {
//     const uId = String(userId);
//     if (!userIndex.has(uId)) userIndex.set(uId, new Set());
//     userIndex.get(uId).add(key);
//   }
// }

// const _cacheKey = (prefix, adminId, resourceId) =>
//   `${prefix}:${adminId}:${resourceId}`;

// /* ============================================================
//    CORE HELPERS
//    ============================================================ */

// const isGlobalAdmin = (admin) =>
//   admin?.adminScope?.type === 'GLOBAL';

// /* ============================================================
//    USER ACCESS
//    ============================================================ */

// async function canAccessUser(admin, userId) {
//   if (isGlobalAdmin(admin)) return true;

//   const key    = _cacheKey('user', admin._id, userId);
//   const cached = scopeCache.get(key);
//   if (cached !== undefined) return cached;

//   const user = await User.findById(userId).select('branches').lean();
//   if (!user) {
//     _setCached(admin._id, userId, key, false);
//     return false;
//   }

//   const allowedSet = getAllowedBranchesSet(admin);
//   const result     = user.branches?.some(b => allowedSet.has(String(b))) ?? false;

//   _setCached(admin._id, userId, key, result);
//   return result;
// }

// /* ============================================================
//    BRANCH ACCESS
//    ============================================================ */

// async function canAccessBranch(admin, branchId) {
//   if (isGlobalAdmin(admin)) return true;
//   return getAllowedBranchesSet(admin).has(String(branchId));
// }

// /* ============================================================
//    GENERIC SCOPED RESOURCE
//    ============================================================ */

// async function canAccessScopedResource(admin, record) {
//   if (isGlobalAdmin(admin)) return true;

//   if (record.branch) {
//     return getAllowedBranchesSet(admin).has(String(record.branch));
//   }

//   if (record.user) {
//     return canAccessUser(admin, record.user);
//   }

//   return false;
// }

// /* ============================================================
//    BATCH RESOURCE CHECK
//    ============================================================ */

// async function canAccessScopedResources(admin, records) {
//   const results = new Map();

//   if (isGlobalAdmin(admin)) {
//     records.forEach(r => results.set(String(r._id), true));
//     return results;
//   }

//   const allowedSet  = getAllowedBranchesSet(admin);
//   const needsLookup = [];

//   for (const record of records) {
//     const id = String(record._id);

//     if (record.branch) {
//       results.set(id, allowedSet.has(String(record.branch)));
//       continue;
//     }

//     if (record.user) {
//       const k      = _cacheKey('user', admin._id, record.user);
//       const cached = scopeCache.get(k);
//       if (cached !== undefined) { results.set(id, cached); continue; }
//       needsLookup.push(record);
//       continue;
//     }

//     results.set(id, false);
//   }

//   if (needsLookup.length) {
//     const userIds = [...new Set(needsLookup.map(r => String(r.user)))];
//     const users   = await User.find({ _id: { $in: userIds } })
//                               .select('_id branches')
//                               .lean();

//     const userMap = new Map(users.map(u => [String(u._id), u]));

//     for (const record of needsLookup) {
//       const id = String(record._id);
//       const u  = userMap.get(String(record.user));
//       const ok = u
//         ? (u.branches?.some(b => allowedSet.has(String(b))) ?? false)
//         : false;

//       const k = _cacheKey('user', admin._id, record.user);
//       _setCached(admin._id, record.user, k, ok);
//       results.set(id, ok);
//     }
//   }

//   return results;
// }

// /* ============================================================
//    ANY BRANCH CHECK
//    ============================================================ */

// async function canAccessAnyBranch(adminUser) {
//   if (!adminUser) return false;
//   if (adminUser.adminScope?.type === 'GLOBAL') return true;
//   return (
//     adminUser.adminScope?.type === 'BRANCH' &&
//     Array.isArray(adminUser.adminScope.branches) &&
//     adminUser.adminScope.branches.length > 0
//   );
// }

// /* ============================================================
//    WITHIN SCOPE (SYNC)
//    ============================================================ */

// function userWithinScope(admin, user) {
//   if (isGlobalAdmin(admin)) return true;
//   const allowedSet = getAllowedBranchesSet(admin);
//   return user.branches?.some(b => allowedSet.has(String(b))) ?? false;
// }

// /* ============================================================
//    GET SCOPED USER IDs
//    ============================================================ */

// async function getScopedUserIds(admin) {
//   if (isGlobalAdmin(admin)) return null;

//   const key    = `scopedIds:${admin._id}`;
//   const cached = scopeCache.get(key);
//   if (cached !== undefined) return cached;

//   const users = await User.find({
//     branches: { $in: allowedBranches(admin) }
//   }).select('_id').lean();

//   const ids = users.map(u => u._id);
//   _setCached(admin._id, undefined, key, ids);
//   return ids;
// }

// /* ============================================================
//    PERMISSION MODIFICATION
//    ============================================================ */

// function canModifyPermission(admin, permission) {
//   if (isGlobalAdmin(admin)) return true;

//   const rawBranch = permission.branch ?? permission.branchId ?? null;
//   if (rawBranch === null || rawBranch === undefined) return false;

//   return getAllowedBranchesSet(admin).has(String(rawBranch));
// }

// /* ============================================================
//    CACHE INVALIDATION  –  O(1)
//    ============================================================ */

// /**
//  * invalidateUserCache
//  * ⚡ استخدمها في أي controller بيعدل branches الـ user
//  * مثال: بعد User.findByIdAndUpdate(...)
//  */
// function invalidateUserCache(userId) {
//   const keys = userIndex.get(String(userId));
//   if (!keys) return;
//   keys.forEach(k => scopeCache.delete(k));
//   userIndex.delete(String(userId));
// }

// /**
//  * invalidateAdminCache
//  * ⚡ استخدمها في أي controller بيعدل adminScope
//  * مثال: بعد Admin.findByIdAndUpdate(..., { adminScope: ... })
//  *
//  * @param {string|ObjectId} adminId
//  * @param {Object} [adminObject]  – لو عندك الـ object، بتمسح الـ WeakMap memo برضو
//  */
// function invalidateAdminCache(adminId, adminObject = null) {
//   const keys = adminIndex.get(String(adminId));
//   if (keys) {
//     keys.forEach(k => scopeCache.delete(k));
//     adminIndex.delete(String(adminId));
//   }
//   // امسح الـ WeakMap memo (بدل تعديل الـ object)
//   if (adminObject) clearAdminMemo(adminObject);
// }

// function clearScopeCache() {
//   scopeCache.clear();
//   adminIndex.clear();
//   userIndex.clear();
// }

// function getCacheStats() {
//   return {
//     size:      scopeCache.size,
//     max:       scopeCache.max,
//     ttlMs:     scopeCache.ttl,
//     adminKeys: adminIndex.size,
//     userKeys:  userIndex.size,
//   };
// }

// /* ============================================================
//    EXPORTS  –  نفس الأسماء الأصلية بالظبط ✅
//    ============================================================ */

// module.exports = {
//   // ── Original (unchanged names) ──────────────────────────
//   isGlobalAdmin,
//   canAccessUser,
//   canAccessBranch,
//   canAccessScopedResource,
//   canAccessAnyBranch,
//   userWithinScope,
//   getScopedUserIds,
//   canModifyPermission,
//   getAllowedBranchesSet,

//   // ── Safe additions ───────────────────────────────────────
//   canAccessScopedResources,

//   // ── Cache management ─────────────────────────────────────
//   invalidateUserCache,
//   invalidateAdminCache,
//   clearScopeCache,
//   getCacheStats,
// };









// //============================================================2safe
// const User = require('../models/User');


// function getAllowedBranchesSet(admin){

//   if (!admin._allowedBranchesSet){

//     const branches =
//       admin.adminScope?.branches?.map(String) || [];

//     admin._allowedBranchesSet = new Set(branches);

//   }

//   return admin._allowedBranchesSet;
// }

// const isGlobalAdmin  = (admin) =>
//   admin.adminScope?.type === 'GLOBAL';

// // const allowedBranches = (admin) =>
// //   admin.adminScope?.branches?.map(String) || [];

// const allowedBranches = (admin) => {

//   if (!admin._allowedBranchesArray){

//     admin._allowedBranchesArray =
//       admin.adminScope?.branches?.map(String) || [];

//   }

//   return admin._allowedBranchesArray;
// };
// /* =========================
//    USER ACCESS
// ========================= */

// async function canAccessUser(admin, userId){

//   if (isGlobalAdmin (admin)) return true;

//   const user = await User.findById(userId)
//     .select('branches')
//     .lean();

//   if (!user) return false;

//   // const allowed = allowedBranches(admin);

//   // return user.branches?.some(b =>
//   //   allowed.includes(String(b))
//   // );
//   const allowedSet = getAllowedBranchesSet(admin);

// return user.branches?.some(b =>
//   allowedSet.has(String(b))
// );
// }


// /* =========================
//    BRANCH ACCESS
// ========================= */

// async function canAccessBranch(admin, branchId){

//   if (isGlobalAdmin(admin)) return true;

//   // return allowedBranches(admin)
//   //   .includes(String(branchId));
//   const allowedSet = getAllowedBranchesSet(admin);

// return allowedSet.has(String(branchId));

// }


// /* =========================
//    GENERIC RESOURCE
// ========================= */

// async function canAccessScopedResource(admin, record){

//   if (isGlobalAdmin(admin)) return true;

//   // const allowed = allowedBranches(admin);

//   // // branch-based record
//   // if (record.branch){
//   //   return allowed.includes(String(record.branch));
//   // }
// const allowedSet = getAllowedBranchesSet(admin);

// if (record.branch){
//   return allowedSet.has(String(record.branch));
// }
//   // user-based record
//   if (record.user){
//     return canAccessUser(admin, record.user);
//   }

//   return false;
// }

// async function canAccessAnyBranch(adminUser) {

//   if (!adminUser) return false;

//   if (adminUser.adminScope?.type === 'GLOBAL') {
//     return true;
//   }

//   if (
//     adminUser.adminScope?.type === 'BRANCH' &&
//     Array.isArray(adminUser.adminScope.branches) &&
//     adminUser.adminScope.branches.length
//   ) {
//     return true;
//   }

//   return false;
// };

// function userWithinScope(admin, user){

//   if (isGlobalAdmin(admin)) return true;

//   // const allowed = allowedBranches(admin);

//   // return user.branches?.some(b =>
//   //   allowed.includes(String(b))
//   // );
//   const allowedSet = getAllowedBranchesSet(admin);

// return user.branches?.some(b =>
//   allowedSet.has(String(b))
// );
// }

// async function getScopedUserIds(admin){

//   if (isGlobalAdmin(admin)) return null; // null = no filter

//   // const users = await User.find({
//   //   branches: { $in: allowedBranches(admin) }
//   // }).select('_id');

//   const users = await User.find({
//   branches: { $in: allowedBranches(admin) }
// })
// .select('_id')
// .lean();
//   return users.map(u => u._id);
// }


// // function canModifyPermission(admin, permission){

// //  if (admin.adminScope?.type === 'GLOBAL'){
// //    return true;
// //  }

// //  if (!permission.branchId){
// //    return false;
// //  }

// //  return admin.adminScope.branches.includes(
// //    permission.branchId.toString()
// //  );
// // }

// function canModifyPermission(admin, permission) {
//   // السوبر أدمن يعدّل أي إذن
//   if (isGlobalAdmin(admin)) return true;

//   // استخرج الـ branchId بغض النظر عن اسم الحقل
//   const rawBranch = permission.branch ?? permission.branchId ?? null;

//   // إذن global (branchId = null) → branch admin ما يعدلوش
//   if (rawBranch === null || rawBranch === undefined) return false;

//   // return allowedBranches(admin).includes(String(rawBranch));
// const allowedSet = getAllowedBranchesSet(admin);

// return allowedSet.has(String(rawBranch));

// }
// module.exports = {
//   isGlobalAdmin,
//   canAccessUser,
//   canAccessBranch,
//   canAccessScopedResource,
//   canAccessAnyBranch,
//   userWithinScope,
//   getScopedUserIds,
//   canModifyPermission,
//   getAllowedBranchesSet

// };



//-----------------------------------------------------------------------------------------------------









// security/scopeGuard.js
// ✅ tenantId في كل DB query — بنجيبه من admin.tenantId

const User = require('../models/User');

function getAllowedBranchesSet(admin) {
  if (!admin._allowedBranchesSet) {
    const branches = admin.adminScope?.branches?.map(String) || [];
    admin._allowedBranchesSet = new Set(branches);
  }
  return admin._allowedBranchesSet;
}

const isGlobalAdmin = (admin) => admin.adminScope?.type === 'GLOBAL';

const allowedBranches = (admin) => {
  if (!admin._allowedBranchesArray)
    admin._allowedBranchesArray = admin.adminScope?.branches?.map(String) || [];
  return admin._allowedBranchesArray;
};

/* =========================
   USER ACCESS
========================= */
async function canAccessUser(admin, userId) {
  
  if (isGlobalAdmin(admin)) return true;

  // ✅ tenantId في الـ User query — بنجيبه من admin.tenantId
  const query = { _id: userId };
  if (admin.tenantId) query.tenantId = admin.tenantId;

  const user = await User.findOne(query).select('branches').lean();
  if (!user) return false;

  const allowedSet = getAllowedBranchesSet(admin);
  return user.branches?.some(b => allowedSet.has(String(b)));
}

/* =========================
   BRANCH ACCESS
========================= */
async function canAccessBranch(admin, branchId) {
  if (isGlobalAdmin(admin)) return true;
  const allowedSet = getAllowedBranchesSet(admin);
  return allowedSet.has(String(branchId));
}

/* =========================
   GENERIC RESOURCE
========================= */
async function canAccessScopedResource(admin, record) {
  if (isGlobalAdmin(admin)) return true;
  const allowedSet = getAllowedBranchesSet(admin);
  if (record.branch) return allowedSet.has(String(record.branch));
  if (record.user)   return canAccessUser(admin, record.user);
  return false;
}

/* =========================
   CAN ACCESS ANY BRANCH
========================= */
async function canAccessAnyBranch(adminUser) {
  if (!adminUser) return false;
  if (adminUser.adminScope?.type === 'GLOBAL') return true;
  if (adminUser.adminScope?.type === 'BRANCH' && Array.isArray(adminUser.adminScope.branches) && adminUser.adminScope.branches.length) return true;
  return false;
}

/* =========================
   USER WITHIN SCOPE
========================= */
function userWithinScope(admin, user) {
  if (isGlobalAdmin(admin)) return true;
  const allowedSet = getAllowedBranchesSet(admin);
  return user.branches?.some(b => allowedSet.has(String(b)));
}

/* =========================
   GET SCOPED USER IDs
========================= */
async function getScopedUserIds(admin) {
  if (isGlobalAdmin(admin)) return null;

  // ✅ tenantId في الـ User.find
  const query = { branches: { $in: allowedBranches(admin) } };
  if (admin.tenantId) query.tenantId = admin.tenantId;

  const users = await User.find(query).select('_id').lean();
  return users.map(u => u._id);
}

/* =========================
   CAN MODIFY PERMISSION
========================= */
function canModifyPermission(admin, permission) {
  if (isGlobalAdmin(admin)) return true;
  const rawBranch = permission.branch ?? permission.branchId ?? null;
  if (rawBranch === null || rawBranch === undefined) return false;
  const allowedSet = getAllowedBranchesSet(admin);
  return allowedSet.has(String(rawBranch));
}


async function canAccessUserOrSelf(admin, userId) {
  try {
    // ❌ invalid input
    if (!admin || !userId) return false;

    const adminId = String(admin._id);
    const targetId = String(userId);

    // ✅ 1. self access (أولوية قصوى)
    if (adminId === targetId) return true;

    // ✅ 2. global admin
    if (isGlobalAdmin(admin)) return true;

    // ❌ لو مش admin أصلاً → خلاص (مش self already)
    if (admin.role !== 'admin') return false;

    // ✅ 3. fallback للـ scope (branch admin)
    return await canAccessUser(admin, userId);

  } catch (err) {
    console.error('[canAccessUserOrSelf] error:', err);
    return false; // 🔒 fail safe
  }
}



//
async function getScopedAdmins(user) {

    return User.find({

        tenantId: user.tenantId,

        role: 'admin',

        isActive: true,

        $or: [

            {
                'adminScope.type': 'GLOBAL'
            },

            {
                'adminScope.type': 'BRANCH',

                'adminScope.branches': {
                    $in: user.branches
                }
            }

        ]

    })
    .select('_id')
    .lean();

}

module.exports = {
  isGlobalAdmin,
  canAccessUser,
  canAccessBranch,
  canAccessScopedResource,
  canAccessAnyBranch,
  userWithinScope,
  getScopedUserIds,
  canModifyPermission,
  getAllowedBranchesSet,
  canAccessUserOrSelf,
  getScopedAdmins,
};














