/* ============================================================
   helpers/calcPayrollForUser.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
// Holiday fallback uses holiday snapshot timezone via getHolidaysMap   ============================================================ */
const mongoose = require('mongoose');

const User                   = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const Attendance = require('../models/Attendance');
const { calcAdvanceDeductions } = require('./payroll/salaryAdvanceCore');

const OvertimeEntry          = require('../models/OvertimeEntry');
const getHolidaysMap         = require('./holiday/getHolidaysMap');

const holidaysCache          = require('./holiday/holidaysCache');
const getEffectiveBonusPolicy   = require('../helpers/overtimeBonus/getEffectiveBonusPolicy');
const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');

const { normalizeDay, resolveTimezone ,getDayBoundaries} = require('./normalizeDay');
const { getEmploymentPeriods, isInsideEmployment } = require('./employmentPeriods');

const calcExpectedWorkingDays = require('./calcExpectedWorkingDays');

const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant');


const { partialMonthFactor } = require('./payroll/partialMonthFactor');
const { loadAllowanceContext }  = require('./allowances/allowanceContext');
const { resolveUserAllowances } = require('./allowances/resolveUserAllowances');
const { calcAllowances }        = require('./allowances/calcAllowances');
/* ============================================================
   🔁 Decision Resolver — SOURCE OF TRUTH
============================================================ */
function resolveDecision(summary) {
  if (!summary) return 'NO_DATA';
  if (summary.decisionType) return summary.decisionType;
  if (summary.adminOverride?.decisionType) return summary.adminOverride.decisionType;

  switch (summary.dayStatus) {
    case 'working':          return 'WORKING_DAY';
    case 'absent':           return 'ABSENT_NO_PERMISSION';
    case 'leave_paid':       return 'LEAVE_PAID';
    case 'leave_unpaid':     return 'LEAVE_UNPAID';
    case 'holiday':
    case 'non_working_day':  return 'NON_WORKING_DAY';
    default:                 return 'NO_DATA';
  }
}

/*============================================================
partialMonthFactor
============================================================
*/ 
// const PARTIAL_MONTH_MODES = ['prorate', 'none', 'full'];

// function partialMonthFactor(rule, employmentRatio) {
//   if (employmentRatio >= 1) return 1;

//   const mode = PARTIAL_MONTH_MODES.includes(rule?.partialMonth) ? rule.partialMonth : 'prorate';

//   if (mode === 'none') return 0;
//   if (mode === 'full') return 1;
//   return employmentRatio;
// }
/* ============================================================
   🧾 calcPayrollForUser
   ✅ tenantId parameter مضاف
============================================================ */


