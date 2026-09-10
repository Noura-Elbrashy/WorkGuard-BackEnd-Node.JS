const { normalizeDay } = require('../../normalizeDay');



const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function normaliseDays(days,timezone) {
  return days.map(d => {
    // const dateObj = normalizeDay(d.date);
    // const y = dateObj.getFullYear(),
    //  mo = String(dateObj.getMonth()+1).padStart(2,'0'), 
    //  dy = String(dateObj.getDate()).padStart(2,'0');



// ✅ بعد — استخدم UTC methods
const dateObj = normalizeDay(d.date, timezone);
if (!dateObj) return null;
const y  = dateObj.getUTCFullYear();
const mo = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
const dy = String(dateObj.getUTCDate()).padStart(2, '0');
// weekday:

const weekday = WEEKDAYS[dateObj.getUTCDay()];

    return {
      date: `${y}-${mo}-${dy}`, 
      weekday: weekday,
     // WEEKDAYS[dateObj.getDay()],
      decisionType: d.decisionType, dayStatus: d.dayStatus, workMode: d.workMode || 'ONSITE',
       shiftTimezone: d.shiftTimezone || timezone, 
      hasCheckIn: d.hasCheckIn || false, hasCheckOut: d.hasCheckOut || false,
      hasIncompleteRecord: d.hasIncompleteRecord || false,
      workingRecordsCount: d.workingRecordsCount || 0, 
      firstCheckInTime: d.firstCheckInTime || null, lastCheckOutTime: d.lastCheckOutTime || null,
        firstCheckInTimezone: d.firstCheckInTimezone || null,  // ✅ جديد
      lastCheckOutTimezone: d.lastCheckOutTimezone || null,
      totalLateMinutes: d.totalLateMinutes || 0, 
      deductions: {
  notEmployed: d.deductions?.notEmployed || 0,
},
      totalEarlyLeaveMinutes: d.totalEarlyLeaveMinutes || 0,
      totalTransitDeductionMinutes: d.totalTransitDeductionMinutes || 0,
      totalGapDeductionMinutes:
  (d.gaps || []).reduce(
    (s, g) => s + (g.deductionMinutes || 0),
    0
  ),
      earlyArrivalMinutes: d.earlyArrivalMinutes || 0, lateDepartureMinutes: d.lateDepartureMinutes || 0,
      totalGapMinutes:
  (d.gaps || []).reduce(
    (s, g) => s + (g.gapMinutes || 0),
    0
  ),
      //  totalGapMinutes: d.totalGapMinutes || 0,
      gaps: (d.gaps || []).map(g => ({
        gapMinutes:       g.gapMinutes       || 0,
        deductionMinutes: g.deductionMinutes || 0,
      })),
      nonWorkingReason: d.nonWorkingReason || null, adminNotes: d.adminNotes || [],
      adminOverride: d.adminOverride?.applied ? { decision: d.adminOverride.decision, decidedBy: d.adminOverride.decidedBy, decidedAt: d.adminOverride.decidedAt, reason: d.adminOverride.reason } : null,
      transits: (d.transits || []).map(t => ({ fromBranchName: t.fromBranchName||null, toBranchName: t.toBranchName||null, gapMinutes: t.gapMinutes||0, threshold: t.threshold||0, deductionMinutes: t.deductionMinutes||0, paid: t.paid||false })),
      policyGrace: d.attendancePolicySnapshot?.grace || null,
       policyRates: d.attendancePolicySnapshot?.rates || null,

       policySnapshot: d.attendancePolicySnapshot
  ? {
      policyId: d.attendancePolicySnapshot.policyId || null,
      name: d.attendancePolicySnapshot.name || null,
      scope: d.attendancePolicySnapshot.scope || null,
      timezone: d.attendancePolicySnapshot.timezone || timezone,
      version: d.attendancePolicySnapshot.version || null,

      effectiveFrom:
        d.attendancePolicySnapshot.effectiveFrom || null,

      effectiveTo:
        d.attendancePolicySnapshot.effectiveTo || null,

      grace: d.attendancePolicySnapshot.grace || {},

      rates: d.attendancePolicySnapshot.rates || {},

      absence: d.attendancePolicySnapshot.absence || {},
    }
  : null,

  attendanceRecords: (
  d.attendanceRecords ||
  d.attendanceRecordsSnapshot ||
  []
).map(r => ({
  id: r.id || r._id || null,

  checkInTime: r.checkInTime || null,
  checkOutTime: r.checkOutTime || null,

  branchId: r.branchId || null,
  branchName: r.branchName || null,
  branchTimezone: r.branchTimezone || null,
  // ✅ ملاحظات السجل نفسه
  notes: r.notes || null,
 adminNotes: Array.isArray(r.adminNotes)
    ? r.adminNotes
    : r.adminNotes
      ? [String(r.adminNotes)]
      : [],
        // ✅ حالة السجل وقت الـ snapshot

  invalidated: !!r.invalidated,
  invalidatedReason:
    r.invalidatedReason || null,

  adminOverride:
    r.adminOverride || null,
})),
      branchesVisited: (d.branchesVisited || []).map(b => ({ id: b.branch, name: b.name })),
      attendanceCount: d.attendanceCount || 0, allInvalid: d.allInvalid || false, payrollLocked: d.payrollLocked || false,
    };
  }).filter(Boolean);
}

module.exports = normaliseDays;