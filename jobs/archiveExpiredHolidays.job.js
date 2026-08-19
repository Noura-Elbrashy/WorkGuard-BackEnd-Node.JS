// const Holiday = require('../models/Holiday');
// const { normalizeDay } = require('../helpers/normalizeDay');
// module.exports = async function archiveExpiredHolidays() {
//   const today = new Date();
//   today.setHours(0, 0, 0, 0);

//   const result = await Holiday.updateMany(
//     {
//       status: 'active',
//       endDate: { $lt: today }
//     },
//     {
//       $set: {
//         status: 'archived',
//         archivedAt: new Date()
//       }
//     }
//   );

//   if (result.modifiedCount > 0) {
//     require('../helpers/holidaysCache').clear();
//   }

//   console.log(`[HolidayArchive] Archived ${result.modifiedCount} holidays`);
// };






/*"holidayAutomationNote1": "يتم أرشفة العطلات المنتهية تلقائيًا يوميًا بناءً على تاريخ الانتهاء المحدد لها.",

"holidayAutomationNote2": "يتم استبعاد العطلات المؤرشفة من حسابات الحضور والعمل الإضافي والرواتب الحالية، مع الاحتفاظ بها في السجلات والتقارير التاريخية." 
//en 
"holidayAutomationNote1": "Expired holidays are automatically archived daily based on their configured end date.",

"holidayAutomationNote2": "Archived holidays are excluded from active attendance, overtime, and payroll calculations but remain available in historical records and logs."
*/

//archiveExpiredHolidays.job.js
const { normalizeDay } = require('../helpers/normalizeDay');
const Holiday = require('../models/Holiday');
const holidaysCache = require('../helpers/holidaysCache');
const Log = require('../models/Log');

module.exports = async function archiveExpiredHolidays() {
  try {
    console.log('[HolidayArchive] Job started');

    // ✅ UTC (صح هنا)
    const today = normalizeDay(new Date(), 'UTC');

    const result = await Holiday.updateMany(
      {
        status: 'active',
        endDate: { $lt: today }
      },
      {
        $set: {
          status: 'archived',
          archivedAt: new Date()
        }
      }
    );

    if (result.modifiedCount > 0) {
      holidaysCache.clear();
      console.log(`[HolidayArchive] Cache cleared`);
    }

    console.log(`[HolidayArchive] Archived ${result.modifiedCount} holidays`);

    // ✅ log واحد بس (مش spam)
    await Log.create({
      action: 'archive_expired_holidays',
      status: 'success',
      metadata: {
        archivedCount: result.modifiedCount
      }
    }).catch(() => {});

  } catch (err) {
    console.error('[HolidayArchive] Failed:', err.message);

    await Log.create({
      action: 'archive_expired_holidays',
      status: 'error',
      reason: err.message
    }).catch(() => {});

    throw err;
  }
};