// timezone: للعرض في الـ response فقط — الحسابات بتستخدم workTimezone
async function calcPayrollForUser(userId, tenantId, year, month,timezone = null, options = {}) {
  if (!userId) throw new Error('userId is required');

  year  = Number(year);
  month = Number(month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12)
    throw new Error('Invalid year or month');

  // ✅ tenantId في الـ User query
  const userQuery = { _id: userId };
  if (tenantId) userQuery.tenantId = tenantId;
  const user = await User.findOne(userQuery).lean();
  if (!user) throw new Error('User not found');


// ✅ فترات التوظيف — نفس المصدر المستخدم في recalculateDayForUser
  const employmentPeriods = getEmploymentPeriods(user);

// define effectiveDeptId based on whether user has multiple departments
const isMultiDepartmentUser = 
  Array.isArray(user.departments) && user.departments.length > 1;

const effectiveDeptId = isMultiDepartmentUser 
  ? null 
  : (user.departments?.[0] || null);

  /* =========================
     🗓️ Holidays
  ========================= */
  // const isMultiBranch    = Array.isArray(user.branches) && user.branches.length > 1;
  
  // const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || user.branch);


    // ── بعد جلب الـ user ──
// ✅ جيب timezone


// let tz = timezone;



// if (!tz) {
//   const tenant = await Tenant.findById(tenantId).select('timezone').lean();
//   // tz = tenant?.timezone || 'UTC';
//   tz = resolveTimezone(null, tenant);

// }



// const tenant = await Tenant.findById(tenantId).select('timezone').lean();


// const tz = user.workTimezone || tenantTZ;

const tenant = options.tenant || await Tenant.findById(tenantId).select('timezone').lean();

 const tenantTZ = resolveTimezone(null, tenant);

// ✅ لو الموظف في فرع واحد بس، نجيب توقيته ونراعيه — نفس منطق resolveTimezone الموحّد
const isSingleBranchUser = Array.isArray(user.branches) && user.branches.length === 1;
const userBranchDoc = isSingleBranchUser
  ? (options.branchesById?.get(String(user.branches[0]))
      ?? await Branch.findById(user.branches[0]).select('timezone').lean())
  : null;

const tz = user.workTimezone || resolveTimezone(userBranchDoc, tenant);




// ✅ Migration support — نطاق PRE_WORKGUARD محدود بدقة:
// من originalEmploymentStartDate وحتى أول تاريخ بدأ فيه WorkGuard يتابع الموظف فعليًا.
// أي فجوة "not employed" بعد كده (استقالة/رجوع لاحقة أثناء استخدام WorkGuard) تفضل NOT_EMPLOYED عادي وتتخصم.
const originalStartRaw = user.originalEmploymentStartDate || user.employmentStartDate || null;
const originalStart = originalStartRaw ? normalizeDay(new Date(originalStartRaw), tz) : null;

const firstTrackedStartRaw = employmentPeriods.length
  ? new Date(Math.min(...employmentPeriods.map(p => p.start.getTime())))
  : null;
const firstTrackedStart = firstTrackedStartRaw ? normalizeDay(firstTrackedStartRaw, tz) : null;

  /* =========================
     📆 Period
  ========================= */



const lastDay = normalizeDay(new Date(year, month, 0), tz);
const daysInMonth = lastDay.getUTCDate();



const { queryStart: startDate } =
  getDayBoundaries(new Date(year, month - 1, 1), tz);

const { queryEnd: endDate } =
  getDayBoundaries(new Date(year, month - 1, daysInMonth), tz);

//
 const summaryQuery = { user: userId,

  date: { $gte: startDate, $lt: endDate },


};
  if (tenantId) summaryQuery.tenantId = tenantId;

  const summaries = await DailyAttendanceSummary.find(summaryQuery).lean();

  const attendanceIds = [
  ...new Set(
    summaries.flatMap(s =>
      Array.isArray(s.records)
        ? s.records.map(id => String(id))
        : []
    )
  )
];

const attendanceRecords = attendanceIds.length
  ? await Attendance.find({
      tenantId,
      user: userId,
      _id: { $in: attendanceIds }
    })
      .select(`
        _id
        branch
        checkInTime
        checkOutTime
        notes
        adminNotes
        workMode
        invalidated
        invalidatedReason
        invalidatedAt
        adminOverride
      `)
      .populate('branch', 'name timezone')
      .lean()
  : [];

const attendanceById = new Map(
  attendanceRecords.map(record => [
    String(record._id),
    record
  ])
);


// لو user عنده أكتر من branch → نسقط branch priority
const policyBranchId =
  user.branches?.length === 1
    ? user.branches[0]
    : null;

  const cacheKey = holidaysCache.makeKey({
  startDate,
  endDate,
branchId: policyBranchId,
  userId: user._id,
  timezone: tz
});

  
  let holidaysMap = holidaysCache.get(cacheKey);

  if (!holidaysMap) {
    // ✅ tenantId في الـ getHolidaysMap
    holidaysMap = await getHolidaysMap({
      startDate, endDate,
branchId: policyBranchId,      
//      branchId: effectiveBranchId,
      userId:   user._id,
      tenantId,
      timezone: tz
    });
    holidaysCache.set(cacheKey, holidaysMap);
  }

  /* =========================
     📊 Expected Working Days
  ========================= */
  let expectedWorkingDays = calcExpectedWorkingDays(user.workingDaysNames, year, month, tz);
  if (!expectedWorkingDays) expectedWorkingDays = Number(user.requiredWorkingDays) || 22;


  /* =========================
     ⏱️ Working Hours
  ========================= */
  const workingHoursPerDay = (() => {
    if (user.workStartTime && user.workEndTime) {
      const [sh, sm] = user.workStartTime.split(':').map(Number);
      const [eh, em] = user.workEndTime.split(':').map(Number);
      let start = sh * 60 + (sm || 0), end = eh * 60 + (em || 0);
      if (user.isNightShift && end <= start) end += 1440;
      return Math.max(0, (end - start) / 60);
    }
    return Number(user.workingHoursPerDay) || 8;
  })();

  /* =========================
     💰 Salaries
  ========================= */
  const baseSalary  = Number(user.salary || 0);
  const dailySalary = expectedWorkingDays > 0 ? baseSalary / expectedWorkingDays : 0;
  const hourlySalary = workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

  /* =========================
     📑 Daily Summaries
  ========================= */
  // ✅ tenantId في الـ DailyAttendanceSummary query


  // ✅ الصح — UTC midnight عادي لأن date field دايماً UTC midnight




const summaryMap = new Map();

summaries
  .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)) // 👈 الأحدث الأول
  .forEach(s => {
    const key = normalizeDay(s.date, tz).toISOString().slice(0, 10);
    if (!summaryMap.has(key)) summaryMap.set(key, s);
  });

if (summaries.length !== summaryMap.size) {
  console.log("⚠️ DUPLICATE SUMMARIES DETECTED");
}


  /* =========================
     📊 Counters
  ========================= */
  let actualWorkingDays = 0, paidLeaveDays = 0, approvedUnpaidDays = 0, absences = 0;
  let absenceDeduction = 0, lateDeduction = 0, earlyDeduction = 0, transitDeduction = 0;
  let lateDeductionDays = 0, totalLateMinutes = 0;
   let gapDeduction = 0;
   let notEmployedDeduction = 0;
   let scheduledDays   = 0;   // أيام العمل المجدولة في الشهر حسب جدول الموظف
let notEmployedDays = 0;   // منها: أيام قبل التعيين / بعد انتهاء الخدمة

   let historicalDeduction = 0;
   let historicalOvertimeAmount = 0;
   let historicalBonusAmount = 0;

   let remoteWorkingDays = 0;

  const dailyBreakdown  = [];
  const policyTimelineMap = new Map();



//
    const overtimeQuery = { user: userId, 
      //date: { $gte: startDate, $lte: endDate },
    date: { $gte: startDate, $lt: endDate },
    status: 'approved' };
  if (tenantId) overtimeQuery.tenantId = tenantId;

  const overtimeEntries = await OvertimeEntry.find(overtimeQuery).lean();
  const overtimePoliciesUsed = [];


