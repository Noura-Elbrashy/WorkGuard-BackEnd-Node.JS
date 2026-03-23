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

// helpers/isPayrollLocked.js
// ✅ tenantId في الـ PayrollRun query — بنتشيك داخل الشركة بس

const PayrollRun  = require('../models/PayrollRun');
const normalizeDay = require('./normalizeDay');

module.exports = async function isPayrollLocked(userId, date, tenantId) {
  const day = normalizeDay(date);

  const query = {
    user:           userId,
    'period.year':  day.getFullYear(),
    'period.month': day.getMonth() + 1,
    status:         'approved',
  };

  // ✅ tenantId اختياري — لو موجود بيضيفه للـ query
  if (tenantId) query.tenantId = tenantId;

  const run = await PayrollRun.findOne(query).lean();
  return !!run;
};