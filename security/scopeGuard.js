// Guards = WRITE / ACTIONS
//security/scopeGuard.js
//مسؤول عن التحقق من الوصول للـ resources.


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














