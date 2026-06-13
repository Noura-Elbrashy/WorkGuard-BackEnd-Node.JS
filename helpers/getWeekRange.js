// module.exports = function getWeekRange(year, month, week) {
//   const m = month - 1;
//   const firstDayOfMonth = new Date(year, m, 1);

//   const start = new Date(firstDayOfMonth);
//   start.setDate(1 + (week - 1) * 7);

//   const end = new Date(start);
//   end.setDate(start.getDate() + 6);

//   return { start, end };

// };
















//helpers/getWeekRange
// module.exports = function getWeekRange(year, month, week) {
//   const y = Number(year);
//   const m = Number(month) - 1;
//   const w = Number(week);

//   if (!y || !Number.isInteger(w)) {
//     throw new Error('Invalid year or week');
//   }

//   const firstDayOfMonth = new Date(y, m, 1);
//   const firstWeekDay = firstDayOfMonth.getDay(); // 0-6

//   const offset = (firstWeekDay === 0 ? -6 : 1) - firstWeekDay;
//   const firstMonday = new Date(firstDayOfMonth);
//   firstMonday.setDate(firstDayOfMonth.getDate() + offset);

//   const start = new Date(firstMonday);
//   start.setDate(firstMonday.getDate() + (w - 1) * 7);
//   start.setHours(0, 0, 0, 0);

//   const end = new Date(start);
//   end.setDate(start.getDate() + 6);
//   end.setHours(23, 59, 59, 999);

//   return { start, end };
// };








//----------------------tz--------------------------


// helpers/getWeekRange.js
const { normalizeDay } = require('./normalizeDay');

module.exports = function getWeekRange(year, month, week, timezone = 'UTC') {
  const y = Number(year);
  const m = Number(month) - 1;
  const w = Number(week);


if (w < 1 || w > 6) {
  throw new Error('Invalid week number');
}

if (m < 0 || m > 11) {
  throw new Error('Invalid month');
}

  if (!y || !Number.isInteger(w)) {
    throw new Error('Invalid year or week');
  }

  // ✅ بداية الشهر حسب timezone
  const firstDay = normalizeDay(new Date(Date.UTC(y, m, 1)), timezone);

 if (!firstDay) {
  throw new Error('Invalid date or timezone');
}
  
// const parts = new Intl.DateTimeFormat('en-US', {
//   timeZone: timezone,
//   weekday: 'short'
// }).formatToParts(firstDay);

// const weekdayStr = parts.find(p => p.type === 'weekday')?.value;

// const map = {
//   Sun: 0,
//   Mon: 1,
//   Tue: 2,
//   Wed: 3,
//   Thu: 4,
//   Fri: 5,
//   Sat: 6
// };

// const weekdayIndex = map[weekdayStr];

// const weekdayIndex = new Intl.DateTimeFormat('en-CA', {
//   timeZone: timezone,
//   weekday: 'short'
// }).formatToParts(firstDay);

// نحوله لـ Date صح
const localDateStr = new Intl.DateTimeFormat('en-CA', {
  timeZone: timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(firstDay);

const safeDate = new Date(localDateStr);
const weekday = safeDate.getDay(); // 0 = Sunday

const offset = (weekday === 0 ? -6 : 1) - weekday;

  //const offset = (weekdayIndex === 0 ? -6 : 1) - weekdayIndex;

  const firstMonday = new Date(firstDay);
  firstMonday.setUTCDate(firstMonday.getUTCDate() + offset);

  const start = new Date(firstMonday);
  start.setUTCDate(firstMonday.getUTCDate() + (w - 1) * 7);

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  return {
    start: normalizeDay(start, timezone),
    end: normalizeDay(end, timezone)
  };
};
