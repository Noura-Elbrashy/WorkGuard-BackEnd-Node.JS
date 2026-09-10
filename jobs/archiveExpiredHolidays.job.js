


// /*"holidayAutomationNote1": "يتم أرشفة العطلات المنتهية تلقائيًا يوميًا بناءً على تاريخ الانتهاء المحدد لها.",

// "holidayAutomationNote2": "يتم استبعاد العطلات المؤرشفة من حسابات الحضور والعمل الإضافي والرواتب الحالية، مع الاحتفاظ بها في السجلات والتقارير التاريخية." 
// //en 
// "holidayAutomationNote1": "Expired holidays are automatically archived daily based on their configured end date.",

// "holidayAutomationNote2": "Archived holidays are excluded from active attendance, overtime, and payroll calculations but remain available in historical records and logs."
// */

// //archiveExpiredHolidays.job.js
// const { normalizeDay } = require('../helpers/normalizeDay');
// const Holiday = require('../models/Holiday');
// const holidaysCache = require('../helpers/holidaysCache');
// const Log = require('../models/Log');

// module.exports = async function archiveExpiredHolidays() {
//   try {
//     console.log('[HolidayArchive] Job started');

//     // ✅ UTC (صح هنا)
//     const today = normalizeDay(new Date(), 'UTC');

//     const result = await Holiday.updateMany(
//       {
//         status: 'active',
//         endDate: { $lt: today }
//       },
//       {
//         $set: {
//           status: 'archived',
//           archivedAt: new Date()
//         }
//       }
//     );

//     if (result.modifiedCount > 0) {
//       holidaysCache.clear();
//       console.log(`[HolidayArchive] Cache cleared`);
//     }

//     console.log(`[HolidayArchive] Archived ${result.modifiedCount} holidays`);

//     // ✅ log واحد بس (مش spam)
//     await Log.create({
//       action: 'archive_expired_holidays',
//       status: 'success',
//       metadata: {
//         archivedCount: result.modifiedCount
//       }
//     }).catch(() => {});

//   } catch (err) {
//     console.error('[HolidayArchive] Failed:', err.message);

//     await Log.create({
//       action: 'archive_expired_holidays',
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});

//     throw err;
//   }
// };



// jobs/archiveExpiredHolidays.job.js

const { normalizeDay, isValidTimezone } = require('../helpers/normalizeDay');

const Holiday = require('../models/Holiday');
const holidaysCache = require('../helpers/holidaysCache');
const Log = require('../models/Log');

module.exports = async function archiveExpiredHolidays() {
  try {
    console.log('[HolidayArchive] Job started');

    /* ============================================================
       Load all holidays that can still be active/effective

       active:
         → normal holiday

       cancelled:
         → may still have effective days before cancelFrom
           and must remain historical until endDate passes
    ============================================================ */

    const holidays = await Holiday.find({
      status: {
        $in: ['active', 'cancelled'],
      },
    })
      .select(
        '_id tenantId startDate endDate timezone status'
      )
      .lean();

    if (!holidays.length) {
      console.log(
        '[HolidayArchive] No active/cancelled holidays found'
      );

      return;
    }

    const operations = [];

    for (const holiday of holidays) {
      /* ==========================================================
         Holiday timezone is the source of truth.
         Fallback → UTC only when invalid/missing.
      ========================================================== */

      const tz = isValidTimezone(
        holiday.timezone
      )
        ? holiday.timezone
        : 'UTC';

      const today = normalizeDay(
        new Date(),
        tz
      );

      const endDate = normalizeDay(
        holiday.endDate,
        tz
      );

      if (!today || !endDate) {
        continue;
      }

      /*
        Archive only AFTER the configured end date.

        Example:
        Holiday 10 → 13

        13 = still holiday
        14 = expired → archive
      */

      if (endDate < today) {
        operations.push({
          updateOne: {
            filter: {
              _id: holiday._id,

              /*
                Prevent changing a holiday that may have been
                modified after the initial read.
              */
              status: {
                $in: [
                  'active',
                  'cancelled',
                ],
              },
            },

            update: {
              $set: {
                status: 'archived',
                archivedAt: new Date(),
              },
            },
          },
        });
      }
    }

    /* ============================================================
       Nothing to archive
    ============================================================ */

    if (!operations.length) {
      console.log(
        '[HolidayArchive] No expired holidays'
      );

      return;
    }

    /* ============================================================
       Bulk archive
    ============================================================ */

    const result =
      await Holiday.bulkWrite(
        operations
      );

    const archivedCount =
      result.modifiedCount || 0;

    if (archivedCount > 0) {
      holidaysCache.clear();

      console.log(
        '[HolidayArchive] Cache cleared'
      );
    }

    console.log(
      `[HolidayArchive] Archived ${archivedCount} holidays`
    );

    /* ============================================================
       Single log — no spam
    ============================================================ */

    await Log.create({
      action:
        'archive_expired_holidays',

      status: 'success',

      metadata: {
        archivedCount,
      },
    }).catch(() => {});

  } catch (err) {
    console.error(
      '[HolidayArchive] Failed:',
      err.message
    );

    await Log.create({
      action:
        'archive_expired_holidays',

      status: 'error',

      reason:
        err.message,
    }).catch(() => {});

    throw err;
  }
};