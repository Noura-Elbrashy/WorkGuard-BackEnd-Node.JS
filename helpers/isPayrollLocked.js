// const PayrollRun = require('../models/PayrollRun');
// const normalizeDay = require('./normalizeDay');

// module.exports = async function isPayrollLocked(userId, date) {
//   const day = normalizeDay(date);

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': day.getFullYear(),
//     'period.month': day.getMonth() + 1,
//     status: 'approved'
//   }).lean();

//   return !!run;
// };

//------------------------------------------------------------






















// // helpers/isPayrollLocked.js
// // ✅ tenantId في الـ PayrollRun query — بنتشيك داخل الشركة بس

// const PayrollRun  = require('../models/PayrollRun');
// const normalizeDay = require('./normalizeDay');

// module.exports = async function isPayrollLocked(userId, date, tenantId) {
//   const day = normalizeDay(date);

//   const query = {
//     user:           userId,
//     'period.year':  day.getFullYear(),
//     'period.month': day.getMonth() + 1,
//     status:         'approved',
//   };

//   // ✅ tenantId اختياري — لو موجود بيضيفه للـ query
//   if (tenantId) query.tenantId = tenantId;

//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// };


//---------------------------tz------------------------------



const { normalizeDay, resolveTimezone ,isValidTimezone} = require('./normalizeDay');
const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');
const PayrollRun = require('../models/PayrollRun');


module.exports = async function isPayrollLocked(
  userId,
  date,
  tenantId,
  branchId = null,
  timezone = null
) {

   // 💣 FIX: detect if branchId is actually timezone
  if (branchId && typeof branchId === 'string' && branchId.includes('/')) {
    timezone = branchId;
    branchId = null;
  }
  
  let tz = timezone;

  // ✅ fallback ذكي
  if (!tz) {
    let tenant = null;
    let branch = null;

    if (tenantId) {
      tenant = await Tenant.findById(tenantId).select('timezone').lean();
    }

    if (branchId) {
      branch = await Branch.findById(branchId).select('timezone').lean();
    }

    tz = resolveTimezone(branch, tenant);
  }

  // ✅ validate timezone
  tz = tz || 'UTC';




  const day = normalizeDay(date, tz);
if (!day) return false;

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(day);

  const year  = Number(parts.find(p => p.type === 'year').value);
  const month = Number(parts.find(p => p.type === 'month').value);

  const query = {
    user: userId,
    'period.year': year,
    'period.month': month,
    status: 'approved',
  };

  if (tenantId) query.tenantId = tenantId;

  const run = await PayrollRun.findOne(query).lean();
  return !!run;
};