const overtimeMap = new Map();
for (const e of overtimeEntries) {
  const key = normalizeDay(e.date, tz).toISOString().slice(0, 10); // ✅ string

  if (!overtimeMap.has(key)) {
    overtimeMap.set(key, { ot: [], bonus: [] });
  }

  if (e.type === 'EXCEPTIONAL') {
    overtimeMap.get(key).bonus.push(e);
  } else {
    overtimeMap.get(key).ot.push(e);
  }
}




  /* =========================
     🔁 Monthly Loop
  ========================= */
  for (let d = 1; d <= daysInMonth; d++) {


const currentDate = normalizeDay(
  new Date(Date.UTC(year, month - 1, d)),
  tz
);




    const dayTs  = currentDate.toISOString().slice(0, 10); 

  
    const summary     = summaryMap.get(dayTs);


// currentDate = منتصف الليل UTC لليوم ده، فالـ weekday بنحسبه بـ UTC
const hasScheduleList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
const scheduledWeekday = currentDate.toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' });
if (!hasScheduleList || user.workingDaysNames.includes(scheduledWeekday)) scheduledDays++;



    // ============================================================
// 📌 Daily date-specific OT / Bonus
// Display only — does NOT affect any payroll calculation.
// ============================================================
const dayData = overtimeMap.get(dayTs) || { ot: [], bonus: [] };

const dayOT = dayData.ot;
const dayBonus = dayData.bonus;

const dayOTTotal = dayOT.reduce(
  (sum, e) => sum + Number(e.amount || 0),
  0
);

const dayBonusTotal = dayBonus.reduce(
  (sum, e) => sum + Number(e.amount || 0),
  0
);

const attachDailyOvertimeBonus = (row) => {
  row.overtime = {
    total: Number(dayOTTotal.toFixed(2)),
    entries: dayOT
  };

  row.bonus = {
    total: Number(dayBonusTotal.toFixed(2)),
    entries: dayBonus
  };

  row.hasOvertime = dayOT.length > 0;
  row.hasBonus = dayBonus.length > 0;

  return row;
};




    // ✅ فحص فترة التوظيف — أولوية على أي حاجة تانية
    const employedToday = isInsideEmployment(employmentPeriods, currentDate, normalizeDay, tz);

    if (!employedToday) {
      // const isHolidayDay   = holidaysMap.has(dayTs);
      const weekdayName    = currentDate.toLocaleString('en-US', { weekday: 'long', timeZone: tz });
      const hasWorkingList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
      const isDayOff       = hasWorkingList && !user.workingDaysNames.includes(weekdayName);
  // ✅ الأوف الأسبوعي بس: مش يوم شغل أصلاً فمفيش خصم.
  // الهولي داي مبقاش يستثني، لأنه يوم مدفوع للموظف المتوظف فقط.
    // if (isHolidayDay || isDayOff) {
     if (isDayOff) {
        
        dailyBreakdown.push({
          date: currentDate, decisionType: 'NON_WORKING_DAY',
          // nonWorkingReason: isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF',
          nonWorkingReason: 'WEEKLY_OFF',
          deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: 0 }, total: 0,
        });
        continue;
      }

     // ✅ Historical Import — أولوية مطلقة قبل PRE_WORKGUARD نفسه.
      // الشركة استوردت حضور حقيقي لليوم ده قبل بداية WorkGuard → نستخدم المبالغ المعتمدة زي ما هي
      if (summary?.historicalImport?.isHistoricalImport) {
        const hd = summary.historicalImport.deductions || {};
        const historicalTotal = Number(hd.total || 0);

        historicalDeduction += historicalTotal;
historicalOvertimeAmount += Number(summary.historicalImport.overtimeAmount || 0);
        historicalBonusAmount    += Number(summary.historicalImport.bonusAmount || 0);
        // ✅ نفس منطق العدّادات المستخدمة للأيام العادية — عشان attendance bonus/reports تفضل متسقة
        if (summary.decisionType === 'WORKING_DAY') actualWorkingDays++;
        if (summary.decisionType === 'ABSENT_NO_PERMISSION') absences++;
        if (summary.decisionType === 'LEAVE_PAID') paidLeaveDays++;
        if (summary.decisionType === 'LEAVE_UNPAID') approvedUnpaidDays++;
        if ((hd.late || 0) > 0) lateDeductionDays++;
        totalLateMinutes += summary.totalLateMinutes || 0;

        dailyBreakdown.push({
          date: currentDate,
          decisionType: summary.decisionType || 'WORKING_DAY',
          deductions: {
            late: hd.late || 0,
            earlyLeave: hd.earlyLeave || 0,
            transit: hd.transit || 0,
            absence: hd.absence || 0,
            gap: hd.gap || 0,
            notEmployed: 0,
          },
          overtime: { total: Number(summary.historicalImport.overtimeAmount || 0), entries: [] },
          bonus:    { total: Number(summary.historicalImport.bonusAmount || 0), entries: [] },
          total: historicalTotal,
          isHistoricalImport: true,
        });
        continue;
      }

      // ✅ PRE_WORKGUARD — الموظف كان موظف فعليًا (Original Employment) لكن WorkGuard لسه ما كانش بيتابعه في اليوم ده،
      // ومفيش داتا تاريخية مستوردة تغطي اليوم ده (لو الشركة اختارت Basic onboarding من غير migration)
      const isPreWorkGuard =
        originalStart && firstTrackedStart &&
        currentDate.getTime() >= originalStart.getTime() &&
        currentDate.getTime() <  firstTrackedStart.getTime();

      if (isPreWorkGuard) {
        dailyBreakdown.push({
          date: currentDate, decisionType: 'PRE_WORKGUARD',
          deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: 0 }, total: 0,
        });
        continue;
      }

      // ✅ يوم عمل فعلي حسب جدول الموظف، لكنه لسه ملحقش يتوظف أو خرج بالفعل (لا الشركة ولا WorkGuard)
      // ⚠️ نجمّع القيمة الخام (dailySalary غير مقرّبة) لتفادي تراكم فروق التقريب
      // على مستوى الشهر كامل — نفس نمط absence بالظبط. التقريب بس وقت العرض.
      notEmployedDeduction += dailySalary;
      notEmployedDays++;
 
      const notEmployedDisplay = Number(dailySalary.toFixed(2));
      dailyBreakdown.push({
        date: currentDate, decisionType: 'NOT_EMPLOYED',
        deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: notEmployedDisplay },
        total: notEmployedDisplay,
      });
      continue;
    }

    // No summary + holiday
    if (!summary && holidaysMap.has(dayTs)) {
      const holiday = holidaysMap.get(dayTs);
      dailyBreakdown.push({ date: currentDate, decisionType: 'NON_WORKING_DAY', nonWorkingReason: 'HOLIDAY', holiday: { id: holiday._id, name: holiday.name, scope: holiday.scope }, deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 }, total: 0 });
      continue;
    }

    // No summary + not holiday
    if (!summary) {
      dailyBreakdown.push({ date: currentDate, decisionType: 'NO_DATA', deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 }, total: 0 });
      continue;
    }

    const snap     = summary.attendancePolicySnapshot;
    const decision = resolveDecision(summary);

    // ✅ NO_DATA صريح — منعًا لسقوطه في قسم Working Day الافتراضي بدون خصم
    if (decision === 'NO_DATA') {
      dailyBreakdown.push({
        date: currentDate, decisionType: 'NO_DATA',
        deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: 0 }, total: 0,
      });
      continue;
    }

    // Policy timeline
    if (snap?.policyId && snap?.version != null) {
      const key = `${snap.policyId}_${snap.version}`;

      
      if (!policyTimelineMap.has(key)) {

        //let policyTZ = tz;
        
    // ✅ TZ السياسة من الـ snapshot نفسه (اتحفظ في attendancePolicySnapshot)
    // let policyTZ = snap.timezone || tz;
let policyTZ = snap.timezone || 'UTC';


      // ✅ اسم الفرع بيتحسب مرة واحدة هنا وقت الـ calc نفسه، ويتحفظ
      // ثابت جوه policyTimeline — عشان تقارير الشهور القديمة تفضل
      // عارضة اسم الفرع زي ما كان وقتها، حتى لو الفرع اتغيّر اسمه بعد كده
      let branchNameSnapshot = null;

if (snap?.scope === 'branch' && snap?.scopeId) {
  const matchedBranch = (summary.branchesVisited || []).find(
    b => String(b.branch) === String(snap.scopeId)
  );

  branchNameSnapshot = matchedBranch?.name || null;
}

    

        policyTimelineMap.set(key, { policyId: snap.policyId,
          name: snap.name || 'Attendance Policy',
           version: snap.version,
           effectiveFrom: snap.effectiveFrom || currentDate,
         effectiveTo: snap.effectiveTo || null,
            scope: snap.scope, scopeId: snap.scopeId, role: snap.role,
            branchName: branchNameSnapshot, from: currentDate, to: currentDate, grace: snap.grace, rates: snap.rates, absence: snap.absence,
          gap: {
    minutes: snap.grace?.gapMinutes || 0,
    rate: snap.rates?.gapPerMinute || 0
  },

  late: {
    grace: snap.grace?.lateMinutes || 0,
    rate: snap.rates?.latePerMinute || 0
  },

  earlyLeave: {
    grace: snap.grace?.earlyLeaveMinutes || 0,
    rate: snap.rates?.earlyLeavePerMinute || 0
  },

  transit: {
    rate: snap.rates?.transitPerMinute || 0
  },
          
          
          
          timezone: policyTZ });
      } else {
        policyTimelineMap.get(key).to = currentDate;
      }
    }

 


