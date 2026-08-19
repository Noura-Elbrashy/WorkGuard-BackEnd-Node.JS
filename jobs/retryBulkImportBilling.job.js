// // jobs/retryBulkImportBilling.job.js
// const BulkImportSession = require('../models/BulkImportSession');
// const SubscriptionService = require('../services/subscription/SubscriptionService');
// const SubscriptionChargeService = require('../services/subscription/SubscriptionChargeService');
// const Log = require('../models/Log');
// const mongoose = require('mongoose');

// const MAX_ATTEMPTS = 5;

// /* ============================================================
//    retryBulkImportBilling
//    ✅ بيدور على أي bulk import session خلّص إنشاء الموظفين بنجاح
//       لكن فشل يحصّل رسوم الـ overage بتاعتها — ويعيد المحاولة
//       لحد MAX_ATTEMPTS، وبعدها بيسيبها failed دايمة عشان فريق
//       الدعم يتدخل يدويًا (billing حساس، مش نعيد المحاولة للأبد)
// ============================================================ */
// module.exports = async function retryBulkImportBilling() {
//   const pending = await BulkImportSession.find({
//     billingStatus: 'pending_retry',
//     billingAttempts: { $lt: MAX_ATTEMPTS },
//   }).limit(20);

//   if (!pending.length) return;

//   let succeeded = 0, stillFailing = 0, permanentlyFailed = 0;

//   for (const session of pending) {
//     try {
//       const employeeDecision = await SubscriptionService.validateResourceLimit(session.tenantId, 'employees', null, 0);
//       const adminDecision    = await SubscriptionService.validateResourceLimit(session.tenantId, 'admins', null, 0);

//       const dbSession = await mongoose.startSession();
//       try {
//         dbSession.startTransaction();
//         const subscription = await SubscriptionService.getCurrentSubscription(session.tenantId, dbSession);

//         if (employeeDecision?.overage) {
//           await SubscriptionChargeService.createOverageCharge({
//             tenantId: session.tenantId, subscriptionId: subscription._id, resource: 'employees',
//             unitPrice: employeeDecision.unitPrice, quantity: employeeDecision.extraUnits || 1,
//             currency: employeeDecision.currency, eventKey: `employees:bulk_import:${session._id}`,
//             metadata: { sessionId: session._id, retried: true }, session: dbSession,
//           });
//         }
//         if (adminDecision?.overage) {
//           await SubscriptionChargeService.createOverageCharge({
//             tenantId: session.tenantId, subscriptionId: subscription._id, resource: 'admins',
//             unitPrice: adminDecision.unitPrice, quantity: adminDecision.extraUnits || 1,
//             currency: adminDecision.currency, eventKey: `admins:bulk_import:${session._id}`,
//             metadata: { sessionId: session._id, retried: true }, session: dbSession,
//           });
//         }
//         await dbSession.commitTransaction();

//         session.billingStatus = 'completed';
//         session.billingError = null;
//         session.billingLastAttemptAt = new Date();
//         await session.save();
//         succeeded++;
//       } catch (err) {
//         if (dbSession.inTransaction()) await dbSession.abortTransaction();
//         throw err;
//       } finally {
//         dbSession.endSession();
//       }
//     } catch (err) {
//       session.billingAttempts += 1;
//       session.billingError = err.message;
//       session.billingLastAttemptAt = new Date();
//       session.billingStatus = session.billingAttempts >= MAX_ATTEMPTS ? 'failed' : 'pending_retry';
//       await session.save();

//       if (session.billingStatus === 'failed') {
//         permanentlyFailed++;
//         Log.create({
//           tenantId: session.tenantId, action: 'bulkImportBillingPermanentlyFailed', status: 'error',
//           reason: err.message,
//           metadata: { sessionId: session._id, attempts: session.billingAttempts },
//         }).catch(() => {});
//       } else {
//         stillFailing++;
//       }
//     }
//   }

//   console.log(`[RetryBulkImportBilling] succeeded=${succeeded} stillFailing=${stillFailing} permanentlyFailed=${permanentlyFailed}`);
// };



// jobs/retryBulkImportBilling.job.js

const mongoose = require('mongoose');

const BulkImportSession = require('../models/BulkImportSession');
const SubscriptionService = require('../services/subscription/SubscriptionService');
const SubscriptionChargeService = require('../services/subscription/SubscriptionChargeService');
const Log = require('../models/Log');

const MAX_ATTEMPTS = 5;
const BATCH_LIMIT = 20;

/* ============================================================
   retryBulkImportBilling

   الهدف:
   - معالجة Bulk Imports التي نجحت في إنشاء الموظفين
     لكن فشل إنشاء overage charge.
   - استخدام نفس Charge Snapshot الذي تم حفظه وقت validation.
   - عدم إعادة حساب subscription usage بشكل مختلف لاحقًا.
   - عدم إنشاء charge مكرر بسبب eventKey الثابت.
   - بعد MAX_ATTEMPTS يتم تحويل الحالة إلى failed
     للمراجعة اليدوية.
============================================================ */

