// services/subscription/UsageService.js
//
// ⚠️ HARD RULE (متفق عليها):
// أي حساب لعدد الموظفين/الأدمنز/الفروع في المشروع كله يجب أن يمر من هنا فقط.
// ممنوع كتابة User.countDocuments(...) أو Branch.countDocuments(...) مباشرة
// في أي Controller أو Middleware آخر. لو احتجتِ الرقم، استوردي هذه الخدمة.
// السبب: لو قررنا Cache أو Collection منفصلة (TenantUsage) بعدين، هنعدل هنا بس.

// ✅ المسار مصحّح: الملف دلوقتي في services/subscription/ (مجلدين تحت الـ root)
const User = require('../../models/User');
const Branch = require('../../models/Branch');
const { workforceFilter } = require('../../helpers/workforce');

/**
 * عدد الموظفين النشطين فعليًا في الشركة.
 * ✅ المعيار الرسمي: currentEmploymentStatus === 'active'
 * ❌ لا نستخدم isActive (ده خاص بتفعيل الحساب/الدخول، مش بحالة التوظيف)
 */
async function getActiveEmployees(tenantId) {
  return User.countDocuments({
    tenantId,
     role: 'staff',
    currentEmploymentStatus: 'active',
    ...workforceFilter(),  
  });
}

/**
 * عدد الأدمنز النشطين (role: 'admin' + currentEmploymentStatus: 'active').
 * ملاحظة: أدمن متوقف عن العمل (مطرود/مستقيل) لا يُحسب حتى لو role لسه admin.
 */
async function getActiveAdmins(tenantId) {
  return User.countDocuments({
    tenantId,
    role: 'admin',
    currentEmploymentStatus: 'active',
     ...workforceFilter(), 
  });
}

/**
 * عدد الفروع.
 * ⚠️ ملاحظة معمارية: موديل Branch الحالي ماعندوش isDeleted/status —
 * الحذف عنده Hard Delete فعلي (deleteBranch بتعمل .deleteOne()).
 * يعني عدد الوثائق الموجودة = عدد الفروع الفعلي، مفيش داعي لفلترة حالة.
 * لو تم إضافة Soft Delete لـ Branch مستقبلاً، هذه الدالة هي المكان الوحيد
 * اللي يحتاج تعديل (إضافة { isDeleted: false }).
 */
async function getActiveBranches(tenantId) {
  return Branch.countDocuments({ tenantId });
}

/**
 * Snapshot واحد لكل الاستخدام الحالي — استعلام واحد مجمع (Promise.all)
 * بدل ما نستدعي 3 دوال منفصلة في أماكن مختلفة من الكود.
 */
async function getUsageSnapshot(tenantId) {
  const [employees, admins, branches] = await Promise.all([
    getActiveEmployees(tenantId),
    getActiveAdmins(tenantId),
    getActiveBranches(tenantId),
  ]);

  return { employees, admins, branches };
}




const USAGE_GETTERS = {
  employees: getActiveEmployees,
  admins:    getActiveAdmins,
  branches:  getActiveBranches,
};

function getUsageFor(tenantId, resource) {
  const fn = USAGE_GETTERS[resource];
  if (!fn) throw new Error(`Unknown resource: ${resource}`);
  return fn(tenantId);
}

async function getTotalAccounts(tenantId) {
  return User.countDocuments({ tenantId });
}

module.exports = {
  getActiveEmployees,
  getActiveAdmins,
  getActiveBranches,
  getUsageSnapshot,
  getTotalAccounts,
  getUsageFor,
};