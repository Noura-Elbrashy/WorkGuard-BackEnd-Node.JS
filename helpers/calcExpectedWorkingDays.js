// helpers/calcExpectedWorkingDays.js
const { normalizeDay } = require('./normalizeDay');

/**
 * بيحسب عدد أيام العمل الفعلية لشهر معين حسب workingDaysNames
 * ✅ نفس المنطق المستخرج من calcPayrollForUser.js (مصدر الحقيقة الوحيد)
 * ✅ tz-aware — بيراعي اختلاف بداية اليوم حسب التايم زون
 *
 * @param {string[]} workingDaysNames - زي ['Sunday','Monday','Tuesday','Thursday']
 * @param {number} year
 * @param {number} month - 1-12
 * @param {string} tz - IANA timezone
 * @returns {number} عدد أيام العمل الفعلية في الشهر ده
 */
function calcExpectedWorkingDays(workingDaysNames, year, month, tz) {
  if (!Array.isArray(workingDaysNames) || !workingDaysNames.length) return 0;

  const lastDay     = normalizeDay(new Date(year, month, 0), tz);
  const daysInMonth = lastDay.getUTCDate();

  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dayName = normalizeDay(new Date(year, month - 1, d), tz)
      .toLocaleString('en-US', { weekday: 'long', timeZone: tz });

    if (workingDaysNames.includes(dayName)) count++;
  }
  return count;
}

module.exports = calcExpectedWorkingDays;