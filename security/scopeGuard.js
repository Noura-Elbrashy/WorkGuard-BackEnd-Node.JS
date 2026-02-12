// Guards = WRITE / ACTIONS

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

function canAccessBranch(admin, branchId){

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

module.exports = {
  isGlobalAdmin,
  canAccessUser,
  canAccessBranch,
  canAccessScopedResource,
  canAccessAnyBranch,
  userWithinScope,
  getScopedUserIds,
};
