

// security/scopeQueryBuilder.js
// ✅ tenantId في كل الـ builders — بيتجاب من admin.tenantId
// فايل الـ READ — MongoDB بيفلتر الأول ويبعت الداتا المسموحة مش كل الداتا
'use strict';

const mongoose = require('mongoose');

const isGlobal = (admin) => admin?.adminScope?.type === 'GLOBAL';

const allowedBranchIds = (admin) => {
  if (isGlobal(admin)) return null;
  const branches = admin?.adminScope?.branches ?? [];
  if (!branches.length) return [];
  return branches.map(id => new mongoose.Types.ObjectId(String(id)));
};

// ✅ helper — بيضيف tenantId لأي query لو موجود
function withTenant(query, admin) {
  if (admin?.tenantId) query.tenantId = admin.tenantId;
  return query;
}

/* =====================================================
   USER SCOPE
===================================================== */
function buildUserScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  if (!branches?.length) return withTenant({ _id: null }, admin);
  return withTenant({ branches: { $in: branches } }, admin);
}

/* =====================================================
   ATTENDANCE SCOPE
===================================================== */
function buildAttendanceScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  return withTenant({ branch: { $in: allowedBranchIds(admin) } }, admin);
}

/* =====================================================
   DAILY SUMMARY SCOPE
===================================================== */
function buildSummaryScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  if (!branches?.length) return withTenant({ _id: null }, admin);
  return withTenant({ branch: { $in: branches } }, admin);
}

/* =====================================================
   PAYROLL SCOPE
===================================================== */
function buildPayrollScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  return withTenant({ branches: { $in: allowedBranchIds(admin) } }, admin);
}

/* =====================================================
   GENERIC BUILDER
===================================================== */
function buildScopedQuery(admin, options = {}) {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  const query    = {};
  if (options.branchField)      query[options.branchField]      = { $in: branches };
  if (options.userBranchesField) query[options.userBranchesField] = { $in: branches };
  return withTenant(query, admin);
}

/* =====================================================
   BRANCH SCOPE QUERY
===================================================== */
function buildBranchScopeQuery(admin) {
  if (admin?.adminScope?.type === 'GLOBAL') return withTenant({}, admin);
  return withTenant({ _id: { $in: admin?.adminScope?.branches ?? [] } }, admin);
}

/* =====================================================
   PERMISSION READ SCOPE
===================================================== */
function buildPermissionReadScope(admin, mode = 'standalone') {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  if (!branches?.length) return withTenant({ _id: null }, admin);

  if (mode === 'standalone') {
    return withTenant({ $or: [{ branch: { $in: branches } }, { branch: null }] }, admin);
  }

  return withTenant({
    $or: [
      { 'remotePermissions.branchId': { $in: branches } },
      { 'remotePermissions.branchId': null },
    ],
  }, admin);
}

module.exports = {
  buildUserScope,
  buildAttendanceScope,
  buildSummaryScope,
  buildPayrollScope,
  buildScopedQuery,
  buildBranchScopeQuery,
  buildPermissionReadScope,
};