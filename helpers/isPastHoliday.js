// // helpers/isPastHoliday.js

// const normalizeDay = require('./normalizeDay');

// module.exports = function isPastHoliday(holiday) {
//   const today = normalizeDay(new Date());
//   const end = normalizeDay(holiday.endDate);
//   return end < today;
// };













//---------------tz-----------------
// helpers/isPastHoliday.js
//isHolidayEnded!!


const { normalizeDay, resolveTimezone ,isValidTimezone} = require('./normalizeDay');
const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');

module.exports = async function isPastHoliday(
  holiday,
  tenantId = null,
  branchId = null,
  timezone = null
) {


let tz =
  isValidTimezone(timezone)
    ? timezone
    : (
       isValidTimezone(holiday?.timezone)
        ? holiday.timezone
        : null
      );
      
      // ✅ fallback ذكي
// لو timezone invalid أو مش موجود
if (!isValidTimezone(tz)) {
  // let tenant = null;
  // let branch = null;
const [tenant, branch] = await Promise.all([
 tenantId
   ? Tenant.findById(tenantId)
      .select('timezone')
      .lean()
   : null,

 branchId
   ? Branch.findById(branchId)
      .select('timezone')
      .lean()
   : null
]);



  tz = resolveTimezone(branch, tenant);
}

if (!holiday?.startDate) return false;
  // if (!holiday?.endDate) return false;

const today = normalizeDay(new Date(), tz);
// const end   = normalizeDay(holiday.endDate, tz);
const endDate = holiday.endDate || holiday.startDate;

const end = normalizeDay(endDate, tz);


if (!today || !end) return false;

  // const today = normalizeDay(new Date(), tz);
  // const end   = normalizeDay(holiday.endDate, tz);

  return end < today;
};