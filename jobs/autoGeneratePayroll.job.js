// // // jobs/autoGeneratePayroll.job.js
// // // ✅ بيشتغل كل يوم — لو النهارده آخر يوم في الشهر يـ generate payroll لكل الشركات
// // // ✅ skip الموظفين اللي عندهم draft أو approved موجود
// // // ✅ tenantId من كل user

// // const mongoose           = require('mongoose');
// // const User               = require('../models/User');
// // const PayrollRun         = require('../models/PayrollRun');
// // const Log                = require('../models/Log');
// // const calcPayrollForUser = require('../helpers/calcPayrollForUser');

// // const BATCH_SIZE    = 20;  // parallel per batch
// // const MAX_RETRIES   = 2;

// // /* ── هل النهارده آخر يوم في الشهر؟ ── */
// // function isLastDayOfMonth() {
// //   const now      = new Date();
// //   const tomorrow = new Date(now);
// //   tomorrow.setDate(now.getDate() + 1);
// //   return tomorrow.getMonth() !== now.getMonth();
// // }

// // /* ── حساب payroll مع retry ── */
// // async function generateWithRetry(userId, tenantId, year, month, retries = MAX_RETRIES) {
// //   for (let attempt = 1; attempt <= retries; attempt++) {
// //     try {
// //       return await calcPayrollForUser(userId, tenantId, year, month);
// //     } catch (err) {
// //       if (attempt === retries) throw err;
// //       await new Promise(r => setTimeout(r, 500 * attempt));
// //     }
// //   }
// // }

// // module.exports = async function autoGeneratePayrollJob(job) {
// //   if (!isLastDayOfMonth()) {
// //     console.log('[AutoPayroll] Not last day of month — skipping');
// //     return;
// //   }

// //   const now   = new Date();
// //   const year  = now.getMonth() === 11 ? now.getFullYear() : now.getFullYear();
// //   const month = now.getMonth() + 1; // 1-12

// //   console.log(`[AutoPayroll] Starting auto-generate for ${year}/${String(month).padStart(2,'0')}`);

// //   // ✅ بنجيب كل الموظفين الفعالين من كل الشركات
// //   const users = await User.find({
// //     isActive: true,
// //     currentEmploymentStatus: 'active',
// //   }).select('_id tenantId').lean();

// //   if (!users.length) {
// //     console.log('[AutoPayroll] No active users found');
// //     return;
// //   }

// //   console.log(`[AutoPayroll] Processing ${users.length} users`);

// //   const results = { generated: 0, skipped: 0, errors: 0 };

// //   for (let i = 0; i < users.length; i += BATCH_SIZE) {
// //     const batch = users.slice(i, i + BATCH_SIZE);

// //     await Promise.allSettled(batch.map(async (user) => {
// //       const { _id: userId, tenantId } = user;

// //       try {
// //         // ✅ skip لو عنده draft أو approved
// //         const existing = await PayrollRun.exists({
// //           tenantId,
// //           user:           userId,
// //           'period.year':  year,
// //           'period.month': month,
// //         });

// //         if (existing) {
// //           results.skipped++;
// //           return;
// //         }

// //         // ✅ generate
// //         const payroll = await generateWithRetry(userId, tenantId, year, month);

// //         await PayrollRun.create({
// //           tenantId,
// //           user:        userId,
// //           period:      { year, month },
// //           baseSalary:          payroll.baseSalary,
// //           dailySalary:         payroll.dailySalary,
// //           hourlySalary:        payroll.hourlySalary,
// //           expectedWorkingDays: payroll.expectedWorkingDays,
// //           actualWorkingDays:   payroll.actualWorkingDays,
// //           deductions:          payroll.deductions,
// //           overtime:            payroll.overtime,
// //           bonus:               payroll.bonus,
// //           netSalary:           payroll.netSalary,
// //           details:             payroll.details,
// //           policyTimeline:      payroll.audit?.policies || [],
// //           audit:               { source: payroll.audit?.source },
// //           generatedAt:         now,
// //           generatedFrom:       'system',
// //         });

// //         results.generated++;

