// Guards = WRITE / ACTIONS
//security/scopeGuard.js
//مسؤول عن التحقق من الوصول للـ resources.
const User = require('../models/User');

const isGlobalAdmin  = (admin) =>
  admin.adminScope?.type === 'GLOBAL';

const allowedBranches = (admin) =>
  admin.adminScope?.branches?.map(String) || [];


/* =========================
   USER ACCESS
========================= */

async function canAccessUser(admin, userId){

  if (isGlobalAdmin (admin)) return true;

  const user = await User.findById(userId)
    .select('branches')
    .lean();

  if (!user) return false;

  const allowed = allowedBranches(admin);

  return user.branches?.some(b =>
    allowed.includes(String(b))
  );
}


/* =========================
   BRANCH ACCESS
========================= */

async function canAccessBranch(admin, branchId){

  if (isGlobalAdmin(admin)) return true;

  return allowedBranches(admin)
    .includes(String(branchId));
}


/* =========================
   GENERIC RESOURCE
========================= */

async function canAccessScopedResource(admin, record){

  if (isGlobalAdmin(admin)) return true;

  const allowed = allowedBranches(admin);

  // branch-based record
  if (record.branch){
    return allowed.includes(String(record.branch));
  }

  // user-based record
  if (record.user){
    return canAccessUser(admin, record.user);
  }

  return false;
}

async function canAccessAnyBranch(adminUser) {

  if (!adminUser) return false;

  if (adminUser.adminScope?.type === 'GLOBAL') {
    return true;
  }

  if (
    adminUser.adminScope?.type === 'BRANCH' &&
    Array.isArray(adminUser.adminScope.branches) &&
    adminUser.adminScope.branches.length
  ) {
    return true;
  }

  return false;
};

function userWithinScope(admin, user){

  if (isGlobalAdmin(admin)) return true;

  const allowed = allowedBranches(admin);

  return user.branches?.some(b =>
    allowed.includes(String(b))
  );
}

async function getScopedUserIds(admin){

  if (isGlobalAdmin(admin)) return null; // null = no filter

  const users = await User.find({
    branches: { $in: allowedBranches(admin) }
  }).select('_id');

  return users.map(u => u._id);
}


// function canModifyPermission(admin, permission){

//  if (admin.adminScope?.type === 'GLOBAL'){
//    return true;
//  }

//  if (!permission.branchId){
//    return false;
//  }

//  return admin.adminScope.branches.includes(
//    permission.branchId.toString()
//  );
// }

function canModifyPermission(admin, permission) {
  // السوبر أدمن يعدّل أي إذن
  if (isGlobalAdmin(admin)) return true;

  // استخرج الـ branchId بغض النظر عن اسم الحقل
  const rawBranch = permission.branch ?? permission.branchId ?? null;

  // إذن global (branchId = null) → branch admin ما يعدلوش
  if (rawBranch === null || rawBranch === undefined) return false;

  return allowedBranches(admin).includes(String(rawBranch));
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
};
