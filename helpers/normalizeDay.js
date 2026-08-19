// // helpers/normalizeDay.js
// module.exports = function normalizeDay(date) {
//   const d = new Date(date);
//   d.setHours(0, 0, 0, 0);
//   return d;
// };



// helpers/normalizeDay.js
/*✔️ تاخد أي تاريخ
✔️ تحوله ليوم حسب timezone
✔️timezone per record per event
✔️ ترجعه UTC ثابت
✔️ مفيش اعتماد على السيرفر
✔️ safe لأي input*/
const User = require('../models/User');
const Branch = require('../models/Branch');
function normalizeDay(date, timezone = 'UTC') {
  if (!date) return null;

  const d = new Date(date);
  if (isNaN(d.getTime())) return null;

  const tz = timezone || 'UTC';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  // ✅ UTC midnight للتاريخ نفسه حسب الـ timezone
  // مثال Cairo: '2025-04-03' → 2025-04-03T00:00:00.000Z
  // return new Date(`${map.year}-${map.month}-${map.day}T00:00:00.000Z`);
  return new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day)));

}


// ✅ بترجع الـ boundaries الحقيقية لليوم في الـ timezone
// summaryDate → UTC midnight للتاريخ (للحفظ في DB والـ queries على date field)
// queryStart  → بداية اليوم الحقيقية UTC (للـ checkInTime query)
// queryEnd    → نهاية اليوم الحقيقية UTC (للـ checkInTime query)

// ✅ يحسب الـ offset بشكل صح بدون اعتماد على السيرفر
function getTimezoneOffsetMinutes(utcDate, timezone) {
  const utc = new Date(utcDate);

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year:     'numeric',
    month:    '2-digit',
    day:      '2-digit',
    hour:     '2-digit',
    minute:   '2-digit',
    second:   '2-digit',
    hour12:   false,
  }).formatToParts(utc);

  const p = {};
  for (const part of parts) {
    if (part.type !== 'literal') p[part.type] = part.value;
  }

  const localAsUTC = new Date(Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour),
    Number(p.minute),
    Number(p.second),
  ));

  return Math.round((localAsUTC - utc) / 60000);
}

function getDayBoundaries(date, timezone = 'UTC') {
  const tz          = timezone || 'UTC';
 
const summaryDate = normalizeDay(date, tz);
if (!summaryDate) {
  return { summaryDate: null, queryStart: null, queryEnd: null };
}
  // ✅ نحسب الـ offset الصح
  const offsetMin  = getTimezoneOffsetMinutes(summaryDate, tz);

  // ✅ queryStart = بداية اليوم الحقيقية في الـ timezone بـ UTC
  // Cairo UTC+3: summaryDate = 2025-04-04T00:00:00Z
  //              offset = +180 min
  //              queryStart = 2025-04-03T21:00:00Z ✅
  const queryStart = new Date(summaryDate.getTime() - offsetMin * 60 * 1000);

  
  // const queryEnd   = new Date(queryStart.getTime() + 24 * 60 * 60 * 1000 - 1);
const queryEnd = new Date(queryStart.getTime() + 24 * 60 * 60 * 1000);
// وفي الـ query: checkInTime >= queryStart && checkInTime < queryEnd
  return { summaryDate, queryStart, queryEnd };
}
// function getTzOffsetMs(date, timezone) {
//   const utcStr   = new Date(date).toLocaleString('en-US', { timeZone: 'UTC' });
//   const localStr = new Date(date).toLocaleString('en-US', { timeZone: timezone });
//   return new Date(localStr) - new Date(utcStr);
// }


// function isValidTimezone(tz) {
//   try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; }
//   catch { return false; }
// }

function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false;   // ✅ رفض undefined/null/'' فورًا
  try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; }
  catch { return false; }
}

function resolveTimezone(branch, tenant) {
  const branchTZ = branch?.timezone;
  const tenantTZ = tenant?.timezone;

  if (isValidTimezone(branchTZ)) return branchTZ;
  if (isValidTimezone(tenantTZ)) return tenantTZ;

  return 'UTC';
}


/*كل record له branch
كل branch له timezone
يبقى الحساب لازم يبقى per record*/

function resolveRecordTimezone(record, tenant) {
  const tzCandidates = [
    record?.branch?.timezone,
    record?.timezone,
    ...(record?.branchesVisited || []).map(b => b?.branch?.timezone),
    tenant?.timezone,
    'UTC'
  ];

  for (const tz of tzCandidates) {
    if (isValidTimezone(tz)) return tz;
  }

  return 'UTC';
}

function getSafeTimezone(tz, fallback = 'UTC') {
  if (!tz) return fallback;
  return isValidTimezone(tz) ? tz : fallback;
}

const resolvePolicyTimezone = async (policy, tenant, tenantTimezone) => {
  const fallbackTZ = tenantTimezone || tenant?.timezone || 'UTC';

  if (!policy) return fallbackTZ;

  if (policy.scope === 'branch') {
    const branch = await Branch.findById(policy.scopeId).select('timezone').lean();
    return branch?.timezone || fallbackTZ;
  }

  if (policy.scope === 'user') {
    const user = await User.findById(policy.scopeId).select('workTimezone').lean();
    return user?.workTimezone || fallbackTZ;
  }

  return fallbackTZ;
};



// const resolvePolicyTimezone = async (policy, tenant) => {
//   if (policy.scope === 'branch') {
//     const branch = await Branch.findById(policy.scopeId).select('timezone').lean();
//     return branch?.timezone || tenant.timezone;
//   }

//   if (policy.scope === 'user') {
//     const user = await User.findById(policy.scopeId).select('workTimezone').lean();
//     return user?.workTimezone || tenant.timezone;
//   }

//   return tenant.timezone;
// };


/**
 * بتاخد تاريخ خام "YYYY-MM-DD" (زي القيمة الجاية من <input type="date">)
 * وترجع الـ UTC instant المقابل لمنتصف ليل اليوم ده في الـ timezone المحدد.
 * ✅ عكس normalizeDay بالظبط — دي بتبني UTC instant من calendar date + tz
 */
function localDateStringToUTC(dateStr, timezone = 'UTC') {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;

  const tz = timezone || 'UTC';

  // تخمين أولي: افترضي إن التاريخ ده UTC midnight
  const guess = new Date(Date.UTC(y, m - 1, d));

  // احسبي الـ offset الفعلي للـ tz في نفس اللحظة تقريبًا
  const offsetMin = getTimezoneOffsetMinutes(guess, tz);

  // صححي بالـ offset عشان توصلي لمنتصف ليل اليوم ده *في الـ tz* مش في UTC
  return new Date(guess.getTime() - offsetMin * 60 * 1000);
}

module.exports = {
  normalizeDay,
  getDayBoundaries,
  getTimezoneOffsetMinutes,
isValidTimezone,
  resolveTimezone,
  resolveRecordTimezone,

  getSafeTimezone,
  resolvePolicyTimezone,
   localDateStringToUTC, 
};