// //       } catch (err) {
// //         results.errors++;
// //         console.error(`[AutoPayroll] Failed for user ${userId}:`, err.message);
// //         Log.create({
// //           tenantId,
// //           action:   'auto_generate_payroll',
// //           status:   'error',
// //           reason:   err.message,
// //           metadata: { userId: String(userId), year, month },
// //         }).catch(() => {});
// //       }
// //     }));
// //   }

// //   // ── global log ──
// //   await Log.create({
// //     action:   'auto_generate_payroll',
// //     status:   'success',
// //     reason:   `Auto-generated payroll for ${year}/${String(month).padStart(2,'0')}`,
// //     metadata: { year, month, ...results, totalUsers: users.length },
// //   }).catch(() => {});

// //   console.log(`[AutoPayroll] Done — generated=${results.generated} skipped=${results.skipped} errors=${results.errors}`);
// // };

// //----------------------------------------------------------------



// // jobs/autoGeneratePayroll.job.js
// // ✅ بيشتغل في أول يوم من الشهر الجديد — بيـ generate للشهر اللي فات
// // ✅ بكده كل الموظفين (حتى نايت شيفت) خلصوا شغلهم بالكامل
// // ✅ skip الموظفين اللي عندهم run موجود (draft أو approved)
// // ✅ tenantId من كل user

// const User               = require('../models/User');
// const PayrollRun         = require('../models/PayrollRun');
// const Log                = require('../models/Log');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');

// const BATCH_SIZE  = 20;
// const MAX_RETRIES = 2;

// /* ── هل النهارده أول يوم في الشهر؟ ── */
// function isFirstDayOfMonth() {
//   return new Date().getDate() === 1;
// }

// /* ── الشهر السابق (1-based) ── */
// function getPreviousMonthYear() {
//   const now = new Date();
//   if (now.getMonth() === 0) return { year: now.getFullYear() - 1, month: 12 };
//   return { year: now.getFullYear(), month: now.getMonth() }; // getMonth() 0-based → شهر السابق
// }

// /* ── حساب payroll مع retry ── */
// async function generateWithRetry(userId, tenantId, year, month, retries = MAX_RETRIES) {
//   for (let attempt = 1; attempt <= retries; attempt++) {
//     try {
//       return await calcPayrollForUser(userId, tenantId, year, month);
//     } catch (err) {
//       if (attempt === retries) throw err;
//       await new Promise(r => setTimeout(r, 500 * attempt));
//     }
//   }
// }

// module.exports = async function autoGeneratePayrollJob(job) {
//   // ✅ أول يوم من الشهر الجديد — الشهر القديم اتكمل بالكامل حتى نايت شيفت
//   if (!isFirstDayOfMonth()) {
//     console.log('[AutoPayroll] Not first day of month — skipping');
//     return;
//   }

//   const { year, month } = getPreviousMonthYear();

//   console.log(`[AutoPayroll] Starting auto-generate for ${year}/${String(month).padStart(2,'0')}`);

//   const users = await User.find({
//     isActive: true,
//     currentEmploymentStatus: 'active',
//   }).select('_id tenantId name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift employmentStartDate employmentHistory branches departments adminScope')
// .populate('branches', 'name')
// .populate('departments', 'name')
// .lean();

//   if (!users.length) {
//     console.log('[AutoPayroll] No active users found');
//     return;
//   }

//   console.log(`[AutoPayroll] Processing ${users.length} users`);

//   const results = { generated: 0, skipped: 0, errors: 0 };

//   for (let i = 0; i < users.length; i += BATCH_SIZE) {
//     const batch = users.slice(i, i + BATCH_SIZE);

//     await Promise.allSettled(batch.map(async (user) => {
//       const { _id: userId, tenantId } = user;

//       try {
//         // skip لو عنده run موجود بالفعل
//         const existing = await PayrollRun.exists({
//           tenantId,
//           user:           userId,
//           'period.year':  year,
//           'period.month': month,
//         });

//         if (existing) { results.skipped++; return; }

//         const payroll = await generateWithRetry(userId, tenantId, year, month);


// const userSnap = user;

