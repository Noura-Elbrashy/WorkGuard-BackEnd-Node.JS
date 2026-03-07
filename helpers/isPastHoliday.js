// helpers/isPastHoliday.js

const normalizeDay = require('./normalizeDay');

module.exports = function isPastHoliday(holiday) {
  const today = normalizeDay(new Date());
  const end = normalizeDay(holiday.endDate);
  return end < today;
};