

// helpers/calculateYearlyAnnualReset.js
// ✅ tenantId في كل query — بنحسب داخل الشركة بس
// ✅ timezone passed من الخارج (source of truth)
// ✅ fallback آمن لو timezone مش متبعت

const Leave  = require('../models/leave.model');
const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant');

const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');
const { resolveTimezone } = require('./normalizeDay');

module.exports = async function calculateYearlyAnnualReset({
  user,
  targetYear,
  session,
  tenantId,
  timezone,
  branchId,
}) {
  if (!user || !targetYear) {
    throw new Error('user and targetYear are required');
  }

  const lastYear = targetYear - 1;

  // ===============================
  // ✅ resolve timezone (safe)
  // ===============================
  let tz = timezone;

  if (!tz) {
  const [branch, tenant] = await Promise.all([
  branchId
    ? Branch.findById(branchId).select('timezone').lean()
    : null,
  tenantId
    ? Tenant.findById(tenantId).select('timezone').lean()
    : null,
]);

    tz = resolveTimezone(branch, tenant);

    console.warn('⚠️ Fallback timezone used in calculateYearlyAnnualReset', {
      userId: user._id,
      tenantId,
    });
  }

  // ===============================
  // ✅ get policy
  // ===============================
  const settings = await getEffectiveLeaveSettings({
    tenantId,
    userId:   user._id,
    role:     user.role || null,
    //branchId: user.branches?.[0] || null,
    branchId: branchId || null,
    //date:     new Date(),
    // date: new Date(`${targetYear}-01-01`),
    date: new Date(
  Date.UTC(targetYear, 0, 1, 0, 0, 0, 0)
)
,
    timezone: tz,
  });

  const annualBase     = Number(settings?.annualDays ?? 0);
  const carryoverLimit = Number(settings?.carryoverLimit ?? 0);

  // ===============================
  // ✅ fetch last year leaves
  // ===============================
  const leaveQuery = {
    user:      user._id,
    leaveType: 'annual',
    status:    'approved',
    leaveYear: lastYear,
  };

  if (tenantId) leaveQuery.tenantId = tenantId;

  const lastYearLeaves = await Leave.find(leaveQuery)
    .session(session || null)
    .lean();

  const usedPaidDays = lastYearLeaves.reduce(
    (sum, leave) => sum + Number(leave.metadata?.paidDays || 0),
    0
  );

  // ===============================
  // ✅ calculations
  // ===============================
  const remainingFromLastYear = Math.max(0, annualBase - usedPaidDays);
  const carriedOverDays       = Math.min(remainingFromLastYear, carryoverLimit);
  const finalAnnualBalance    = annualBase + carriedOverDays;

  // ===============================
  // ✅ result
  // ===============================
  return {
    year: targetYear,
    annual: {
      total: finalAnnualBalance,
      usedPaid: 0,
    },
    meta: {
      annualBase,
      usedPaidLastYear: usedPaidDays,
      remainingFromLastYear,
      carryoverLimit,
      carriedOverDays,
      policySnapshot: settings,
    },
  };
};
