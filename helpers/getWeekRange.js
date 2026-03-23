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
module.exports = function getWeekRange(year, month, week) {
  const y = Number(year);
  const m = Number(month) - 1;
  const w = Number(week);

  if (!y || !Number.isInteger(w)) {
    throw new Error('Invalid year or week');
  }

  const firstDayOfMonth = new Date(y, m, 1);
  const firstWeekDay = firstDayOfMonth.getDay(); // 0-6

  const offset = (firstWeekDay === 0 ? -6 : 1) - firstWeekDay;
  const firstMonday = new Date(firstDayOfMonth);
  firstMonday.setDate(firstDayOfMonth.getDate() + offset);

  const start = new Date(firstMonday);
  start.setDate(firstMonday.getDate() + (w - 1) * 7);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return { start, end };
};