const row = attachDailyOvertimeBonus({
  date: currentDate,
  decisionType: decision,

  hasCheckIn: !!summary.hasCheckIn,
  hasCheckOut: !!summary.hasCheckOut,

  firstCheckInTime: summary.firstCheckInTime || null,
  lastCheckOutTime: summary.lastCheckOutTime || null,

  firstCheckInTimezone: summary.firstCheckInTimezone || null,
  lastCheckOutTimezone: summary.lastCheckOutTimezone || null,
  shiftTimezone: summary.shiftTimezone || null,

  // ✅ Branches visited during this day
  branchesVisited:
    (summary.branchesVisited || []).map(branch => ({
      id: branch.branch || null,
      name: branch.name || null,
      timezone: branch.timezone || null,
    })),

  // ✅ Transit details
  transits:
    (summary.transits || []).map(transit => ({
      fromBranchName: transit.fromBranchName || null,
      toBranchName: transit.toBranchName || null,
      gapMinutes: Number(transit.gapMinutes || 0),
      threshold: Number(transit.threshold || 0),
      deductionMinutes: Number(transit.deductionMinutes || 0),
      paid: transit.paid ?? false,
    })),

  // ✅ Snapshot of notes belonging to individual Attendance records
 attendanceRecords:
  (summary.records || [])
    .map(recordId =>
      attendanceById.get(String(recordId))
    )
    .filter(Boolean)
    .map(record => ({
      id: String(record._id),

      checkInTime: record.checkInTime || null,
      checkOutTime: record.checkOutTime || null,

      branchId: record.branch?._id
        ? String(record.branch._id)
        : record.branch
          ? String(record.branch)
          : null,

      branchName:
        record.branch?.name || null,

      branchTimezone:
        record.branch?.timezone || null,

      workMode:
        record.workMode || 'ONSITE',

      notes:
        Array.isArray(record.notes)
          ? record.notes
          : [],

      adminNotes:
        Array.isArray(record.adminNotes)
          ? record.adminNotes
          : [],

      invalidated:
        !!record.invalidated,

      invalidatedReason:
        record.invalidatedReason || null,
      invalidatedAt:
        record.invalidatedAt || null,
      adminOverride:
        record.adminOverride || null,
    })),

// ── Attendance deduction minutes snapshot ──
totalLateMinutes:
  Number(summary.totalLateMinutes || 0),

totalEarlyLeaveMinutes:
  Number(summary.totalEarlyLeaveMinutes || 0),

totalTransitDeductionMinutes:
  Number(summary.totalTransitDeductionMinutes || 0),
  // ── Break / gap snapshot ──
totalGapMinutes:
  Number(summary.totalGapMinutes || 0),
totalGapDeductionMinutes:
  Number(summary.totalGapDeductionMinutes || 0),
gaps:
  summary.gaps || [],

  // Attendance details snapshot
  earlyArrivalMinutes: Number(summary.earlyArrivalMinutes || 0),
  lateDepartureMinutes: Number(summary.lateDepartureMinutes || 0),

  breakTime: {
    minutes: Number(summary.totalGapMinutes || 0),
    gaps: summary.gaps || [],
  },


// ── Notes snapshot ──
adminNotes:
  summary.adminNotes || [],
  notes: summary.adminNotes || [],

  deductions: {
    late: 0,
    earlyLeave: 0,
    transit: 0,
    absence: 0,
    gap: 0,
    notEmployed: 0,
    total: 0,
  },

  total: 0,

  workMode: summary.workMode === 'REMOTE' ? 'REMOTE' : 'ONSITE',

  nonWorkingReason:
    decision === 'NON_WORKING_DAY'
      ? (summary.nonWorkingReason || 'WEEKLY_OFF')
      : null,
});

    /* ===== Absence / Unpaid Leave ===== */
    if (decision === 'ABSENT_NO_PERMISSION' || decision === 'LEAVE_UNPAID') {
      const isHolidayDay    = holidaysMap.has(dayTs);
      // const weekdayName     = currentDate.toLocaleString('en-US', { weekday: 'long' });
  const weekdayName = currentDate.toLocaleString('en-US', {
  weekday: 'long',
  timeZone: tz
});
      const hasWorkingList  = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
      const isDayOff        = hasWorkingList && !user.workingDaysNames.includes(weekdayName);

      if (isHolidayDay || isDayOff) {
        row.decisionType     = 'NON_WORKING_DAY';
        row.nonWorkingReason = isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF';
        dailyBreakdown.push(row);
        continue;
      }

     
    let absenceAmount = 0;

    if (decision === 'LEAVE_UNPAID') {
      // إجازة معتمدة غير مدفوعة: يوم واحد دايمًا، مستقلة عن سياسة الغياب
      absenceAmount = dailySalary;
    } else if (!snap?.absence?.deductSalary) {
      absenceAmount = 0;
    } else if (snap?.absence?.paid) {
      absenceAmount = 0;
    } else {
      absenceAmount = dailySalary * (snap?.absence?.dayRate ?? 1);
    }
    // let absenceAmount = 0;

    // // ❗ لو مفيش خصم أصلاً
    //  if (!snap?.absence?.deductSalary) {
    //        absenceAmount = 0;

    //          // ❗ لو Paid Absence
    //        } else if (snap?.absence?.paid) {
    //          absenceAmount = 0;
   
    //           // ❗ لو Unpaid
    //         } else {
    //          const dayRate = snap?.absence?.dayRate ?? 1;
    //          absenceAmount = dailySalary * dayRate;
    //    }

absenceDeduction      += absenceAmount;
row.deductions.absence = Number(absenceAmount.toFixed(2));


      row.total   = row.deductions.absence;
      if (decision === 'ABSENT_NO_PERMISSION') absences++;
      if (decision === 'LEAVE_UNPAID')         approvedUnpaidDays++;
      dailyBreakdown.push(row);
      continue;
    }

    /* ===== Non-working / Paid Leave ===== */
    if (decision === 'NON_WORKING_DAY') { dailyBreakdown.push(row); continue; }
    if (decision === 'LEAVE_PAID')      { paidLeaveDays++; dailyBreakdown.push(row); continue; }

    /* ===== Working Day ===== */
    actualWorkingDays++;
    if (summary.workMode === 'REMOTE') remoteWorkingDays++;

    const rates = snap?.rates || {};
    const late    = ((summary.totalLateMinutes        || 0) / 60) * hourlySalary * (rates.latePerMinute        || 0);
    const early   = ((summary.totalEarlyLeaveMinutes  || 0) / 60) * hourlySalary * (rates.earlyLeavePerMinute  || 0);
    const transit = ((summary.totalTransitDeductionMinutes || 0) / 60) * hourlySalary * (rates.transitPerMinute || 0);

    const gapMinutes = summary.totalGapMinutes || 0;