// if (!userSnap) {
//   throw new Error('User snapshot missing');
// }
// const employeeSnapshot = userSnap ? {
//   name:               userSnap.name,
//   email:              userSnap.email,
//   phone:              userSnap.phone,
//   role:               userSnap.role,
//   salary:             userSnap.baseSalary,
//   workStartTime:      userSnap.workStartTime,
//   workEndTime:        userSnap.workEndTime,
//   workingDaysNames:   userSnap.workingDaysNames,
//   workingHoursPerDay: userSnap.workingHoursPerDay,
//   requiredWorkingDays:userSnap.requiredWorkingDays,
//   isNightShift:       userSnap.isNightShift,
//   employmentStartDate:userSnap.employmentStartDate,
//   employmentHistory:  userSnap.employmentHistory,
//  branches: (userSnap.branches || []).map(b => ({
//   _id: b._id || b,
//   name: b.name || null
// })),
//   departments:        (userSnap.departments || []).map(d => ({ _id: d._id, name: d.name })),
//   adminScope:         userSnap.adminScope,
// } : null;


//         await PayrollRun.create({
//           tenantId,
//           user:                userId,
//           period:              { year, month },
//           baseSalary:          payroll.baseSalary,
//           dailySalary:         payroll.dailySalary,
//           hourlySalary:        payroll.hourlySalary,
//           expectedWorkingDays: payroll.expectedWorkingDays,
//           actualWorkingDays:   payroll.actualWorkingDays,
//           deductions:          payroll.deductions,
//           overtime:            payroll.overtime,
//           bonus:               payroll.bonus,
//           netSalary:           payroll.netSalary,
//           details:             payroll.details,
//           policyTimeline:      payroll.audit?.policies || [],
//           audit:               { source: payroll.audit?.source },
//           employeeSnapshot,
//           generatedAt:         new Date();
//           generatedFrom:       'system',
//         });

//         results.generated++;

//       } catch (err) {
//         results.errors++;
//         console.error(`[AutoPayroll] Failed for user ${userId}:`, err.message);
//         Log.create({
//           tenantId,
//           action:   'auto_generate_payroll',
//           status:   'error',
//           reason:   err.message,
//           metadata: { userId: String(userId), year, month },
//         }).catch(() => {});
//       }
//     }));
//   }

//   await Log.create({
//     action:   'auto_generate_payroll',
//     status:   'success',
//     reason:   `Auto-generated payroll for ${year}/${String(month).padStart(2,'0')}`,
//     metadata: { year, month, ...results, totalUsers: users.length },
//   }).catch(() => {});

//   console.log(`[AutoPayroll] Done — generated=${results.generated} skipped=${results.skipped} errors=${results.errors}`);
// };





















//--------------------------transaction-----------------------------------



// jobs/autoGeneratePayroll.job.js

// const mongoose = require('mongoose');
// const User = require('../models/User');
// const PayrollRun = require('../models/PayrollRun');
// const { resolveTimezone } = require('../helpers/normalizeDay');
// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');

// const Log = require('../models/Log');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');

// const BATCH_SIZE = 20;
// const MAX_RETRIES = 2;

// /* ── هل النهارده أول يوم في الشهر؟ ── */
// // function isFirstDayOfMonth() {
// //   return new Date().getDate() === 1;
// // }

// // ✅ بعد — UTC consistent
// // function isFirstDayOfMonth() {
// //   return new Date().getUTCDate() === 1;
// // }

// //👇 لازم يبقى per tenant
// function isFirstDayOfMonth(tz) {
//   const now = new Date();
//   const local = new Intl.DateTimeFormat('en-CA', {
//     timeZone: tz,
//     day: '2-digit'
//   }).formatToParts(now);

//   const day = Number(local.find(p => p.type === 'day').value);
//   return day === 1;
// }


// /* ── الشهر السابق (1-based) ── */
// // function getPreviousMonthYear() {
// //   const now = new Date();
// //   if (now.getMonth() === 0) {
// //     return { year: now.getFullYear() - 1, month: 12 };
// //   }
// //   return { year: now.getFullYear(), month: now.getMonth() };
// // }

// function getPreviousMonthYear() {
//   const now = new Date();
//   if (now.getUTCMonth() === 0) {
//     return { year: now.getUTCFullYear() - 1, month: 12 };
//   }
//   return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
// }

