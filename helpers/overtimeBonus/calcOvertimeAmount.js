/* ==============================================
   🧮 calcOvertimeAmount Helper

   بتحسب مبلغ الـ OT لـ entry واحدة.

   نوعين حساب:
   ① multiplier → (cappedMinutes / 60) * hourlySalary * multiplier
   ② fixed      → (cappedMinutes / 60) * fixedRatePerHour

   @param {Object} entry        - OT entry (من OvertimeEntry أو مؤقت)
   @param {number} hourlySalary - الراتب بالساعة وقت الحساب
   @returns {number}            - المبلغ النهائي (rounded to 2 decimals)
============================================== */

function calcOvertimeAmount(entry, hourlySalary) {
  // -----------------------------------------------
  // 🛡️ Guard
  // -----------------------------------------------
  if (!entry) return 0;

const minutes = Math.max(0, Number(entry.cappedMinutes || 0));
  if (minutes <= 0) return 0;

  const hours = minutes / 60;

  // -----------------------------------------------
  // 💰 Fixed Rate per Hour
  // -----------------------------------------------
    const rateType = entry.rateType || 'multiplier';

  // if (entry.rateType === 'fixed') 
  if (rateType === 'fixed') {
    const rate = Number(entry.fixedRatePerHour || 0);
    if (rate <= 0) {
      console.warn('[calcOvertimeAmount] rateType=fixed but fixedRatePerHour is 0 or missing');
      return 0;
    }
    return Number((hours * rate).toFixed(2));
  }

  // -----------------------------------------------
  // 📈 Multiplier على الـ hourlySalary
  // -----------------------------------------------
  const salary = Number(hourlySalary || 0);
  // const multiplier = Number(entry.multiplier || 1);
const multiplier = Math.max(0, Number(entry.multiplier || 1));
  if (salary <= 0) {
    console.warn('[calcOvertimeAmount] hourlySalary is 0 or missing');
    return 0;
  }

  return Number((hours * salary * multiplier).toFixed(2));
}

module.exports = calcOvertimeAmount;