const gapRate    = rates.gapPerMinute || 0;

const gapAmount  = (gapMinutes / 60) * hourlySalary * gapRate;




    totalLateMinutes += summary.totalLateMinutes || 0;
    if ((summary.totalLateMinutes || 0) > 0) lateDeductionDays++;

    lateDeduction    += late;
    earlyDeduction   += early;
    transitDeduction += transit;
    // gapDeduction += gap;
gapDeduction += gapAmount;
    row.deductions.late      = Number(late.toFixed(2));
    row.deductions.earlyLeave = Number(early.toFixed(2));
    row.deductions.transit   = Number(transit.toFixed(2));
    row.deductions.gap = Number(gapAmount.toFixed(2));

row.gap = gapMinutes > 0 ? {
  minutes: gapMinutes,
  rate: gapRate,
  amount: Number(gapAmount.toFixed(2))
} : null;

    row.total = Number((row.deductions.late + row.deductions.earlyLeave + row.deductions.transit +
    row.deductions.gap).toFixed(2));



    dailyBreakdown.push(row);
  }

  /* =========================
     🧮 Total Deductions
  ========================= */
  const totalDeductions = absenceDeduction + lateDeduction + earlyDeduction + transitDeduction +
  gapDeduction + notEmployedDeduction + historicalDeduction;


  /* =========================
     ⏱️ OVERTIME
  ========================= */
  // ✅ tenantId في الـ OvertimeEntry query


  let totalOvertimeMinutes = 0;
  for (const entry of overtimeEntries) {
    if (entry.type === 'EXCEPTIONAL') continue;
    totalOvertimeMinutes += entry.cappedMinutes || 0;
  }

  // ✅ tenantId ممرر لـ getEffectiveOvertimePolicy

  //يعرف دوره monthlyCap.maxHoursovertime الحقيقي اتحسب واتخزن قبل كدا
  const overtimePolicy = await getEffectiveOvertimePolicy({
     tenantId,
      userId,
      role: user.role,
       departmentId: user.departments || null, 
     departmentId:   effectiveDeptId,
    //branchId: effectiveBranchId,
    branchId: policyBranchId,
     isMultiBranchOvertimeDay: false,   // في الـ payroll مش بنعرف
  isMultiDepartmentUser, 
  });


  let overtimePolicySnapshot = [];