// /* ── retry logic ── */
// async function generateWithRetry(userId, tenantId, year, month, retries = MAX_RETRIES) {
//   for (let attempt = 1; attempt <= retries; attempt++) {
//     try {
//       return await calcPayrollForUser(userId, tenantId, year, month);
//     } catch (err) {
//       if (attempt === retries) throw err;
//       await new Promise(r => setTimeout(r, 500 * attempt));
//     }
//   }
// }

// module.exports = async function autoGeneratePayrollJob(job) {
//   if (!isFirstDayOfMonth(tz)) {
//     console.log('[AutoPayroll] Not first day of month — skipping');
//     return;
//   }

//   const { year, month } = getPreviousMonthYear();

//   console.log(`[AutoPayroll] Starting auto-generate for ${year}/${String(month).padStart(2, '0')}`);

//   const users = await User.find({
//     isActive: true,
//     currentEmploymentStatus: 'active',
//   })
//     .select('_id tenantId name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift employmentStartDate employmentHistory branches departments adminScope')
//     .populate('branches', 'name')
//     .populate('departments', 'name')
//     .lean();

//   if (!users.length) {
//     console.log('[AutoPayroll] No active users found');
//     return;
//   }

//   console.log(`[AutoPayroll] Processing ${users.length} users`);

//   const results = { generated: 0, skipped: 0, errors: 0 };

  
//   for (let i = 0; i < users.length; i += BATCH_SIZE) {



//     const batch = users.slice(i, i + BATCH_SIZE);

//     await Promise.allSettled(
//       batch.map(async (user) => {
//         const { _id: userId, tenantId } = user;



//   // ✅ هاتي timezone لكل user
//   const [tenant, branch] = await Promise.all([
//     tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
//     user.branches?.[0]?._id ? Branch.findById(user.branches[0]._id).select('timezone').lean() : null,
//   ]);

//   const tz = resolveTimezone(branch, tenant);

//   // ✅ check صح
//   if (!isFirstDayOfMonth(tz)) {
//     results.skipped++;
//     return;
//   }


//         try {
//           // ✅ check قبل transaction
//           const existing = await PayrollRun.exists({
//             tenantId,
//             user: userId,
//             'period.year': year,
//             'period.month': month,
//           });

//           if (existing) {
//             results.skipped++;
//             return;
//           }

//           // ✅ start transaction
//           const session = await mongoose.startSession();
//           session.startTransaction();

//           try {
//             const payroll = await generateWithRetry(userId, tenantId, year, month);

//             const now = new Date();

//             const employeeSnapshot = {
//               name: user.name,
//               email: user.email,
//               phone: user.phone,
//               role: user.role,
//               salary: payroll.baseSalary, // ✅ مهم جدًا
//               workStartTime: user.workStartTime,
//               workEndTime: user.workEndTime,
//               workingDaysNames: user.workingDaysNames,
//               workingHoursPerDay: user.workingHoursPerDay,
//               requiredWorkingDays: user.requiredWorkingDays,
//               isNightShift: user.isNightShift,
//               employmentStartDate: user.employmentStartDate,
//               employmentHistory: user.employmentHistory,
//               branches: (user.branches || []).map(b => ({
//                 _id: b._id || b,
//                 name: b.name || null,
//               })),
//               departments: (user.departments || []).map(d => ({
//                 _id: d._id,
//                 name: d.name,
//               })),
//               adminScope: user.adminScope,
//             };

//             await PayrollRun.create(
//               [{
//                 tenantId,
//                 user: userId,
//                 period: { year, month },
//                 baseSalary: payroll.baseSalary,
//                 dailySalary: payroll.dailySalary,
//                 hourlySalary: payroll.hourlySalary,
//                 expectedWorkingDays: payroll.expectedWorkingDays,
//                 actualWorkingDays: payroll.actualWorkingDays,
//                 deductions: payroll.deductions,
//                 overtime: payroll.overtime,
//                 bonus: payroll.bonus,
//                 netSalary: payroll.netSalary,
//                 details: payroll.details,
//                 policyTimeline: payroll.audit?.policies || [],
//                 audit: { source: payroll.audit?.source },
//                 employeeSnapshot,
//                 generatedAt: now,
//                 generatedFrom: 'system',
//               }],
//               { session }
//             );

