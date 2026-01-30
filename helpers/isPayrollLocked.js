const PayrollRun = require('../models/PayrollRun');
const normalizeDay = require('./normalizeDay');

module.exports = async function isPayrollLocked(userId, date) {
  const day = normalizeDay(date);

  const run = await PayrollRun.findOne({
    user: userId,
    'period.year': day.getFullYear(),
    'period.month': day.getMonth() + 1,
    status: 'approved'
  }).lean();

  return !!run;
};