if (overtimePolicy) {
  overtimePolicySnapshot.push({
    policyId: overtimePolicy._id,
    name: overtimePolicy.name || 'Overtime Policy',

    version: overtimePolicy.version || 1,

    timezone:
      overtimePolicy._timezone || 'UTC',

    scope: overtimePolicy.scope || 'global',

    scopeId:
      overtimePolicy.scopeId || null,

    role:
      overtimePolicy.role || null,

    monthlyCap:
      overtimePolicy.monthlyCap || null,

    overtimeTypes:
      overtimePolicy.overtimeTypes || [],

    active:
      overtimePolicy.active,

    capturedAt: new Date(),
  });
}



  let paidOvertimeMinutes = totalOvertimeMinutes;
  if (overtimePolicy?.monthlyCap?.enabled && Number.isFinite(overtimePolicy.monthlyCap.maxHours)) {
    paidOvertimeMinutes = Math.min(totalOvertimeMinutes, overtimePolicy.monthlyCap.maxHours * 60);
  }

  const paymentRatio = totalOvertimeMinutes > 0 ? paidOvertimeMinutes / totalOvertimeMinutes : 1;

  let totalOvertimeAmount = 0;
  const overtimeBreakdown = [];
  for (const entry of overtimeEntries) {

if (entry.policySnapshot) {

  const exists = overtimePoliciesUsed.some(
    p =>
      String(p.policyId) ===
        String(entry.policySnapshot.policyId)
      &&
      String(p.version) ===
        String(entry.policySnapshot.version)
  );

  if (!exists) {
    overtimePoliciesUsed.push({
      ...entry.policySnapshot
    });
  }
}

    if (entry.type === 'EXCEPTIONAL') continue;
    const adjustedAmount = entry.amount * paymentRatio;
    
    totalOvertimeAmount += adjustedAmount;
    overtimeBreakdown.push({ date: entry.date, type: entry.type, minutes: Math.round(entry.cappedMinutes * paymentRatio), multiplier: entry.multiplier, rateType: entry.rateType, amount: Number(adjustedAmount.toFixed(2)), source: entry.source, notes: entry.notes || null ,
       policySnapshot:
    entry.policySnapshot || null
    });
    
  }

  
  if (historicalOvertimeAmount > 0) {
    totalOvertimeAmount += historicalOvertimeAmount;
    overtimeBreakdown.push({
      date: null, type: 'HISTORICAL_IMPORT', minutes: null, multiplier: null, rateType: null,
      amount: Number(historicalOvertimeAmount.toFixed(2)), source: 'historical_import',
      notes: 'Aggregated overtime from imported historical attendance (pre-WorkGuard days)',
      policySnapshot: null,
    });
  }
//

  const employedScheduledDays = Math.max(0, scheduledDays - notEmployedDays);
const employmentRatio =
  scheduledDays > 0 ? employedScheduledDays / scheduledDays : 1;


  /* =========================
     🎁 BONUS
  ========================= */
  // ✅ tenantId ممرر لـ getEffectiveBonusPolicy
  const bonusPolicy = await getEffectiveBonusPolicy({
    tenantId, userId, role: user.role,
    
    //departmentId: user.departments || null, 

    departmentId:   effectiveDeptId,  
    branchId: policyBranchId,
    //branchId: effectiveBranchId,
    isMultiBranchDay:      false,
  isMultiDepartmentUser,  
  });

    // ✅ اسم الفرع بيتحسب مرة واحدة هنا (لو السياسة scope='branch')، ويتحفظ
  // ثابت جوه كل bonusSnapshot — نفس مبدأ سياسة الحضور بالظبط
  let bonusBranchName = null;
  if (bonusPolicy?.scope === 'branch' && bonusPolicy?.scopeId) {
    const bonusBranchDoc = options.branchesById?.get(String(bonusPolicy.scopeId))
  ?? await Branch.findById(bonusPolicy.scopeId).select('name').lean();
  
    bonusBranchName = bonusBranchDoc?.name || null;
  }

  let bonusPolicySnapshot = null;
  if (bonusPolicy) {
    bonusPolicySnapshot = { policyId: bonusPolicy._id, name: bonusPolicy.name, version: bonusPolicy.version, scope: bonusPolicy.scope, scopeId: bonusPolicy.scopeId, resolvedScope: bonusPolicy._resolvedScope, capturedAt: normalizeDay(new Date(), tz) };
  }

  let totalBonusAmount = 0;
  const bonusBreakdown = [];
const bonusPoliciesUsed = [];
 
