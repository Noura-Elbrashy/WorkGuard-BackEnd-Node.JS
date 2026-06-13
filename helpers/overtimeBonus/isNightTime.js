/* ==============================================
   🌙 isNightTime Helper

   بتحدد هل وقت معين يقع في نطاق الشيفت الليلي
   بناءً على nightShift config من OvertimePolicy.

   بتدعم الليل اللي بيعدي منتصف الليل:
   مثلاً: startTime = "22:00" و endTime = "06:00"

   الاستخدام:
   → لما نحسب lateDepartureMinutes نحدد
     هل OT نهاري (AFTER_SHIFT_DAY) أو ليلي (AFTER_SHIFT_NIGHT)

   @param {Date|string} time       - الوقت اللي عايزين نفحصه
   @param {Object}      nightShift - { startTime: "HH:mm", endTime: "HH:mm" }
   @returns {boolean}
============================================== */

// function isNightTime(time, nightShift) {
//   // -----------------------------------------------
//   // 🛡️ Guard
//   // -----------------------------------------------
//   if (!time || !nightShift?.startTime || !nightShift?.endTime) {
//     return false;
//   }

//   // -----------------------------------------------
//   // 🕒 Parse nightShift window
//   // -----------------------------------------------
//   const [nh, nm] = nightShift.startTime.split(':').map(Number);
//   const [eh, em] = nightShift.endTime.split(':').map(Number);

//   if (
//     isNaN(nh) || isNaN(nm) ||
//     isNaN(eh) || isNaN(em)
//   ) {
//     console.warn('[isNightTime] Invalid nightShift times:', nightShift);
//     return false;
//   }

//   const nightStartMinutes = nh * 60 + nm;   // مثلاً 22:00 → 1320
//   const nightEndMinutes   = eh * 60 + em;   // مثلاً 06:00 → 360

//   // -----------------------------------------------
//   // 🕒 Parse الوقت المراد فحصه
//   // -----------------------------------------------
// const target = new Date(time);

// if (isNaN(target.getTime())) {
//   console.warn('[isNightTime] Invalid time:', time);
//   return false;
// }

// const targetMins = target.getHours() * 60 + target.getMinutes();

//   // -----------------------------------------------
//   // 🌙 الليل بيعدي منتصف الليل (الحالة الأكثر شيوعاً)
//   // مثلاً: 22:00 → 06:00
//   // يعني: targetMins >= 1320 OR targetMins < 360
//   // -----------------------------------------------
//   if (nightStartMinutes > nightEndMinutes) {
//     return targetMins >= nightStartMinutes || targetMins < nightEndMinutes;
//   }

//   // -----------------------------------------------
//   // ☀️ الليل في نفس اليوم (حالة نادرة)
//   // مثلاً: 00:00 → 06:00
//   // -----------------------------------------------
//   return targetMins >= nightStartMinutes && targetMins < nightEndMinutes;
// }


function isNightTime(time, nightShift, timezone = 'UTC') {

 // -----------------------------------------------
 // 🛡️ Guard
 // -----------------------------------------------
  if (!time || !nightShift?.startTime || !nightShift?.endTime) {
    return false;
  }

    // -----------------------------------------------   // 🕒 Parse nightShift window
  // -----------------------------------------------

  const [nh, nm] = nightShift.startTime.split(':').map(Number);
  const [eh, em] = nightShift.endTime.split(':').map(Number);

  if (isNaN(nh) || isNaN(nm) || isNaN(eh) || isNaN(em)) {
    console.warn('[isNightTime] Invalid nightShift times:', nightShift);
    return false;
  }

  const nightStartMinutes = nh * 60 + nm;
  const nightEndMinutes   = eh * 60 + em;

  const d = new Date(time);
  if (isNaN(d.getTime())) return false;

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(d);

  const hour = Number(parts.find(p => p.type === 'hour')?.value);
  const minute = Number(parts.find(p => p.type === 'minute')?.value);

  const targetMins = hour * 60 + minute;

  // ----------------------------------------------- // 🌙 الليل بيعدي منتصف الليل (الحالة الأكثر شيوعاً) // مثلاً: 22:00 → 06:00 // يعني: targetMins >= 1320 OR targetMins < 360 // -----------------------------------------------

  if (nightStartMinutes > nightEndMinutes) {
    return targetMins >= nightStartMinutes || targetMins < nightEndMinutes;
  }

  // ----------------------------------------------- // ☀️ الليل في نفس اليوم (حالة نادرة) // مثلاً: 00:00 → 06:00 // -----------------------------------------------
  
  return targetMins >= nightStartMinutes && targetMins < nightEndMinutes;
}

module.exports = isNightTime;