module.exports = async function retryBulkImportBilling() {
  const pending = await BulkImportSession.find({
    billingStatus: 'pending_retry',
    billingAttempts: { $lt: MAX_ATTEMPTS },
    status: { $in: ['confirmed', 'partial'] },
  })
    .sort({ billingLastAttemptAt: 1, createdAt: 1 })
    .limit(BATCH_LIMIT);

  if (!pending.length) return;

  let succeeded = 0;
  let stillFailing = 0;
  let permanentlyFailed = 0;

  for (const importSession of pending) {
    const attemptAt = new Date();

    try {
      /*
       * --------------------------------------------------------
       * 1) استخدم الـ snapshot المحفوظ وقت الـ validate
       * --------------------------------------------------------
       */
    //   const {
    //     employeesChargeInfo,
    //     adminsChargeInfo,
    //   } = importSession.subscriptionCheck || {};

    //   /*
    //    * لو مفيش charge info أصلًا، يبقى مفيش billing مطلوب.
    //    *
    //    * ده مهم جدًا في حالة:
    //    * - الـ import كان داخل limits
    //    * - أو الـ session قديمة/تم تحديثها
    //    */
    //   if (!employeesChargeInfo && !adminsChargeInfo) {
    //     importSession.billingStatus = 'not_required';
    //     importSession.billingError = null;
    //     importSession.billingLastAttemptAt = attemptAt;

    //     await importSession.save();

    //     succeeded++;
    //     continue;
    //   }
// ✅ استخدم snapshot الفوترة الحقيقي اللي اتحسب وقت الـ confirm (مبني على العدد الفعلي)
// لو مش موجود (فشل حتى قبل ما يتحسب)، ارجعي تاني لـ validateResourceLimit(0) بدل الـ snapshot القديم بتاع الـ validate
let employeesChargeInfo = importSession.billingChargeSnapshot?.employeesChargeInfo || null;
let adminsChargeInfo = importSession.billingChargeSnapshot?.adminsChargeInfo || null;

const importedEmployees = importSession.confirmResult?.importedEmployees || 0;
const importedAdmins = importSession.confirmResult?.importedAdmins || 0;


// jobs/retryBulkImportBilling.job.js — بعد حساب employeeDecision/adminDecision في الـ fallback مباشرة
if (!employeesChargeInfo && !adminsChargeInfo && (importedEmployees > 0 || importedAdmins > 0)) {
  const employeeDecision = importedEmployees > 0
    ? await SubscriptionService.validateResourceLimit(importSession.tenantId, 'employees', null, 0)
    : null;
  const adminDecision = importedAdmins > 0
    ? await SubscriptionService.validateResourceLimit(importSession.tenantId, 'admins', null, 0)
    : null;

  employeesChargeInfo = employeeDecision?.overage ? {
    extraUnits: employeeDecision.extraUnits, unitPrice: employeeDecision.unitPrice, currency: employeeDecision.currency,
  } : null;
  adminsChargeInfo = adminDecision?.overage ? {
    extraUnits: adminDecision.extraUnits, unitPrice: adminDecision.unitPrice, currency: adminDecision.currency,
  } : null;

  // ✅ سطر جديد — نثبّت القيمة اللي اتحسبت أول مرة، عشان أي retry بعد كده
  // (حتى لو فشل الـ charge) يستخدم نفس الرقم بدل ما يعيد الحساب من جديد
  if (employeesChargeInfo || adminsChargeInfo) {
    importSession.billingChargeSnapshot = { employeesChargeInfo, adminsChargeInfo };
  }
}

// ✅ هنا بالظبط — بعد الـ fallback، مش قبله
// دي الحالة اللي فيها الـ fallback نفسه رجع "مفيش overage مستحق أصلًا"
if (!employeesChargeInfo && !adminsChargeInfo) {
  importSession.billingStatus = 'not_required';
  importSession.billingError = null;
  importSession.billingLastAttemptAt = attemptAt;
  await importSession.save();
  succeeded++;
  continue;
}

// if (!employeesChargeInfo && !adminsChargeInfo && (importedEmployees > 0 || importedAdmins > 0)) {
//   const employeeDecision = importedEmployees > 0
//     ? await SubscriptionService.validateResourceLimit(importSession.tenantId, 'employees', null, 0)
//     : null;
//   const adminDecision = importedAdmins > 0
//     ? await SubscriptionService.validateResourceLimit(importSession.tenantId, 'admins', null, 0)
//     : null;

//   employeesChargeInfo = employeeDecision?.overage ? {
//     extraUnits: employeeDecision.extraUnits, unitPrice: employeeDecision.unitPrice, currency: employeeDecision.currency,
//   } : null;
//   adminsChargeInfo = adminDecision?.overage ? {
//     extraUnits: adminDecision.extraUnits, unitPrice: adminDecision.unitPrice, currency: adminDecision.currency,
//   } : null;
// }
      /*
       * --------------------------------------------------------
       * 2) جيب الـ subscription داخل transaction
       * --------------------------------------------------------
       */
      const dbSession = await mongoose.startSession();

      try {
        dbSession.startTransaction();

        const subscription =
          await SubscriptionService.getCurrentSubscription(
            importSession.tenantId,
            dbSession
          );

        if (!subscription?._id) {
          throw new Error('Current subscription not found');
        }

        /*
         * ------------------------------------------------------
         * 3) Employee overage
         * ------------------------------------------------------
         */
        if (
          employeesChargeInfo &&
          Number(employeesChargeInfo.extraUnits) > 0
        ) {
          await SubscriptionChargeService.createOverageCharge({
            tenantId: importSession.tenantId,
            subscriptionId: subscription._id,
            resource: 'employees',

            unitPrice: employeesChargeInfo.unitPrice,
            quantity: Number(employeesChargeInfo.extraUnits),
            currency: employeesChargeInfo.currency,

            /*
             * نفس eventKey المستخدم في confirm.
             *
             * لازم createOverageCharge يكون idempotent على eventKey.
             */
            eventKey: `employees:bulk_import:${importSession._id}`,

            metadata: {
              sessionId: importSession._id,
              importedCount:
                importSession.confirmResult?.imported || 0,
              retried: true,
              retryAttempt:
                (importSession.billingAttempts || 0) + 1,
            },

            session: dbSession,
          });
        }

        /*
         * ------------------------------------------------------
         * 4) Admin overage
         * ------------------------------------------------------
         */
        if (
          adminsChargeInfo &&
          Number(adminsChargeInfo.extraUnits) > 0
        ) {
          await SubscriptionChargeService.createOverageCharge({
            tenantId: importSession.tenantId,
            subscriptionId: subscription._id,
            resource: 'admins',

            unitPrice: adminsChargeInfo.unitPrice,
            quantity: Number(adminsChargeInfo.extraUnits),
            currency: adminsChargeInfo.currency,

            eventKey: `admins:bulk_import:${importSession._id}`,

            metadata: {
              sessionId: importSession._id,
              importedCount:
                importSession.confirmResult?.imported || 0,
              retried: true,
              retryAttempt:
                (importSession.billingAttempts || 0) + 1,
            },

            session: dbSession,
          });
        }

        /*
         * ------------------------------------------------------
         * 5) Commit billing transaction
         * ------------------------------------------------------
         */
        await dbSession.commitTransaction();

      } catch (err) {
        if (dbSession.inTransaction()) {
          await dbSession.abortTransaction();
        }

        throw err;
      } finally {
        await dbSession.endSession();
      }

      /*
       * --------------------------------------------------------
       * 6) Billing succeeded
       * --------------------------------------------------------
       */
      importSession.billingStatus = 'completed';
      importSession.billingError = null;
      importSession.billingLastAttemptAt = attemptAt;

      await importSession.save();

      succeeded++;

    } catch (err) {
      /*
       * --------------------------------------------------------
       * Billing failed
       * --------------------------------------------------------
       */
      const nextAttempts =
        Number(importSession.billingAttempts || 0) + 1;

      importSession.billingAttempts = nextAttempts;
      importSession.billingError = err?.message || 'Unknown billing error';
      importSession.billingLastAttemptAt = attemptAt;

      if (nextAttempts >= MAX_ATTEMPTS) {
        importSession.billingStatus = 'failed';
        permanentlyFailed++;
      } else {
        importSession.billingStatus = 'pending_retry';
        stillFailing++;
      }

      await importSession.save();

      /*
       * --------------------------------------------------------
       * Permanent failure → explicit audit log
       * --------------------------------------------------------
       */
      if (importSession.billingStatus === 'failed') {
        await Log.create({
          tenantId: importSession.tenantId,
          action: 'bulkImportBillingPermanentlyFailed',
          status: 'error',
          reason: importSession.billingError,
          metadata: {
            sessionId: importSession._id,
            attempts: nextAttempts,
            imported:
              importSession.confirmResult?.imported || 0,
            total:
              importSession.totalRows || importSession.rows?.length || 0,
          },
        }).catch(() => {});
      }
    }
  }

  console.log(
    `[RetryBulkImportBilling] ` +
    `succeeded=${succeeded} ` +
    `stillFailing=${stillFailing} ` +
    `permanentlyFailed=${permanentlyFailed}`
  );
};