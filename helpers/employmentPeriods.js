// helpers/employmentPeriods.js
// ده مصدر الحقيقة الوحيد لمنطق "هل الموظف كان متوظف في اليوم ده" — مستخرج بنفس المنطق الموجود في recalculateDayForUser.js
function getEmploymentPeriods(user) {
  if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
    return user.employmentHistory
      .filter(h => h.startDate)
      .map(h => ({
        start: new Date(h.startDate),
        end: h.endDate ? new Date(h.endDate) : null,
        status: h.status,
        startTimezoneSnapshot: h.startTimezoneSnapshot || null,
        endTimezoneSnapshot:   h.endTimezoneSnapshot   || null,
      }));
  }
  return [{
    start: new Date(user.createdAt),
    end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null,
    status: 'active',
    startTimezoneSnapshot: null,
    endTimezoneSnapshot: null,
  }];
}

// ✅ نفس المنطق بالظبط المستخدم سابقًا جوه recalculateDayForUser.js
function isInsideEmployment(periods, dayDate, normalizeDay, fallbackTZ) {
  const dayTs = dayDate.getTime();
  return periods.some(p => {
    const startDay = normalizeDay(p.start, p.startTimezoneSnapshot || fallbackTZ);
    const endDay    = p.end ? normalizeDay(p.end, p.endTimezoneSnapshot || fallbackTZ) : null;
    if (!startDay) return false;
    const startTs = startDay.getTime();
    const endTs   = endDay ? endDay.getTime() : Infinity;
    return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
  });
}


// ✅ يحدد هل شهر معين "مكتمل" برة WorkGuard ويصلح لـ Historical Import،
// أم إنه شهر الانتقال (أو بعده) واللي WorkGuard المفروض يحسبه هو بنفسه.
// بيتستخدم عند بناء شاشة الـ Historical Import لمنع تعارض الـ unique index
// على PayrollRun (tenantId+user+year+month) بين الداتا المستوردة والداتا المحسوبة.
function isMonthEligibleForHistoricalImport(user, year, month) {
  const workGuardStart = user.employmentStartDate ? new Date(user.employmentStartDate) : null;
  if (!workGuardStart) return true; // مفيش employmentStartDate → مفيش قيد، نادرة

  // آخر يوم في الشهر المطلوب استيراده
  const requestedMonthEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

  // لازم الشهر المطلوب يكون خلص بالكامل *قبل* الشهر اللي بدأ فيه WorkGuard
  const workGuardStartMonthBegin = new Date(Date.UTC(
    workGuardStart.getUTCFullYear(), workGuardStart.getUTCMonth(), 1
  ));

  return requestedMonthEnd.getTime() < workGuardStartMonthBegin.getTime();
}

// ✅ يوم مؤهل للـ Historical Attendance Import لو قبل بداية تتبع WorkGuard للموظف بس
// (بعد ما WorkGuard يبدأ، الـ check-in/out الفعلي هو مصدر الحقيقة الوحيد — مفيش استيراد يدوي يزاحمه)
function isDayEligibleForHistoricalAttendanceImport(user, date) {
  if (!user.employmentStartDate) return true;
  return new Date(date).getTime() < new Date(user.employmentStartDate).getTime();
}


// ✅ يحدد هل الموظف كان داخل فترة توظيف خلال أي جزء من الشهر المطلوب.
// مهم للـ Payroll:
// - موظف Active طوال الشهر → يدخل.
// - موظف اتفصل في نص الشهر → يدخل في هذا الشهر.
// - موظف اتفصل قبل بداية الشهر → لا يدخل.
// - موظف اتوظف في نص الشهر → يدخل في هذا الشهر.
// - Rehire خلال الشهر → يدخل.
// - لا نعتمد على currentEmploymentStatus أو isActive هنا.
//   employmentHistory هو مصدر الحقيقة التاريخي.

function isInsideEmploymentMonth(
  user,
  year,
  month,
  normalizeDay,
  fallbackTZ
) {
  const periods = getEmploymentPeriods(user);

  // بداية الشهر
  const monthStart = normalizeDay(
    new Date(Date.UTC(year, month - 1, 1)),
    fallbackTZ
  );

  // بداية الشهر التالي — exclusive
  const nextMonthStart = normalizeDay(
    new Date(Date.UTC(year, month, 1)),
    fallbackTZ
  );

  return periods.some((p) => {
    if (!p.start) return false;

    const startDay = normalizeDay(
      p.start,
      p.startTimezoneSnapshot || fallbackTZ
    );

    const endDay = p.end
      ? normalizeDay(
          p.end,
          p.endTimezoneSnapshot || fallbackTZ
        )
      : null;

    if (!startDay) return false;

    /*
     * يوجد overlap بين فترة التوظيف والشهر
     * إذا:
     *
     * start < nextMonthStart
     * AND
     * end >= monthStart
     *
     * لو end = null → الفترة ما زالت مفتوحة.
     */
    const startsBeforeMonthEnds =
      startDay.getTime() < nextMonthStart.getTime();

    const endsAfterMonthStarts =
      !endDay ||
      endDay.getTime() >= monthStart.getTime();

    return (
      startsBeforeMonthEnds &&
      endsAfterMonthStarts
    );
  });
}

module.exports = {
  getEmploymentPeriods,
  isInsideEmployment,
  isMonthEligibleForHistoricalImport,
  isDayEligibleForHistoricalAttendanceImport,
  isInsideEmploymentMonth,
};