//             await session.commitTransaction();
//             results.generated++;

//           } catch (err) {
//             await session.abortTransaction();
//             throw err;
//           } finally {
//             session.endSession();
//           }

//         } catch (err) {
//           results.errors++;

//           console.error(`[AutoPayroll] Failed for user ${userId}:`, err.message);

//           Log.create({
//             tenantId,
//             action: 'auto_generate_payroll',
//             status: 'error',
//             reason: err.message,
//             metadata: { userId: String(userId), year, month },
//           }).catch(() => {});
//         }
//       })
//     );
//   }

//   await Log.create({
//     action: 'auto_generate_payroll',
//     status: 'success',
//     reason: `Auto-generated payroll for ${year}/${String(month).padStart(2, '0')}`,
//     metadata: { year, month, ...results, totalUsers: users.length },
//   }).catch(() => {});

//   console.log(
//     `[AutoPayroll] Done — generated=${results.generated} skipped=${results.skipped} errors=${results.errors}`
//   );
// };




// jobs/autoGeneratePayroll.job.js

const mongoose = require('mongoose');
const User = require('../models/User');
const PayrollRun = require('../models/PayrollRun');
const { resolveTimezone } = require('../helpers/normalizeDay');
const { workforceFilter } = require('../helpers/workforce');
const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');
const Log = require('../models/Log');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');

const BATCH_SIZE = 20;
const MAX_RETRIES = 2;

/* ── هل النهارده أول يوم في الشهر حسب timezone ── */
function isFirstDayOfMonth(tz) {
  const now = new Date();

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    day: '2-digit'
  }).formatToParts(now);

  const day = Number(parts.find(p => p.type === 'day').value);
  return day === 1;
}

/* ── الشهر السابق ── */
function getPreviousMonthYear() {
  const now = new Date();

  if (now.getUTCMonth() === 0) {
    return { year: now.getUTCFullYear() - 1, month: 12 };
  }

  return {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth()
  };
}

/* ── retry logic ── */
async function generateWithRetry(userId, tenantId, year, month, retries = MAX_RETRIES) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await calcPayrollForUser(userId, tenantId, year, month);
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise(r => setTimeout(r, 500 * attempt));
    }
  }
}