if (bonusPolicy) {
  // snapshot ثابت للسياسة وقت الحساب
  const policySnapshot = () => ({
    policyId:       bonusPolicy._id,
    name:           bonusPolicy.name,
    version:        bonusPolicy.version || 1,
    scope:          bonusPolicy.scope,
    scopeId:        bonusPolicy.scopeId || null,
    role:           bonusPolicy.role || null,
    branchName:     bonusBranchName,
    effectiveFrom:  bonusPolicy.effectiveFrom || null,
    effectiveTo:    bonusPolicy.effectiveTo || null,
    timezone:       bonusPolicy._timezone || tenantTZ,
    timezoneSource: bonusPolicy._timezoneSource || 'tenant',
    rules:          bonusPolicy.rules || {},
    capturedAt:     new Date(),
  });

  // يضيف بونص واحد (بعد تطبيق قاعدة الشهر الجزئي) للإجمالي والـ breakdown والـ timeline
  const addPolicyBonus = ({ type, fallbackName, rule, fullAmount, note }) => {
    const full   = Number(fullAmount) || 0;
    const factor = partialMonthFactor(rule, employmentRatio);
    const amount = Number((full * factor).toFixed(2));
    if (!(amount > 0)) return;

    const snapshot = policySnapshot();
    const listed = bonusPoliciesUsed.some(
      (p) => String(p.policyId) === String(snapshot.policyId) &&
             String(p.version)  === String(snapshot.version)
    );
    if (!listed) bonusPoliciesUsed.push(snapshot);

    const prorated = factor < 1;
    totalBonusAmount += amount;

    bonusBreakdown.push({
      type,
      policyName: bonusPolicy.name || fallbackName,
      amount,
      policySnapshot: snapshot,
      status: 'approved',
      date: new Date(),
      notes: prorated
        ? `${note} — prorated ${Math.round(factor * 100)}% (employed ${employedScheduledDays} of ${scheduledDays} scheduled working days)`
        : note,
      ...(prorated && {
        proration: {
          factor: Number(factor.toFixed(4)),
          employedDays: employedScheduledDays,
          scheduledDays,
          fullAmount: Number(full.toFixed(2)),
        },
      }),
    });
  };

  // Attendance Bonus
  const ab = bonusPolicy.rules?.attendanceBonus;
  if (ab?.enabled) {
    const c = ab.condition || {};
    const qualifies =
      absences           <= (c.maxAbsences         ?? 0)        &&
      lateDeductionDays  <= (c.maxLateDays         ?? Infinity) &&
      totalLateMinutes   <= (c.maxLateMinutesTotal ?? Infinity) &&
      approvedUnpaidDays <= (c.maxUnpaidDays       ?? Infinity);

    if (qualifies) {
      addPolicyBonus({
        type: 'ATTENDANCE_BONUS',
        fallbackName: 'Attendance Bonus',
        rule: ab,
        fullAmount: ab.reward.type === 'fixed'
          ? ab.reward.value
          : baseSalary * (ab.reward.value / 100),
        note: 'Attendance bonus generated automatically',
      });
    }
  }

  // Fixed Bonus
  const fb = bonusPolicy.rules?.fixedBonus;
  if (fb?.enabled) {
    const qualifies =
      fb.condition === 'always' ||
      (fb.condition === 'active_only' && approvedUnpaidDays === 0);

    if (qualifies) {
      addPolicyBonus({
        type: 'FIXED_BONUS',
        fallbackName: 'Fixed Monthly Bonus',
        rule: fb,
        fullAmount: fb.amount,
        note: 'Fixed monthly bonus',
      });
    }
  }
}


//   if (bonusPolicy) {
//     // Attendance Bonus
//     const ab = bonusPolicy.rules?.attendanceBonus;
//     if (ab?.enabled) {
//       const qualifies =
//         absences           <= (ab.condition.maxAbsences        ?? 0)        &&
//         lateDeductionDays  <= (ab.condition.maxLateDays        ?? Infinity) &&
//         totalLateMinutes   <= (ab.condition.maxLateMinutesTotal ?? Infinity) &&
//         approvedUnpaidDays <= (ab.condition.maxUnpaidDays      ?? Infinity);
// if (qualifies) {

//   const bonusAmount =
//     ab.reward.type === 'fixed'
//       ? ab.reward.value
//       : baseSalary * (ab.reward.value / 100);

//   totalBonusAmount += bonusAmount;

//   // ✅ immutable snapshot
//   const bonusSnapshot = {
//     policyId: bonusPolicy._id,

//     name: bonusPolicy.name,

//     version: bonusPolicy.version || 1,

//     scope: bonusPolicy.scope,

//     scopeId: bonusPolicy.scopeId || null,

//     role: bonusPolicy.role || null,
//     branchName: bonusBranchName,
//     effectiveFrom:
//       bonusPolicy.effectiveFrom || null,

//     effectiveTo:
//       bonusPolicy.effectiveTo || null,

//     timezone:
//       bonusPolicy._timezone || tenantTZ,

//     timezoneSource:
//       bonusPolicy._timezoneSource || 'tenant',

//     rules:
//       bonusPolicy.rules || {},

//     capturedAt: new Date(),
//   };

//   // ✅ policy timeline
//   const exists = bonusPoliciesUsed.some(
//     p =>
//       String(p.policyId) ===
//         String(bonusSnapshot.policyId)
//       &&
//       String(p.version) ===
//         String(bonusSnapshot.version)
//   );

//   if (!exists) {
//     bonusPoliciesUsed.push(bonusSnapshot);
//   }

//   bonusBreakdown.push({
//     type: 'ATTENDANCE_BONUS',

//     policyName:
//       bonusPolicy.name || 'Attendance Bonus',

//     amount:
//       Number(bonusAmount.toFixed(2)),

//     policySnapshot: bonusSnapshot,

//     status: 'approved',

//     date: new Date(),

//     notes:
//       'Attendance bonus generated automatically',
//   });
// }
//     }



//     // Fixed Bonus
//     const fb = bonusPolicy.rules?.fixedBonus;
//     if (fb?.enabled) {
//       const qualifies = fb.condition === 'always' || (fb.condition === 'active_only' && approvedUnpaidDays === 0);
//       if (qualifies) {
//         totalBonusAmount += fb.amount;
//         const bonusSnapshot = {
//   policyId: bonusPolicy._id,

//   name: bonusPolicy.name,

//   version: bonusPolicy.version || 1,

//   scope: bonusPolicy.scope,

//   scopeId: bonusPolicy.scopeId || null,

//   role: bonusPolicy.role || null,
//   branchName: bonusBranchName,
//   effectiveFrom:
//     bonusPolicy.effectiveFrom || null,

//   effectiveTo:
//     bonusPolicy.effectiveTo || null,

//   timezone:
//     bonusPolicy._timezone || tenantTZ,

//   timezoneSource:
//     bonusPolicy._timezoneSource || 'tenant',

//   rules:
//     bonusPolicy.rules || {},

//   capturedAt: new Date(),
// };

// const exists = bonusPoliciesUsed.some(
//   p =>
//     String(p.policyId) ===
//       String(bonusSnapshot.policyId)
//     &&
//     String(p.version) ===
//       String(bonusSnapshot.version)
// );

// if (!exists) {
//   bonusPoliciesUsed.push(bonusSnapshot);
// }


//        bonusBreakdown.push({
//   type: 'FIXED_BONUS',

