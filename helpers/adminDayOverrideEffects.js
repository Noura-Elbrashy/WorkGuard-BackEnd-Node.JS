// async function applyAdminOverrideEffects(summary, decision) {
//   if (decision !== 'count_as_working') return;

//   const previousDecision = summary.decisionType;

//   if (
//     previousDecision !== 'LEAVE_PAID' &&
//     previousDecision !== 'LEAVE_UNPAID'
//   ) {
//     return;
//   }

//   const year = summary.date.getFullYear();

//   const leave = await Leave.findOne({
//     user: summary.user,
//     status: 'approved',
//     startDate: { $lte: summary.date },
//     endDate: { $gte: summary.date }
//   });

//   if (!leave) return;

//   const inc = {};

//   if (leave.leaveType === 'annual') {
//     inc['annual.usedPaid'] = -1;
//   }

//   if (leave.leaveType === 'sick') {
//     inc['sick.usedPaid'] = -1;
//   }

//   if (previousDecision === 'LEAVE_UNPAID') {
//     inc['unpaid.unpaidLeaveDays'] = -1;
//   }

//   if (Object.keys(inc).length === 0) return;

//   await UserLeaveYear.updateOne(
//     { user: summary.user, year },
//     { $inc: inc }
//   );
// }

// module.exports = { applyAdminOverrideEffects };


//----------------------------------------------------------------------

// helpers/adminDayOverrideEffects.js
// ✅ tenantId في كل query — بنعدل داخل الشركة بس

// const Leave        = require('../models/leave.model');
// const UserLeaveYear = require('../models/UserLeaveYear');

// async function applyAdminOverrideEffects(summary, decision, tenantId) {
//   if (decision !== 'count_as_working') return;

//   const previousDecision = summary.decisionType;
//   if (previousDecision !== 'LEAVE_PAID' && previousDecision !== 'LEAVE_UNPAID') return;

//   // const year = summary.date.getFullYear();

//   const year = summary.date.getUTCFullYear();
  
//   // ✅ tenantId في الـ Leave.findOne
//   const leaveQuery = {
//     user:      summary.user,
//     status:    'approved',
//     startDate: { $lte: summary.date },
//     endDate:   { $gte: summary.date },
//   };
//   if (tenantId) leaveQuery.tenantId = tenantId;

//   const leave = await Leave.findOne(leaveQuery);
//   if (!leave) return;

//   const inc = {};
//   if (leave.leaveType === 'annual')          inc['annual.usedPaid']       = -1;
//   if (leave.leaveType === 'sick')            inc['sick.usedPaid']         = -1;
//   if (previousDecision === 'LEAVE_UNPAID')   inc['unpaid.unpaidLeaveDays'] = -1;

//   if (Object.keys(inc).length === 0) return;

//   // ✅ tenantId في الـ UserLeaveYear.updateOne
//   const leaveYearQuery = { user: summary.user, year };
//   if (tenantId) leaveYearQuery.tenantId = tenantId;

//   await UserLeaveYear.updateOne(leaveYearQuery, { $inc: inc });
// }

// module.exports = { applyAdminOverrideEffects };



//----------------------------tz
// helpers/adminDayOverrideEffects.js

/*
رصيد الإجازات لما الأدمن يعمل override
*/
const Leave = require('../models/leave.model');
const UserLeaveYear = require('../models/UserLeaveYear');
const Tenant = require('../models/Tenant');

async function applyAdminOverrideEffects(summary, decision, tenantId) {
  if (decision !== 'count_as_working') return;

  const previousDecision = summary.decisionType;
  if (previousDecision !== 'LEAVE_PAID' && previousDecision !== 'LEAVE_UNPAID') return;

  let tz = 'UTC';

  if (tenantId) {
    const tenant = await Tenant.findById(tenantId).select('timezone').lean();
    tz = tenant?.timezone || 'UTC';
  }

  // ✅ السنة حسب timezone
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric'
  }).formatToParts(summary.date);

  const year = Number(parts.find(p => p.type === 'year').value);

  const leaveQuery = {
    user: summary.user,
    status: 'approved',
    startDate: { $lte: summary.date },
    endDate: { $gte: summary.date },
  };

  if (tenantId) leaveQuery.tenantId = tenantId;

  const leave = await Leave.findOne(leaveQuery);
  if (!leave) return;

  const inc = {};
  if (leave.leaveType === 'annual') inc['annual.usedPaid'] = -1;
  if (leave.leaveType === 'sick') inc['sick.usedPaid'] = -1;
  if (previousDecision === 'LEAVE_UNPAID') inc['unpaid.unpaidLeaveDays'] = -1;

  if (Object.keys(inc).length === 0) return;

  const leaveYearQuery = { user: summary.user, year };

  
  if (tenantId) leaveYearQuery.tenantId = tenantId;

  await UserLeaveYear.updateOne(leaveYearQuery, { $inc: inc });
}

module.exports = { applyAdminOverrideEffects };