module.exports = async function autoGeneratePayrollJob(job) {
  const { year, month } = getPreviousMonthYear();

  console.log(`[AutoPayroll] Starting auto-generate for ${year}/${String(month).padStart(2, '0')}`);

  const users = await User.find({
    isActive: true,
    currentEmploymentStatus: 'active',
    ...workforceFilter(),
  })
    .select('_id tenantId name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift employmentStartDate employmentHistory branches departments adminScope')
    .populate('branches', 'name')
    .populate('departments', 'name')
    .lean();

  if (!users.length) {
    console.log('[AutoPayroll] No active users found');
    return;
  }

  console.log(`[AutoPayroll] Processing ${users.length} users`);

  const results = { generated: 0, skipped: 0, errors: 0 };

  const tenantTimezoneCache = new Map();
  const tenantFirstDayCache = new Map();

  for (let i = 0; i < users.length; i += BATCH_SIZE) {
    const batch = users.slice(i, i + BATCH_SIZE);

    await Promise.allSettled(
      batch.map(async (user) => {
        const { _id: userId, tenantId } = user;

        try {
          let tz;

          // ✅ caching timezone
          if (!tenantTimezoneCache.has(tenantId)) {
            const [tenant, branch] = await Promise.all([
              tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
              user.branches?.[0]?._id ? Branch.findById(user.branches[0]._id).select('timezone').lean() : null,
            ]);

            tz = resolveTimezone(branch, tenant);
            tenantTimezoneCache.set(tenantId, tz);
          } else {
            tz = tenantTimezoneCache.get(tenantId);
          }

          // ✅ caching first-day check
          if (!tenantFirstDayCache.has(tenantId)) {
            tenantFirstDayCache.set(tenantId, isFirstDayOfMonth(tz));
          }

          if (!tenantFirstDayCache.get(tenantId)) {
            results.skipped++;
            return;
          }

          // ✅ منع التكرار
          const existing = await PayrollRun.exists({
            tenantId,
            user: userId,
            'period.year': year,
            'period.month': month,
          });

          if (existing) {
            results.skipped++;
            return;
          }

          const session = await mongoose.startSession();
          session.startTransaction();

          try {
            const payroll = await generateWithRetry(userId, tenantId, year, month);

            const now = new Date();

            const employeeSnapshot = {
              name: user.name,
              email: user.email,
              phone: user.phone,
              role: user.role,
              salary: payroll.baseSalary,
              workStartTime: user.workStartTime,
              workEndTime: user.workEndTime,
              workingDaysNames: user.workingDaysNames,
              workingHoursPerDay: user.workingHoursPerDay,
              requiredWorkingDays: user.requiredWorkingDays,
              isNightShift: user.isNightShift,
              employmentStartDate: user.employmentStartDate,
              employmentHistory: user.employmentHistory,
              branches: (user.branches || []).map(b => ({
                _id: b._id || b,
                name: b.name || null,
              })),
              departments: (user.departments || []).map(d => ({
                _id: d._id,
                name: d.name,
              })),
              adminScope: user.adminScope,
            };

            // await PayrollRun.create(
            //   [{
            //     tenantId,
            //     user: userId,
            //     period: { year, month },
            //     baseSalary: payroll.baseSalary,
            //     dailySalary: payroll.dailySalary,
            //     hourlySalary: payroll.hourlySalary,
            //     expectedWorkingDays: payroll.expectedWorkingDays,
            //     actualWorkingDays: payroll.actualWorkingDays,
            //     deductions: payroll.deductions,
            //     overtime: payroll.overtime,
            //     bonus: payroll.bonus,
            //     netSalary: payroll.netSalary,
            //     details: payroll.details,
            //     policyTimeline: payroll.audit?.policies || [],
            //     audit: { source: payroll.audit?.source },
            //     employeeSnapshot,
            //     generatedAt: now,
            //     generatedFrom: 'system',
            //   }],
            //   { session }
            // );
await PayrollRun.create(
              [{
                tenantId,
                user: userId,
                period: { year, month },
                baseSalary: payroll.baseSalary,
                dailySalary: payroll.dailySalary,
                hourlySalary: payroll.hourlySalary,
                expectedWorkingDays: payroll.expectedWorkingDays,
                actualWorkingDays: payroll.actualWorkingDays,
                deductions: payroll.deductions,
                overtime: payroll.overtime,
                bonus: payroll.bonus,
                netSalary: payroll.netSalary,
                // ✅ نفس الأساس المستخدم في generatePayroll/bulkGeneratePayroll — مرجع تدقيقي ثابت
                netSalaryBeforeAdjustment: payroll.netSalary,
                manualAdjustment: { amount: 0, reason: null, appliedBy: null, appliedAt: null },
                details: payroll.details,
                policyTimeline: payroll.audit?.policies || [],
                audit: { source: payroll.audit?.source },
                employeeSnapshot,
                generatedAt: now,
                generatedFrom: 'system',
              }],
              { session }
            );
            
            await session.commitTransaction();
            results.generated++;

          } catch (err) {
            await session.abortTransaction();
            throw err;
          } finally {
            session.endSession();
          }

        } catch (err) {
          results.errors++;

          console.error(`[AutoPayroll] Failed for user ${userId}:`, err.message);

          Log.create({
            tenantId,
            action: 'auto_generate_payroll',
            status: 'error',
            reason: err.message,
            metadata: { userId: String(userId), year, month },
          }).catch(() => {});
        }
      })
    );
  }

  await Log.create({
    tenantId: null,
    action: 'auto_generate_payroll',
    status: 'success',
    reason: `Auto-generated payroll for ${year}/${String(month).padStart(2, '0')}`,
    metadata: { year, month, ...results, totalUsers: users.length },
  }).catch(() => {});

  console.log(
    `[AutoPayroll] Done — generated=${results.generated} skipped=${results.skipped} errors=${results.errors}`
  );
};