//   policyName:
//     bonusPolicy.name || 'Fixed Monthly Bonus',

//   amount:
//     Number(fb.amount.toFixed(2)),
// policySnapshot: {
//   policyId: bonusPolicy._id,

//   name: bonusPolicy.name,

//   version: bonusPolicy.version || 1,

//   scope: bonusPolicy.scope,

//   scopeId: bonusPolicy.scopeId || null,

//   role: bonusPolicy.role || null,

//   effectiveFrom:
//     bonusPolicy.effectiveFrom || null,

//   effectiveTo:
//     bonusPolicy.effectiveTo || null,

//   timezone:
//     bonusPolicy._timezone || tenantTZ,

//   timezoneSource:
//     bonusPolicy._timezoneSource || 'tenant',

//   rules:
//     bonusPolicy.rules || {},

//   capturedAt: new Date(),
// },
//   status: 'approved',

//   date: new Date(),

//   notes:
//     'Fixed monthly bonus',
// });
//       }
//     }
//   }

  

  // Exceptional Bonus
  const exceptionalEntries = overtimeEntries.filter(e => e.type === 'EXCEPTIONAL');
  const exceptionalTotal   = exceptionalEntries.reduce((sum, e) => sum + e.amount, 0);
  totalBonusAmount += exceptionalTotal;
  for (const e of exceptionalEntries) {
  bonusBreakdown.push({
  type: 'EXCEPTIONAL',

  policyName:
    'Exceptional Bonus',

  amount:
    Number(e.amount.toFixed(2)),

  notes:
    e.notes || null,

  status:
    e.status || 'approved',
policySnapshot: {
  name: 'Exceptional Bonus',
  type: 'manual',
  timezone:
      e.timezoneSnapshot?.timezone ||
      null,

    timezoneSource:
      e.timezoneSnapshot?.source ||
      null,

    capturedAt:
      e.timezoneSnapshot?.capturedAt ||
      null,
  // capturedAt: new Date(),
},
  date:
    e.date,
});
  }


  // ✅ إضافة أي Bonus مستورد تاريخيًا (أيام قبل WorkGuard) لإجمالي الشهر
  if (historicalBonusAmount > 0) {
    totalBonusAmount += historicalBonusAmount;
    bonusBreakdown.push({
      type: 'HISTORICAL_IMPORT', policyName: 'Historical Import',
      amount: Number(historicalBonusAmount.toFixed(2)),
      notes: 'Aggregated bonus from imported historical attendance (pre-WorkGuard days)',
      status: 'approved', policySnapshot: null, date: null,
    });
  }




  //allowance
  const allowanceCtx = options.allowanceCtx
  || await loadAllowanceContext({ tenantId, year, month });

const allowances = calcAllowances(
  resolveUserAllowances(allowanceCtx, user).applied,
  {
    baseSalary, employmentRatio, expectedWorkingDays,
    actualWorkingDays, remoteWorkingDays, paidLeaveDays,
    absences, approvedUnpaidDays,
  }
);


  /* =========================
     🧮 Net Salary
  ========================= */
  const netBeforeAdvances =
  baseSalary - totalDeductions + totalOvertimeAmount + totalBonusAmount + allowances.total;

const advances = await calcAdvanceDeductions({
  tenantId, userId, year, month, available: netBeforeAdvances,
  currency: user.currency || null,
});
const netSalary = netBeforeAdvances - advances.total;

  /* =========================
     📤 Result
  ========================= */
  return {
    period: { year, month },
    userId,
    baseSalary:   Number(baseSalary.toFixed(2)),
    dailySalary:  Number(dailySalary.toFixed(2)),
    hourlySalary: Number(hourlySalary.toFixed(2)),
    expectedWorkingDays,
    actualWorkingDays,
  deductions: {
      absence:     Number(absenceDeduction.toFixed(2)),
      late:        Number(lateDeduction.toFixed(2)),
      earlyLeave:  Number(earlyDeduction.toFixed(2)),
      transit:     Number(transitDeduction.toFixed(2)),
      gap:         Number(gapDeduction.toFixed(2)),
      notEmployed: Number(notEmployedDeduction.toFixed(2)),
      historical:  Number(historicalDeduction.toFixed(2)),

      total:       Number(totalDeductions.toFixed(2)),
    },
    // overtime: {
    //   total:         Number(totalOvertimeAmount.toFixed(2)),
    //   actualMinutes: totalOvertimeMinutes,
    //   paidMinutes:   paidOvertimeMinutes,
    //   breakdown:     overtimeBreakdown,
      
    // },
    
overtime: {
  total:         Number(totalOvertimeAmount.toFixed(2)),
  actualMinutes: totalOvertimeMinutes,
  paidMinutes:   paidOvertimeMinutes,

  breakdown:
    overtimeBreakdown,
// policyTimeline:
//     overtimePolicySnapshot,
 policyTimeline: overtimePoliciesUsed,

},


    bonus: {
      total:     Number(totalBonusAmount.toFixed(2)),
      breakdown: bonusBreakdown,
 policyTimeline: bonusPoliciesUsed,
 
    
    },

    advances: {
  total:     Number(advances.total.toFixed(2)),
  breakdown: advances.breakdown,
},

currency: user.currency || null,

payrollBranch: user.payrollBranch || user.branches?.[0] || null,

allowances: { total: Number(allowances.total.toFixed(2)), breakdown: allowances.breakdown },

    netSalary: Number(netSalary.toFixed(2)),
    bonusPolicySnapshot,
    // overtimePolicySnapshot,
    details: { paidLeaveDays, approvedUnpaidDays, absences, lateDeductionDays },
    audit: {
      daily:    dailyBreakdown,
      policies: Array.from(policyTimelineMap.values()).sort((a, b) => new Date(a.from) - new Date(b.from)),
      source:   'DailyAttendanceSummary',
    },
    // generatedAt: normalizeDay(new Date(), tz)
    
    generatedAt: new Date(),
  };
}

module.exports = calcPayrollForUser;