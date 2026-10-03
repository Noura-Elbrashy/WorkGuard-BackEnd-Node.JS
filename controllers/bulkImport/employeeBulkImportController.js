// //controllers/bulkImport/employeeBulkImportController.js
// const mongoose = require('mongoose');
// // const XLSX = require('xlsx'); // أو exceljs لو ده المستخدم في المشروع فعلًا للقراءة

// const ExcelJS = require('exceljs');
// const jwt = require('jsonwebtoken');

// const User = require('../../models/User');
// const UserLeaveYear = require('../../models/UserLeaveYear');
// const BulkImportSession = require('../../models/BulkImportSession');
// const ActivationEmailQueue = require('../../models/ActivationEmailQueue');
// const Branch = require('../../models/Branch');
// const Department = require('../../models/Department');
// const Log = require('../../models/Log');
// const scopeGuard = require('../../security/scopeGuard');
// const SubscriptionService = require('../../services/subscription/SubscriptionService');
// const { buildSubscriptionWarning } = require('../../helpers/subscriptionWarning.helper');
// const SubscriptionChargeService = require('../../services/subscription/SubscriptionChargeService');
// const { validateEmployeeRows, MAX_ROWS } = require('../../helpers/bulkImport/validateEmployeeRows');
// const getEffectiveLeaveSettings = require('../../helpers/getEffectiveLeaveSettings');
// const { normalizeDay } = require('../../helpers/normalizeDay');

// const SESSION_TTL_HOURS = 24;




// /* ── يطبّع أي قيمة خلية من ExcelJS لنص/رقم بسيط قبل التمرير لمنطق الـ validation ──
//    ✅ header مطلوب هنا عشان نفرّق بين خلية "تاريخ" وخلية "وقت" —
//       لأن الاتنين بيرجعوا كـ JS Date من ExcelJS، لكن لازم يتفسّروا مختلف تمامًا. */
// const TIME_COLUMNS = new Set(['Work Start Time', 'Work End Time']);

// function normalizeCellValue(value, header) {
//   if (value === null || value === undefined) return '';

//   if (value instanceof Date) {
//     // ✅ خلية وقت (Time cell) — إكسل بيخزّنها كـ Date بتاريخ وهمي 1899-12-30
//     // لازم نستخدم UTC methods دايمًا، مش local، عشان مانتأثرش بتوقيت السيرفر
//     if (TIME_COLUMNS.has(header)) {
//       const hh = String(value.getUTCHours()).padStart(2, '0');
//       const mm = String(value.getUTCMinutes()).padStart(2, '0');
//       return `${hh}:${mm}`;
//     }

//     // ✅ خلية تاريخ كاملة (Employment Start Date, إلخ)
//     const y = value.getUTCFullYear();
//     const m = String(value.getUTCMonth() + 1).padStart(2, '0');
//     const d = String(value.getUTCDate()).padStart(2, '0');
//     return `${y}-${m}-${d}`;
//   }

//   // Hyperlink cell → نستخدم النص المعروض بس
//   if (typeof value === 'object' && 'text' in value) {
//     return String(value.text ?? '').trim();
//   }

//   // Formula cell → نستخدم الناتج
//   if (typeof value === 'object' && 'result' in value) {
//     return normalizeCellValue(value.result, header);
//   }

//   // Rich text cell → نجمع كل الأجزاء
//   if (typeof value === 'object' && Array.isArray(value.richText)) {
//     return value.richText.map(r => r.text).join('');
//   }

//   return value; // string أو number عادي
// }
// /* ============================================================
//    POST /api/users/bulk-import/validate
//    ✅ Multipart upload — بيرجع تقرير كامل، من غير أي حفظ للموظفين
// ============================================================ */
// exports.validateEmployeeImport = async (req, res) => {
//   try {
//     if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

   

//     const workbook = new ExcelJS.Workbook();

// await workbook.xlsx.load(req.file.buffer);

// const worksheet =
//   workbook.getWorksheet('Employees') ||
//   workbook.worksheets[0];

// if (!worksheet) {
//   return res.status(400).json({
//     message: 'No "Employees" sheet found in file',
//   });
// }

// const rawRows = [];

// const headers = worksheet.getRow(1).values
//   .slice(1)
//   .map(value => String(value ?? '').trim());

// worksheet.eachRow((row, rowNumber) => {
//   if (rowNumber === 1) return;

//   const raw = {};

//   headers.forEach((header, index) => {
//     raw[header] = normalizeCellValue(row.getCell(index + 1).value, header);
//   });

//   // تجاهل الصفوف الفاضية بالكامل
//   const hasData = Object.values(raw).some(
//     value => String(value ?? '').trim() !== ''
//   );

//   if (hasData) {
//     rawRows.push(raw);
//   }
// });

//     const validation = await validateEmployeeRows(rawRows, {
//       tenantId: req.tenantId,
//       importer: req.user,
//       tenantTimezone: req.tenantTimezone,
//     });

//     // ✅ فحص الـ Subscription Limits على الملف كامل — قبل أي حاجة
//     // ملحوظة: بنخزّن نص العرض (buildSubscriptionWarning) والأرقام الخام (chargeInfo)
//     // منفصلين — الأول للفرونت، والتاني لإنشاء overage charge فعلي وقت الـ confirm
//     let subscriptionCheck = { allowed: true };
//     if (validation.invalidRows === 0) {
//       const newEmployeesCount = validation.rows.length; // كل الصفوف الصحيحة موظفين جدد
//       const newAdminsCount = validation.rows.filter(r => r.normalized?.role === 'admin').length;

//     //   const employeeDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'employees', null, newEmployeesCount);

//     const employeeDecision =
//   await SubscriptionService.validateBulkImportResourceLimit(
//     req.tenantId,
//     'employees',
//     newEmployeesCount
//   );
//       if (!employeeDecision.allowed) {
//         subscriptionCheck = { allowed: false, message: employeeDecision.message, code: employeeDecision.reason };
//       } else if (newAdminsCount > 0) {
//         // const adminDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'admins', null, newAdminsCount);

//         const adminDecision =
//   await SubscriptionService.validateBulkImportResourceLimit(
//     req.tenantId,
//     'admins',
//     newAdminsCount
//   );
  
//         if (!adminDecision.allowed) {
//           subscriptionCheck = { allowed: false, message: adminDecision.message, code: adminDecision.reason };
//         } else {
//           subscriptionCheck = {
//             allowed: true,
//             employeesOverage: employeeDecision.overage ? buildSubscriptionWarning(employeeDecision) : null,
//             adminsOverage: adminDecision.overage ? buildSubscriptionWarning(adminDecision) : null,
//             employeesChargeInfo: employeeDecision.overage ? {
//               extraUnits: employeeDecision.extraUnits,
//               unitPrice: employeeDecision.unitPrice,
//               currency: employeeDecision.currency,
//             } : null,
//             adminsChargeInfo: adminDecision.overage ? {
//               extraUnits: adminDecision.extraUnits,
//               unitPrice: adminDecision.unitPrice,
//               currency: adminDecision.currency,
//             } : null,
//           };
//         }
//       } else {
//         subscriptionCheck = {
//           allowed: true,
//           employeesOverage: employeeDecision.overage ? buildSubscriptionWarning(employeeDecision) : null,
//           employeesChargeInfo: employeeDecision.overage ? {
//             extraUnits: employeeDecision.extraUnits,
//             unitPrice: employeeDecision.unitPrice,
//             currency: employeeDecision.currency,
//           } : null,
//         };
//       }
//     }

//     // ✅ نخزّن raw بس للصفوف الغلط (محتاجينها للعرض/التصحيح)، والصفوف الصح
//     // نخزّن منها normalized بس — ده بيقلل حجم الـ document بشكل كبير مع آلاف الصفوف
//     const sessionRows = validation.rows.map(r =>
//       r.status === 'valid'
//         ? { rowNumber: r.rowNumber, normalized: r.normalized, status: r.status, errors: [] }
//         : { rowNumber: r.rowNumber, raw: r.raw, normalized: null, status: r.status, errors: r.errors }
//     );

//     const session = await BulkImportSession.create({
//       tenantId: req.tenantId,
//       createdBy: req.user._id,
//       fileName: req.file.originalname,
//       totalRows: validation.totalRows,
//       validRows: validation.validRows,
//       invalidRows: validation.invalidRows,
//       rows: sessionRows,
//       subscriptionCheck,
//       status: 'validated',
//       expiresAt: new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000),
//     });

//     const ERROR_PAGE_SIZE = 25;
//     const allInvalidRows = validation.rows.filter(r => r.status === 'invalid');
//     const firstPageErrors = allInvalidRows.slice(0, ERROR_PAGE_SIZE);

//     res.json({
//       sessionId: session._id,
//       totalRows: validation.totalRows,
//       validRows: validation.validRows,
//       invalidRows: validation.invalidRows,
//       canConfirm: validation.invalidRows === 0 && subscriptionCheck.allowed,
//       subscriptionCheck,
//       // ✅ صفحة أولى بس (25 صف) — باقي الأخطاء تتجاب عن طريق
//       // GET /bulk-import/session/:id/errors?page=N لو الأدمن احتاج يشوف أكتر
//       pagination: {
//         page: 1, limit: ERROR_PAGE_SIZE,
//         total: validation.invalidRows,
//         totalPages: Math.ceil(validation.invalidRows / ERROR_PAGE_SIZE),
//       },
//       errors: firstPageErrors.map(r => ({
//         rowNumber: r.rowNumber,
//         name: r.raw['Name'],
//         email: r.raw['Email'],
//         errors: r.errors,
//       })),
//     });
//   } catch (err) {
//     console.error('[BulkImport] validate error:', err);
//     res.status(err.statusCode || 500).json({ message: err.message || 'Failed to validate file' });
//   }
// };

// /* ============================================================
//    POST /api/users/bulk-import/confirm
//    body: { sessionId, confirmOverage }
//    ✅ Transaction واحدة لكل الملف — كله بينجح أو كله بيرجع
// ============================================================ */

// const BATCH_SIZE = Number(process.env.BULK_IMPORT_BATCH_SIZE || 300);
// function chunkArray(arr, size) {
//   const out = [];
//   for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
//   return out;
// }

// /* ============================================================
//    POST /api/users/bulk-import/confirm
//    body: { sessionId, confirmOverage }

//    ✅ 3 ضمانات إنتاجية:
//    1. Atomic claim (validated → processing) — يمنع أي Confirm مزدوج
//       يمسك نفس الـ session في نفس اللحظة (double-click أو retry شبكة)
//    2. Overage يتحسب على العدد الفعلي المُضاف بعد اكتمال الـ batches،
//       مش على العدد المخطط له وقت الـ validate
//    3. فشل الـ billing charge لا يرجع الموظفين المُضافين فعليًا —
//       بيتسجل كـ billingStatus: 'pending_retry' ويتعالج بـ cron job منفصل
// ============================================================ */

// exports.confirmEmployeeImport = async (req, res) => {
//   let importSession = null;
//   let claimedSession = false;
//   let importedCount = 0;
//   let importedEmployees = 0;
//   let importedAdmins = 0;

//   try {
//     const { sessionId, confirmOverage } = req.body;

//     if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
//       return res.status(400).json({
//         message: 'Invalid sessionId',
//       });
//     }

//     /*
//      * ============================================================
//      * 1) PRE-CHECK
//      * ============================================================
//      */

//     const preCheck = await BulkImportSession.findOne({
//       _id: sessionId,
//       tenantId: req.tenantId,
//     }).lean();

//     if (!preCheck) {
//       return res.status(404).json({
//         message: 'Import session not found or expired',
//       });
//     }

//     if (preCheck.status !== 'validated') {
//       return res.status(409).json({
//         message:
//           preCheck.status === 'processing'
//             ? 'This import is already being processed. Please wait for it to finish.'
//             : `Session already ${preCheck.status}`,
//       });
//     }

//     if (preCheck.invalidRows > 0) {
//       return res.status(400).json({
//         message: 'Cannot confirm — file still has validation errors',
//       });
//     }

//     if (!preCheck.subscriptionCheck?.allowed) {
//       return res.status(403).json({
//         message:
//           preCheck.subscriptionCheck?.message ||
//           'Subscription limit exceeded',
//       });
//     }

//     /*
//      * ============================================================
//      * 2) OVERAGE CONFIRMATION
//      * ============================================================
//      */

//     const hasOverage =
//       Boolean(preCheck.subscriptionCheck?.employeesOverage) ||
//       Boolean(preCheck.subscriptionCheck?.adminsOverage);

//     if (hasOverage && !confirmOverage) {
//       return res.status(409).json({
//         requiresConfirmation: true,
//         warnings: [
//           preCheck.subscriptionCheck?.employeesOverage,
//           preCheck.subscriptionCheck?.adminsOverage,
//         ].filter(Boolean),
//       });
//     }

//     /*
//      * ============================================================
//      * 3) ATOMIC CLAIM
//      *
//      * validated → processing
//      *
//      * أول request فقط هو اللي يكسب.
//      * أي double-click / retry / concurrent request
//      * مش هيقدر يبدأ import تاني.
//      * ============================================================
//      */

//     const claimed = await BulkImportSession.findOneAndUpdate(
//       {
//         _id: sessionId,
//         tenantId: req.tenantId,
//         status: 'validated',
//       },
//       {
//         $set: {
//           status: 'processing',
//           processingStartedAt: new Date(),
//         },
//       },
//       {
//         new: true,
//       }
//     );

//     if (!claimed) {
//       const current = await BulkImportSession.findOne({
//         _id: sessionId,
//         tenantId: req.tenantId,
//       })
//         .select('status processingStartedAt')
//         .lean();

//       return res.status(409).json({
//         message:
//           current?.status === 'processing'
//             ? 'This import is already being processed. Please wait or check the result.'
//             : `Session already ${current?.status || 'processed'}.`,
//       });
//     }

//     importSession = claimed;
//     claimedSession = true;

//     /*
//      * ============================================================
//      * 4) PREPARE IMPORT DATA
//      * ============================================================
//      */


//     const batchId = new mongoose.Types.ObjectId();
//     const now = new Date();
//     const year = now.getFullYear();

//     const rowsMeta = importSession.rows.map((row) => {
//       const d = row.normalized;

//       return {
//         _id: new mongoose.Types.ObjectId(),
//         d,
//         activationToken: jwt.sign(
//           { email: d.email },
//           process.env.JWT_SECRET,
//           { expiresIn: '7d' }
//         ),
//       };
//     });

//     const leaveSettingsCache = new Map();


//     const batches = chunkArray(rowsMeta, BATCH_SIZE);

//     const createdUserIds = [];

//     // let importedCount = 0;
//     // let importedEmployees = 0;
//     // let importedAdmins = 0;

//     let failedAtBatch = null;

//     /*
//      * ============================================================
//      * 5) BATCH TRANSACTIONS
//      * ============================================================
//      */

//     for (let i = 0; i < batches.length; i++) {
//       const batch = batches[i];

//       const dbSession = await mongoose.startSession();

//       try {
//         dbSession.startTransaction();

//         /*
//          * --------------------------------------------------------
//          * USERS
//          * --------------------------------------------------------
//          */

//         const userDocs = batch.map(
//           ({ _id, d, activationToken }) => ({
//             _id,

//             tenantId: req.tenantId,

//             name: d.name,
//             email: d.email,
//             role: d.role,

//             branches: d.branches,
//             departments: d.departments,

//             phone: d.phone,
//             address: d.address,

//             salary: d.salary,

//             requiredWorkingDays: d.requiredWorkingDays,
//             workingDaysNames: d.workingDaysNames,

//             workingHoursPerDay: d.workingHoursPerDay,

//             workStartTime: d.workStartTime,
//             workEndTime: d.workEndTime,

//             workTimezone: d.workTimezone,
//             isNightShift: d.isNightShift,

//             allowRemoteAbsence: false,
//             allowedTransitMinutes: 0,

//             activationToken,
//             isActive: false,

//             employmentStartDate: d.employmentStartDate,
//             originalEmploymentStartDate:
//               d.originalEmploymentStartDate,

//             employmentHistory: [
//               {
//                 startDate: d.employmentStartDate,
//                 endDate: null,
//                 status: 'active',
//                 startTimezoneSnapshot: d.effectiveTZ,
//               },
//             ],

//             currentEmploymentStatus: 'active',

//             workforceParticipation:
//               d.workforceParticipation,

//             adminScope:
//               d.role === 'admin'
//                 ? d.adminScope
//                 : {
//                     type: null,
//                     branches: [],
//                   },
//           })
//         );

//         await User.insertMany(userDocs, {
//           session: dbSession,
//           ordered: true,
//         });

//         /*
//          * --------------------------------------------------------
//          * LEAVE YEAR
//          * --------------------------------------------------------
//          */

//         const leaveYearDocs = [];

//         for (const { _id, d } of batch) {
//           if (d.workforceParticipation === 'VIEW_CONTROL') {
//             continue;
//           }

//           const branchKey =
//             d.branches.length === 1
//               ? String(d.branches[0])
//               : 'multi';

//           const cacheKey =
//             `${d.role}:${branchKey}:${d.effectiveTZ}`;

//           let leaveSettings =
//             leaveSettingsCache.get(cacheKey);

//           if (!leaveSettings) {
//             leaveSettings =
//               await getEffectiveLeaveSettings({
//                 userId: _id,
//                 role: d.role,
//                 branchId:
//                   d.branches.length === 1
//                     ? d.branches[0]
//                     : null,
//                 date: now,
//                 timezone: d.effectiveTZ,
//               });

//             leaveSettingsCache.set(
//               cacheKey,
//               leaveSettings
//             );
//           }

//           leaveYearDocs.push({
//             tenantId: req.tenantId,
//             user: _id,
//             year,

//             annual: {
//               total: leaveSettings.annualDays,
//               usedPaid: 0,
//             },

//             sick: {
//               total: leaveSettings.sickDays,
//               usedPaid: 0,
//             },

//             unpaid: {
//               absentDays: 0,
//               unpaidLeaveDays: 0,
//             },

//             effectiveFrom: normalizeDay(
//               new Date(year, 0, 1),
//               d.effectiveTZ
//             ),

//             policySnapshot: {
//               scope: leaveSettings._scope,
//               scopeId: leaveSettings._scopeId,

//               annualDays: leaveSettings.annualDays,
//               sickDays: leaveSettings.sickDays,

//               accrualPerYear:
//                 leaveSettings.accrualPerYear,

//               carryoverLimit:
//                 leaveSettings.carryoverLimit,

//               unpaidAllowed:
//                 leaveSettings.unpaidAllowed,

//               effectiveDate: now,

//               source: 'BulkImport',
//             },

//             generatedFrom: 'system',
//           });
//         }

//         if (leaveYearDocs.length) {
//           await UserLeaveYear.insertMany(
//             leaveYearDocs,
//             {
//               session: dbSession,
//               ordered: true,
//             }
//           );
//         }

//         /*
//          * --------------------------------------------------------
//          * ACTIVATION EMAIL QUEUE
//          * --------------------------------------------------------
//          */

//         const emailQueueDocs = batch.map(
//           ({ _id, d, activationToken }) => ({
//             tenantId: req.tenantId,

//             user: _id,

//             email: d.email,
//             name: d.name,

//             activationToken,

//             batchId,
//           })
//         );

//         await ActivationEmailQueue.insertMany(
//           emailQueueDocs,
//           {
//             session: dbSession,
//             ordered: true,
//           }
//         );

//         /*
//          * --------------------------------------------------------
//          * COMMIT BATCH
//          * --------------------------------------------------------
//          */

//         await dbSession.commitTransaction();

//         /*
//          * مهم:
//          * لا نزود counters إلا بعد commit فعلي.
//          */

//         importedCount += batch.length;

//         importedEmployees += batch.filter(
//           ({ d }) => d.role !== 'admin'
//         ).length;

//         importedAdmins += batch.filter(
//           ({ d }) => d.role === 'admin'
//         ).length;

//         createdUserIds.push(
//           ...batch.map((item) => item._id)
//         );

//       } catch (batchErr) {
//         if (dbSession.inTransaction()) {
//           await dbSession.abortTransaction();
//         }

//         console.error(
//           `[BulkImport] batch ${i + 1}/${batches.length} failed:`,
//           batchErr
//         );

//         failedAtBatch = {
//           index: i,
//           batchNumber: i + 1,
//           error: batchErr.message,
//         };

//         break;

//       } finally {
//         await dbSession.endSession();
//       }
//     }

//     /*
//      * ============================================================
//      * 6) BILLING
//      *
//      * Billing لا يدخل في batch transactions.
//      *
//      * الموظفين already committed.
//      * لو billing فشل → pending_retry
//      * وممنوع rollback للموظفين.
//      * ============================================================
//      */

// let billingStatus = 'none';
// let billingError = null;
// let billingChargeSnapshot = null;

// if (importedEmployees > 0 || importedAdmins > 0) {
//   try {
//     const employeeDecision = importedEmployees > 0
//       ? await SubscriptionService.validateResourceLimit(req.tenantId, 'employees', null, 0)
//       : null;

//     const adminDecision = importedAdmins > 0
//       ? await SubscriptionService.validateResourceLimit(req.tenantId, 'admins', null, 0)
//       : null;

//     const hasEmployeeCharge = employeeDecision?.overage && Number(employeeDecision.extraUnits) > 0;
//     const hasAdminCharge = adminDecision?.overage && Number(adminDecision.extraUnits) > 0;

//     if (hasEmployeeCharge || hasAdminCharge) {
//       // ✅ يتسجّل هنا فورًا — قبل أي transaction. لو الـ charge بعد كده وقع
//       // لأي سبب، الأرقام دي محفوظة بالفعل وجاهزة للـ retry job.
//       billingChargeSnapshot = {
//         employeesChargeInfo: hasEmployeeCharge ? {
//           extraUnits: employeeDecision.extraUnits,
//           unitPrice: employeeDecision.unitPrice,
//           currency: employeeDecision.currency,
//         } : null,
//         adminsChargeInfo: hasAdminCharge ? {
//           extraUnits: adminDecision.extraUnits,
//           unitPrice: adminDecision.unitPrice,
//           currency: adminDecision.currency,
//         } : null,
//       };

//       const chargeSession = await mongoose.startSession();
//       try {
//         chargeSession.startTransaction();
//         const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId, chargeSession);
//         if (!subscription?._id) throw new Error('Current subscription not found');

//         if (hasEmployeeCharge) {
//           await SubscriptionChargeService.createOverageCharge({
//             tenantId: req.tenantId,
//             subscriptionId: subscription._id,
//             resource: 'employees',
//             unitPrice: billingChargeSnapshot.employeesChargeInfo.unitPrice,
//             quantity: Number(billingChargeSnapshot.employeesChargeInfo.extraUnits),
//             currency: billingChargeSnapshot.employeesChargeInfo.currency,
//             eventKey: `employees:bulk_import:${sessionId}`,
//             metadata: { sessionId, batchId, importedCount, importedEmployees, importedAdmins, retried: false },
//             session: chargeSession,
//           });
//         }

//         if (hasAdminCharge) {
//           await SubscriptionChargeService.createOverageCharge({
//             tenantId: req.tenantId,
//             subscriptionId: subscription._id,
//             resource: 'admins',
//             unitPrice: billingChargeSnapshot.adminsChargeInfo.unitPrice,
//             quantity: Number(billingChargeSnapshot.adminsChargeInfo.extraUnits),
//             currency: billingChargeSnapshot.adminsChargeInfo.currency,
//             eventKey: `admins:bulk_import:${sessionId}`,
//             metadata: { sessionId, batchId, importedCount, importedEmployees, importedAdmins, retried: false },
//             session: chargeSession,
//           });
//         }

//         await chargeSession.commitTransaction();
//       } catch (chargeErr) {
//         if (chargeSession.inTransaction()) await chargeSession.abortTransaction();
//         throw chargeErr;
//       } finally {
//         await chargeSession.endSession();
//       }

//       billingStatus = 'completed';
//     } else {
//       billingStatus = 'not_required';
//     }
//   } catch (billingErr) {
//     console.error('[BulkImport] Billing failed. Scheduling retry:', billingErr);
//     billingStatus = 'pending_retry';
//     billingError = billingErr.message;
//     // billingChargeSnapshot اتسجّل بالفعل فوق لو وصلنا لمرحلة اتخاذ القرار — مفيش حاجة تانية مطلوبة هنا

//     await Log.create({
//       tenantId: req.tenantId, userId: req.user._id, action: 'bulkImportBillingFailed',
//       status: 'error', reason: billingErr.message,
//       metadata: { sessionId, batchId, importedCount, importedEmployees, importedAdmins },
//     }).catch(() => {});
//   }
// } else {
//   billingStatus = 'not_required';
// }
//     /*
//      * ============================================================
//      * 7) FINAL SESSION RESULT
//      * ============================================================
//      */

//     importSession.status =
//       failedAtBatch
//         ? 'partial'
//         : 'confirmed';

//         importSession.billingChargeSnapshot = billingChargeSnapshot;

//     importSession.billingStatus =
//       billingStatus;

//     importSession.billingError =
//       billingError;

//     importSession.billingLastAttemptAt =
//       billingStatus === 'pending_retry'
//         ? new Date()
//         : null;

//     if (billingStatus === 'pending_retry') {
//       importSession.billingAttempts = 1;
//     }

//     importSession.confirmResult = {
//       imported: importedCount,

//       importedEmployees,
//       importedAdmins,

//       failed:
//         importSession.rows.length -
//         importedCount,

//       createdUserIds,

//       ...(failedAtBatch
//         ? { failedAtBatch }
//         : {}),
//     };

//     await importSession.save();

//     /*
//      * ============================================================
//      * 8) AUDIT LOG
//      * ============================================================
//      */

//     await Log.create({
//       tenantId: req.tenantId,

//       userId: req.user._id,

//       action: 'bulkImportEmployees',

//       status:
//         failedAtBatch
//           ? 'partial'
//           : 'success',

//       reason:
//         `Bulk imported ${importedCount}/${importSession.rows.length} employees`,

//       metadata: {
//         sessionId,

//         importedCount,
//         importedEmployees,
//         importedAdmins,

//         total:
//           importSession.rows.length,

//         batchSize: BATCH_SIZE,

//         batches: batches.length,

//         failedAtBatch,

//         billingStatus,
//       },

//     }).catch(() => {});

//     /*
//      * ============================================================
//      * 9) PARTIAL RESPONSE
//      * ============================================================
//      */

//     if (failedAtBatch) {
//       return res.status(207).json({
//         success: false,

//         partial: true,

//         imported: importedCount,

//         importedEmployees,

//         importedAdmins,

//         failed:
//           importSession.rows.length -
//           importedCount,

//         total:
//           importSession.rows.length,

//         billingStatus,

//         message:
//           `${importedCount} of ${importSession.rows.length} employees were created before an error occurred. ` +
//           `The completed batches are safe and will not be duplicated. ` +
//           `Session ID: ${sessionId}`,
//       });
//     }

//     /*
//      * ============================================================
//      * 10) SUCCESS RESPONSE
//      * ============================================================
//      */

//     return res.status(201).json({
//       success: true,

//       imported: importedCount,

//       importedEmployees,
//       importedAdmins,

//       billingStatus,

//       message:
//         `${importedCount} employees created. Activation emails are being sent in the background.`,

//       ...(billingStatus === 'pending_retry'
//         ? {
//             billingNote:
//               'Employees were created successfully. The plan overage billing adjustment is being retried automatically.',
//           }
//         : {}),
//     });

//   } catch (err) {
//   console.error(
//     '[BulkImport] confirm error:',
//     err
//   );

//   /*
//    * ============================================================
//    * CRITICAL RECOVERY RULE
//    *
//    * لو حصل error قبل ما أي batch يعمل commit:
//    * processing → validated
//    *
//    * لو حصل error بعد ما batch واحد على الأقل اتعمل:
//    * NEVER نرجع validated
//    *
//    * لأن ده ممكن يسمح بإعادة import للـ batches
//    * اللي اتعملت بالفعل.
//    * ============================================================
//    */

//   if (importSession && claimedSession) {

//     /*
//      * importedCount موجود خارج الـ try،
//      * وبالتالي قيمته هنا هي العدد الحقيقي
//      * للـ batches اللي عملت COMMIT بالفعل.
//      */

//     // controllers/bulkImport/employeeBulkImportController.js — جوه catch الخارجي
// if (importedCount > 0) {
//   await BulkImportSession.updateOne(
//     { _id: importSession._id, tenantId: req.tenantId, status: 'processing' },
//     {
//       $set: {
//         status: 'partial',
//         billingStatus: importSession.billingStatus || 'pending_retry',
//         billingError: err.message,
//         billingChargeSnapshot: importSession.billingChargeSnapshot || null, // ✅ سطر جديد
//         confirmResult: {
//           imported: importedCount,
//           importedEmployees,
//           importedAdmins,
//           failed: importSession.rows.length - importedCount,
//         },
//       },
//     }
//   ).catch(() => {});
// }else {

//       /*
//        * مفيش ولا batch اتعمل.
//        * هنا فقط نسمح بإعادة المحاولة.
//        */

//       await BulkImportSession.updateOne(
//         {
//           _id: importSession._id,
//           tenantId: req.tenantId,
//           status: 'processing',
//         },
//         {
//           $set: {
//             status: 'validated',
//           },

//           $unset: {
//             processingStartedAt: 1,
//           },
//         }
//       ).catch(() => {});
//     }
//   }

//   return res.status(500).json({
//     message:
//       importedCount > 0
//         ? 'Import partially completed. Already-created employees were preserved.'
//         : 'Failed to import employees. Please try again.',
//   });
// }
// };

// /* ============================================================
//    GET /api/users/bulk-import/session/:id/errors
//    ✅ Pagination من الباك — بيجيب صفحة واحدة بس من الأخطاء عن طريق
//       MongoDB projection ($slice)، مش بيحمّل الـ document كامل في الذاكرة
// ============================================================ */
// exports.getImportSessionErrors = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id))
//       return res.status(400).json({ message: 'Invalid sessionId' });

//     const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
//     const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
//     const skip  = (page - 1) * limit;

//     // ✅ نجيب meta الجلسة (بدون rows) + صفحة واحدة من الصفوف الغلط بس عن طريق $filter + $slice
//     // في aggregation pipeline — بدل ما نحمّل الـ document كامل (اللي ممكن يحتوي 500 صف) في الذاكرة
//     const [result] = await BulkImportSession.aggregate([
//       { $match: { _id: new mongoose.Types.ObjectId(req.params.id), tenantId: req.tenantId } },
//       {
//         $project: {
//           fileName: 1, totalRows: 1, validRows: 1, invalidRows: 1,
//           subscriptionCheck: 1, status: 1, createdAt: 1,
//           invalidRowsData: {
//             $filter: {
//               input: '$rows',
//               as: 'row',
//               cond: { $eq: ['$$row.status', 'invalid'] },
//             },
//           },
//         },
//       },
//       {
//         $project: {
//           fileName: 1, totalRows: 1, validRows: 1, invalidRows: 1,
//           subscriptionCheck: 1, status: 1, createdAt: 1,
//           errors: {
//             $slice: ['$invalidRowsData', skip, limit],
//           },
//         },
//       },
//     ]);

//     if (!result) return res.status(404).json({ message: 'Session not found or expired' });

//     res.json({
//       sessionId: result._id,
//       fileName: result.fileName,
//       totalRows: result.totalRows,
//       validRows: result.validRows,
//       invalidRows: result.invalidRows,
//       subscriptionCheck: result.subscriptionCheck,
//       status: result.status,
//       canConfirm: result.invalidRows === 0 && result.subscriptionCheck?.allowed,
//       pagination: {
//         page, limit,
//         total: result.invalidRows,
//         totalPages: Math.ceil(result.invalidRows / limit),
//       },
//       errors: result.errors.map(r => ({
//         rowNumber: r.rowNumber,
//         name: r.raw?.['Name'],
//         email: r.raw?.['Email'],
//         errors: r.errors,
//       })),
//     });
//   } catch (err) {
//     console.error('[BulkImport] getImportSessionErrors error:', err);
//     res.status(500).json({ message: 'Failed to load session errors' });
//   }
// };

// /* ============================================================
//    GET /api/users/bulk-import/session/:id
//    ✅ ملخص خفيف بدون الصفوف — بيتستخدم بعد validate مباشرة أو للـ status check
// ============================================================ */
// exports.getImportSession = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id))
//       return res.status(400).json({ message: 'Invalid sessionId' });

//     const session = await BulkImportSession.findOne(
//       { _id: req.params.id, tenantId: req.tenantId },
//       { rows: 0 } // ✅ projection — منستبعدش الـ rows الكبيرة من الاستجابة
//     ).lean();

//     if (!session) return res.status(404).json({ message: 'Session not found or expired' });
//     res.json({ session });
//   } catch (err) {
//     res.status(500).json({ message: 'Failed to load session' });
//   }
// };



// /* ============================================================
//    GET /api/users/bulk-import/template
// ============================================================ */

// exports.downloadEmployeeImportTemplate = async (req, res) => {
//   try {
//     const [branches, departments] = await Promise.all([
//       Branch.find({ tenantId: req.tenantId }).select('name').lean(),
//       Department.find({ tenantId: req.tenantId }).select('name').lean(),
//     ]);

//     const wb = new ExcelJS.Workbook();
//     const branchName = branches[0]?.name || 'Main Branch';
//     const deptName = departments[0]?.name || '';

//     /* ── Sheet 1: Employees ── */
//     const ws = wb.addWorksheet('Employees');
//     const headers = [
//       'Name', 'Email', 'Role', 'Phone', 'Address',
//       'Branch(es)', 'Department(s)',
//       'Salary', 'Work Start Time', 'Work End Time', 'Working Days',
//       'Is Night Shift', 'Work Timezone',
//       'Employment Start Date', 'Original Employment Start Date',
//       'Workforce Participation',
//       'Admin Scope Type', 'Admin Scope Branches',
//     ];


//     ws.addRow(headers);
//     ws.getRow(1).height = 22;
//     ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
//     ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } };
//     ws.getRow(1).alignment = { vertical: 'middle', wrapText: true };
//     ws.columns = headers.map(h => ({ width: Math.max(20, h.length + 6) }));

//     // ✅ نجبر أعمدة الوقت تفضل نص دايمًا
//     const timeColIndexes = ['Work Start Time', 'Work End Time'].map(h => headers.indexOf(h) + 1);
//     timeColIndexes.forEach(colIdx => { ws.getColumn(colIdx).numFmt = '@'; });

//     const EXAMPLE_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CD' } }; // أصفر فاتح — "احذف قبل الرفع"

//     // ── مثال 1: موظف عادي (staff) ──
//     const row2 = ws.addRow([
//       'Ahmed Ali', 'ahmed@example.com', 'staff', '+201000000000', 'Cairo',
//       branchName, deptName,
//       12000, '09:00', '17:00', 'Sunday,Monday,Tuesday,Wednesday,Thursday',
//       'No', 'Africa/Cairo',
//       '2026-08-16', '', 'INCLUDED', '', '',
//     ]);

//     // ── مثال 2: أدمن فرع (Branch Admin) ──
//     const row3 = ws.addRow([
//       'Mona Hassan', 'mona.admin@example.com', 'admin', '+201000000001', 'Giza',
//       branchName, '',
//       15000, '09:00', '17:00', 'Sunday,Monday,Tuesday,Wednesday,Thursday',
//       'No', 'Africa/Cairo',
//       '2026-08-16', '', 'INCLUDED', 'BRANCH', branchName,
//     ]);

//     // ── مثال 3: حساب View & Control (بدون راتب/جدول عمل — إداري بس) ──
//     const row4 = ws.addRow([
//       'Sara Youssef', 'sara.viewcontrol@example.com', 'admin', '', '',
//       branchName, '',
//       '', '', '', '',
//       '', '',
//       '2026-08-16', '', 'VIEW_CONTROL', 'GLOBAL', '',
//     ]);

//     [row2, row3, row4].forEach(r => {
//       r.height = 18;
//       r.eachCell({ includeEmpty: true }, c => { c.fill = EXAMPLE_FILL; });
//     });

//     const noteRow = ws.addRow(['⚠ Delete these 3 example rows before uploading your real data.']);
//     ws.mergeCells(noteRow.number, 1, noteRow.number, headers.length);
//     noteRow.getCell(1).font = { italic: true, bold: true, color: { argb: 'FFB91C1C' } };
//     noteRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

//     /* ── Sheet 2: Instructions ── */
//     const wsInfo = wb.addWorksheet('Instructions');
//     wsInfo.columns = [{ width: 32 }, { width: 95 }];
//     wsInfo.addRow(['Column', 'Notes']);
//     wsInfo.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
//     wsInfo.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } };
//     [
//       ['Name', 'Required.'],
//       ['Email', 'Required. Must be unique within the company and within this file.'],
//       ['Role', '"staff" or "admin" (default: staff). Importing admin rows requires the importer to be a Global Admin.'],
//       ['Branch(es)', 'Required for all rows, including admin and View & Control accounts. Comma-separated branch names — must match existing branches exactly (see Reference sheet).'],
//       ['Department(s)', 'Optional. Comma-separated department names.'],
//       ['Salary', 'Required unless Workforce Participation = VIEW_CONTROL.'],
//       ['Work Start Time / Work End Time', 'Required (unless VIEW_CONTROL). 24-hour format HH:MM. Leave the cell formatted as Text if your Excel auto-converts it to a time value.'],
//       ['Working Days', 'Required (unless VIEW_CONTROL). Comma-separated: Sunday,Monday,...'],
//       ['Is Night Shift', 'Yes / No.'],
//       ['Work Timezone', 'Optional IANA timezone (e.g. Africa/Cairo). Leave empty to use the branch/company default.'],
//       ['Employment Start Date', 'Optional (YYYY-MM-DD). Defaults to today — the first day WorkGuard tracks this employee.'],
//       ['Original Employment Start Date', 'Optional (YYYY-MM-DD). Only for employees who actually joined before WorkGuard tracking started (company migration). Must be on/before Employment Start Date.'],
//       ['Workforce Participation', '"INCLUDED" (default, counted in attendance/payroll) or "VIEW_CONTROL" (admin account with dashboard access only, not counted as an employee). VIEW_CONTROL requires Role = admin and requires the importer to be a Global Admin.'],
//       ['Admin Scope Type', 'Required only when Role = admin. "GLOBAL" (full access) or "BRANCH" (limited to specific branches).'],
//       ['Admin Scope Branches', 'Required only when Admin Scope Type = BRANCH. Comma-separated branch names.'],
//       ['Working Hours Per Day / Required Working Days', 'Calculated automatically from Work Start/End Time and Working Days — do not add these columns.'],
//       ['Deduction Rates (Absence / Late / Early)', 'Determined automatically by your Attendance Policy hierarchy — not set per employee.'],
//       ['Remote Absence / Transit Allowance', 'Not available via bulk import (rarely used, per-individual settings). Set these later from the Edit Employee page if needed.'],
//     ].forEach((r, i) => {
//       const row = wsInfo.addRow(r);
//       row.eachCell(c => { c.alignment = { wrapText: true, vertical: 'top' }; });
//       if (i % 2 === 1) row.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } }; });
//     });

//     const capRow = wsInfo.addRow([]);
//     wsInfo.addRow([`Maximum ${MAX_ROWS} employees per file. For larger companies, split into multiple files.`]);
//     wsInfo.mergeCells(wsInfo.rowCount, 1, wsInfo.rowCount, 2);
//     wsInfo.getRow(wsInfo.rowCount).font = { italic: true, color: { argb: 'FF6B7280' } };

//     /* ── Sheet 3: Reference ── */
//     const wsRef = wb.addWorksheet('Reference');
//     wsRef.columns = [{ width: 32 }, { width: 32 }];
//     wsRef.addRow(['Branches', 'Departments']);
//     wsRef.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
//     wsRef.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } };
//     const maxLen = Math.max(branches.length, departments.length);
//     for (let i = 0; i < maxLen; i++) {
//       wsRef.addRow([branches[i]?.name || '', departments[i]?.name || '']);
//     }

//     res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
//     res.setHeader('Content-Disposition', 'attachment; filename="employee_import_template.xlsx"');
//     await wb.xlsx.write(res);
//     res.end();
//   } catch (err) {
//     console.error('[BulkImport] template error:', err);
//     res.status(500).json({ message: 'Failed to generate template' });
//   }
// };

//controllers/bulkImport/employeeBulkImportController.js
const mongoose = require('mongoose');
// const XLSX = require('xlsx'); // أو exceljs لو ده المستخدم في المشروع فعلًا للقراءة

const ExcelJS = require('exceljs');
const jwt = require('jsonwebtoken');

const User = require('../../models/User');
const UserLeaveYear = require('../../models/UserLeaveYear');
const BulkImportSession = require('../../models/BulkImportSession');
const ActivationEmailQueue = require('../../models/ActivationEmailQueue');
const Branch = require('../../models/Branch');
const Department = require('../../models/Department');
const Log = require('../../models/Log');
const scopeGuard = require('../../security/scopeGuard');
const SubscriptionService = require('../../services/subscription/SubscriptionService');
const { buildSubscriptionWarning } = require('../../helpers/subscriptionWarning.helper');
const SubscriptionChargeService = require('../../services/subscription/SubscriptionChargeService');
const { validateEmployeeRows, MAX_ROWS } = require('../../helpers/bulkImport/validateEmployeeRows');
const getEffectiveLeaveSettings = require('../../helpers/getEffectiveLeaveSettings');
const { normalizeDay } = require('../../helpers/normalizeDay');



const SESSION_TTL_HOURS = 24;




/* ── يطبّع أي قيمة خلية من ExcelJS لنص/رقم بسيط قبل التمرير لمنطق الـ validation ──
   ✅ header مطلوب هنا عشان نفرّق بين خلية "تاريخ" وخلية "وقت" —
      لأن الاتنين بيرجعوا كـ JS Date من ExcelJS، لكن لازم يتفسّروا مختلف تمامًا. */
const TIME_COLUMNS = new Set(['Work Start Time', 'Work End Time']);

function normalizeCellValue(value, header) {
  if (value === null || value === undefined) return '';

  if (value instanceof Date) {
    // ✅ خلية وقت (Time cell) — إكسل بيخزّنها كـ Date بتاريخ وهمي 1899-12-30
    // لازم نستخدم UTC methods دايمًا، مش local، عشان مانتأثرش بتوقيت السيرفر
    if (TIME_COLUMNS.has(header)) {
      const hh = String(value.getUTCHours()).padStart(2, '0');
      const mm = String(value.getUTCMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }

    // ✅ خلية تاريخ كاملة (Employment Start Date, إلخ)
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Hyperlink cell → نستخدم النص المعروض بس
  if (typeof value === 'object' && 'text' in value) {
    return String(value.text ?? '').trim();
  }

  // Formula cell → نستخدم الناتج
  if (typeof value === 'object' && 'result' in value) {
    return normalizeCellValue(value.result, header);
  }

  // Rich text cell → نجمع كل الأجزاء
  if (typeof value === 'object' && Array.isArray(value.richText)) {
    return value.richText.map(r => r.text).join('');
  }

  return value; // string أو number عادي
}
/* ============================================================
   POST /api/users/bulk-import/validate
   ✅ Multipart upload — بيرجع تقرير كامل، من غير أي حفظ للموظفين
============================================================ */
exports.validateEmployeeImport = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

   

    const workbook = new ExcelJS.Workbook();

await workbook.xlsx.load(req.file.buffer);

const worksheet =
  workbook.getWorksheet('Employees') ||
  workbook.worksheets[0];

if (!worksheet) {
  return res.status(400).json({
    message: 'No "Employees" sheet found in file',
  });
}

const rawRows = [];

const headers = worksheet.getRow(1).values
  .slice(1)
  .map(value => String(value ?? '').trim());

worksheet.eachRow((row, rowNumber) => {
  if (rowNumber === 1) return;

  const raw = {};

  headers.forEach((header, index) => {
    raw[header] = normalizeCellValue(row.getCell(index + 1).value, header);
  });

  // تجاهل الصفوف الفاضية بالكامل
  const hasData = Object.values(raw).some(
    value => String(value ?? '').trim() !== ''
  );

  if (hasData) {
    rawRows.push(raw);
  }
});

    const validation = await validateEmployeeRows(rawRows, {
      tenantId: req.tenantId,
      importer: req.user,
      tenantTimezone: req.tenantTimezone,
    });

    // ✅ فحص الـ Subscription Limits على الملف كامل — قبل أي حاجة
    // ملحوظة: بنخزّن نص العرض (buildSubscriptionWarning) والأرقام الخام (chargeInfo)
    // منفصلين — الأول للفرونت، والتاني لإنشاء overage charge فعلي وقت الـ confirm
    let subscriptionCheck = { allowed: true };
    if (validation.invalidRows === 0) {
      const newEmployeesCount = validation.rows.length; // كل الصفوف الصحيحة موظفين جدد
      const newAdminsCount = validation.rows.filter(r => r.normalized?.role === 'admin').length;

    //   const employeeDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'employees', null, newEmployeesCount);

    const employeeDecision =
  await SubscriptionService.validateBulkImportResourceLimit(
    req.tenantId,
    'employees',
    newEmployeesCount
  );
      if (!employeeDecision.allowed) {
        subscriptionCheck = { allowed: false, message: employeeDecision.message, code: employeeDecision.reason };
      } else if (newAdminsCount > 0) {
        // const adminDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'admins', null, newAdminsCount);

        const adminDecision =
  await SubscriptionService.validateBulkImportResourceLimit(
    req.tenantId,
    'admins',
    newAdminsCount
  );
  
        if (!adminDecision.allowed) {
          subscriptionCheck = { allowed: false, message: adminDecision.message, code: adminDecision.reason };
        } else {
          subscriptionCheck = {
            allowed: true,
            employeesOverage: employeeDecision.overage ? buildSubscriptionWarning(employeeDecision) : null,
            adminsOverage: adminDecision.overage ? buildSubscriptionWarning(adminDecision) : null,
            employeesChargeInfo: employeeDecision.overage ? {
              extraUnits: employeeDecision.extraUnits,
              unitPrice: employeeDecision.unitPrice,
              currency: employeeDecision.currency,
            } : null,
            adminsChargeInfo: adminDecision.overage ? {
              extraUnits: adminDecision.extraUnits,
              unitPrice: adminDecision.unitPrice,
              currency: adminDecision.currency,
            } : null,
          };
        }
      } else {
        subscriptionCheck = {
          allowed: true,
          employeesOverage: employeeDecision.overage ? buildSubscriptionWarning(employeeDecision) : null,
          employeesChargeInfo: employeeDecision.overage ? {
            extraUnits: employeeDecision.extraUnits,
            unitPrice: employeeDecision.unitPrice,
            currency: employeeDecision.currency,
          } : null,
        };
      }
    }

    // ✅ نخزّن raw بس للصفوف الغلط (محتاجينها للعرض/التصحيح)، والصفوف الصح
    // نخزّن منها normalized بس — ده بيقلل حجم الـ document بشكل كبير مع آلاف الصفوف
    const sessionRows = validation.rows.map(r =>
      r.status === 'valid'
        ? { rowNumber: r.rowNumber, normalized: r.normalized, status: r.status, errors: [] }
        : { rowNumber: r.rowNumber, raw: r.raw, normalized: null, status: r.status, errors: r.errors }
    );

    const session = await BulkImportSession.create({
      tenantId: req.tenantId,
      createdBy: req.user._id,
      fileName: req.file.originalname,
      totalRows: validation.totalRows,
      validRows: validation.validRows,
      invalidRows: validation.invalidRows,
      rows: sessionRows,
      subscriptionCheck,
      status: 'validated',
      expiresAt: new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000),
    });

    const ERROR_PAGE_SIZE = 25;
    const allInvalidRows = validation.rows.filter(r => r.status === 'invalid');
    const firstPageErrors = allInvalidRows.slice(0, ERROR_PAGE_SIZE);

    res.json({
      sessionId: session._id,
      totalRows: validation.totalRows,
      validRows: validation.validRows,
      invalidRows: validation.invalidRows,
      canConfirm: validation.invalidRows === 0 && subscriptionCheck.allowed,
      subscriptionCheck,
      // ✅ صفحة أولى بس (25 صف) — باقي الأخطاء تتجاب عن طريق
      // GET /bulk-import/session/:id/errors?page=N لو الأدمن احتاج يشوف أكتر
      pagination: {
        page: 1, limit: ERROR_PAGE_SIZE,
        total: validation.invalidRows,
        totalPages: Math.ceil(validation.invalidRows / ERROR_PAGE_SIZE),
      },
      errors: firstPageErrors.map(r => ({
        rowNumber: r.rowNumber,
        name: r.raw['Name'],
        email: r.raw['Email'],
        errors: r.errors,
      })),
    });
  } catch (err) {
    console.error('[BulkImport] validate error:', err);
    res.status(err.statusCode || 500).json({ message: err.message || 'Failed to validate file' });
  }
};

/* ============================================================
   POST /api/users/bulk-import/confirm
   body: { sessionId, confirmOverage }
   ✅ Transaction واحدة لكل الملف — كله بينجح أو كله بيرجع
============================================================ */

const BATCH_SIZE = Number(process.env.BULK_IMPORT_BATCH_SIZE || 300);
function chunkArray(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/* ============================================================
   POST /api/users/bulk-import/confirm
   body: { sessionId, confirmOverage }

   ✅ 3 ضمانات إنتاجية:
   1. Atomic claim (validated → processing) — يمنع أي Confirm مزدوج
      يمسك نفس الـ session في نفس اللحظة (double-click أو retry شبكة)
   2. Overage يتحسب على العدد الفعلي المُضاف بعد اكتمال الـ batches،
      مش على العدد المخطط له وقت الـ validate
   3. فشل الـ billing charge لا يرجع الموظفين المُضافين فعليًا —
      بيتسجل كـ billingStatus: 'pending_retry' ويتعالج بـ cron job منفصل
============================================================ */

exports.confirmEmployeeImport = async (req, res) => {
  let importSession = null;
  let claimedSession = false;
  let importedCount = 0;
  let importedEmployees = 0;
  let importedAdmins = 0;

  try {
    const { sessionId, confirmOverage } = req.body;

    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({
        message: 'Invalid sessionId',
      });
    }

    /*
     * ============================================================
     * 1) PRE-CHECK
     * ============================================================
     */

    const preCheck = await BulkImportSession.findOne({
      _id: sessionId,
      tenantId: req.tenantId,
    }).lean();

    if (!preCheck) {
      return res.status(404).json({
        message: 'Import session not found or expired',
      });
    }

    if (preCheck.status !== 'validated') {
      return res.status(409).json({
        message:
          preCheck.status === 'processing'
            ? 'This import is already being processed. Please wait for it to finish.'
            : `Session already ${preCheck.status}`,
      });
    }

    if (preCheck.invalidRows > 0) {
      return res.status(400).json({
        message: 'Cannot confirm — file still has validation errors',
      });
    }

    if (!preCheck.subscriptionCheck?.allowed) {
      return res.status(403).json({
        message:
          preCheck.subscriptionCheck?.message ||
          'Subscription limit exceeded',
      });
    }

    /*
     * ============================================================
     * 2) OVERAGE CONFIRMATION
     * ============================================================
     */

    const hasOverage =
      Boolean(preCheck.subscriptionCheck?.employeesOverage) ||
      Boolean(preCheck.subscriptionCheck?.adminsOverage);

    if (hasOverage && !confirmOverage) {
      return res.status(409).json({
        requiresConfirmation: true,
        warnings: [
          preCheck.subscriptionCheck?.employeesOverage,
          preCheck.subscriptionCheck?.adminsOverage,
        ].filter(Boolean),
      });
    }

    /*
     * ============================================================
     * 3) ATOMIC CLAIM
     *
     * validated → processing
     *
     * أول request فقط هو اللي يكسب.
     * أي double-click / retry / concurrent request
     * مش هيقدر يبدأ import تاني.
     * ============================================================
     */

    const claimed = await BulkImportSession.findOneAndUpdate(
      {
        _id: sessionId,
        tenantId: req.tenantId,
        status: 'validated',
      },
      {
        $set: {
          status: 'processing',
          processingStartedAt: new Date(),
        },
      },
      {
        new: true,
      }
    );

    if (!claimed) {
      const current = await BulkImportSession.findOne({
        _id: sessionId,
        tenantId: req.tenantId,
      })
        .select('status processingStartedAt')
        .lean();

      return res.status(409).json({
        message:
          current?.status === 'processing'
            ? 'This import is already being processed. Please wait or check the result.'
            : `Session already ${current?.status || 'processed'}.`,
      });
    }

    importSession = claimed;
    claimedSession = true;

    /*
     * ============================================================
     * 4) PREPARE IMPORT DATA
     * ============================================================
     */


    const batchId = new mongoose.Types.ObjectId();
    const now = new Date();
    const year = now.getFullYear();

    const rowsMeta = importSession.rows.map((row) => {
      const d = row.normalized;

      return {
        _id: new mongoose.Types.ObjectId(),
        d,
        activationToken: jwt.sign(
          { email: d.email },
          process.env.JWT_SECRET,
          { expiresIn: '7d' }
        ),
      };
    });

    const leaveSettingsCache = new Map();


    const batches = chunkArray(rowsMeta, BATCH_SIZE);

    const createdUserIds = [];

    // let importedCount = 0;
    // let importedEmployees = 0;
    // let importedAdmins = 0;

    let failedAtBatch = null;

    /*
     * ============================================================
     * 5) BATCH TRANSACTIONS
     * ============================================================
     */

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];

      const dbSession = await mongoose.startSession();

      try {
        dbSession.startTransaction();

        /*
         * --------------------------------------------------------
         * USERS
         * --------------------------------------------------------
         */

        const userDocs = batch.map(
          ({ _id, d, activationToken }) => ({
            _id,

            tenantId: req.tenantId,

            name: d.name,
            email: d.email,
            role: d.role,

            branches: d.branches,
            departments: d.departments,

            phone: d.phone,
            address: d.address,

            salary: d.salary,

            requiredWorkingDays: d.requiredWorkingDays,
            workingDaysNames: d.workingDaysNames,

            workingHoursPerDay: d.workingHoursPerDay,

            workStartTime: d.workStartTime,
            workEndTime: d.workEndTime,

            workTimezone: d.workTimezone,
            isNightShift: d.isNightShift,

            allowRemoteAbsence: false,
            allowedTransitMinutes: 0,

            activationToken,
            isActive: false,

            employmentStartDate: d.employmentStartDate,
            originalEmploymentStartDate:
              d.originalEmploymentStartDate,

            employmentHistory: [
              {
                startDate: d.employmentStartDate,
                endDate: null,
                status: 'active',
                startTimezoneSnapshot: d.effectiveTZ,
              },
            ],

            currentEmploymentStatus: 'active',

            workforceParticipation:
              d.workforceParticipation,

            adminScope:
              d.role === 'admin'
                ? d.adminScope
                : {
                    type: null,
                    branches: [],
                  },
          })
        );

        await User.insertMany(userDocs, {
          session: dbSession,
          ordered: true,
        });

        /*
         * --------------------------------------------------------
         * LEAVE YEAR
         * --------------------------------------------------------
         */

        const leaveYearDocs = [];

        for (const { _id, d } of batch) {
          if (d.workforceParticipation === 'VIEW_CONTROL') {
            continue;
          }

          const branchKey =
            d.branches.length === 1
              ? String(d.branches[0])
              : 'multi';

          const cacheKey =
            `${d.role}:${branchKey}:${d.effectiveTZ}`;

          let leaveSettings =
            leaveSettingsCache.get(cacheKey);

          if (!leaveSettings) {
            leaveSettings =
              await getEffectiveLeaveSettings({
                tenantId: req.tenantId, 
                userId: _id,
                role: d.role,
                branchId:
                  d.branches.length === 1
                    ? d.branches[0]
                    : null,
                date: now,
                timezone: d.effectiveTZ,
              });

            leaveSettingsCache.set(
              cacheKey,
              leaveSettings
            );
          }

          leaveYearDocs.push({
            tenantId: req.tenantId,
            user: _id,
            year,

            annual: {
              total: leaveSettings.annualDays,
              usedPaid: 0,
            },

            sick: {
              total: leaveSettings.sickDays,
              usedPaid: 0,
            },

            unpaid: {
              absentDays: 0,
              unpaidLeaveDays: 0,
            },

            effectiveFrom: normalizeDay(
              new Date(year, 0, 1),
              d.effectiveTZ
            ),

            policySnapshot: {
              scope: leaveSettings._scope,
              scopeId: leaveSettings._scopeId,

              annualDays: leaveSettings.annualDays,
              sickDays: leaveSettings.sickDays,

              accrualPerYear:
                leaveSettings.accrualPerYear,

              carryoverLimit:
                leaveSettings.carryoverLimit,

              unpaidAllowed:
                leaveSettings.unpaidAllowed,

              effectiveDate: now,

              source: 'BulkImport',
            },

            generatedFrom: 'system',
          });
        }

        if (leaveYearDocs.length) {
          await UserLeaveYear.insertMany(
            leaveYearDocs,
            {
              session: dbSession,
              ordered: true,
            }
          );
        }

        /*
         * --------------------------------------------------------
         * ACTIVATION EMAIL QUEUE
         * --------------------------------------------------------
         */

        const emailQueueDocs = batch.map(
          ({ _id, d, activationToken }) => ({
            tenantId: req.tenantId,

            user: _id,

            email: d.email,
            name: d.name,

            activationToken,

            batchId,
          })
        );

        await ActivationEmailQueue.insertMany(
          emailQueueDocs,
          {
            session: dbSession,
            ordered: true,
          }
        );

        /*
         * --------------------------------------------------------
         * COMMIT BATCH
         * --------------------------------------------------------
         */

        await dbSession.commitTransaction();

        /*
         * مهم:
         * لا نزود counters إلا بعد commit فعلي.
         */

        importedCount += batch.length;

        importedEmployees += batch.filter(
          ({ d }) => d.role !== 'admin'
        ).length;

        importedAdmins += batch.filter(
          ({ d }) => d.role === 'admin'
        ).length;

        createdUserIds.push(
          ...batch.map((item) => item._id)
        );

      } catch (batchErr) {
        if (dbSession.inTransaction()) {
          await dbSession.abortTransaction();
        }

        console.error(
          `[BulkImport] batch ${i + 1}/${batches.length} failed:`,
          batchErr
        );

        failedAtBatch = {
          index: i,
          batchNumber: i + 1,
          error: batchErr.message,
        };

        break;

      } finally {
        await dbSession.endSession();
      }
    }

    /*
     * ============================================================
     * 6) BILLING
     *
     * Billing لا يدخل في batch transactions.
     *
     * الموظفين already committed.
     * لو billing فشل → pending_retry
     * وممنوع rollback للموظفين.
     * ============================================================
     */

let billingStatus = 'none';
let billingError = null;
let billingChargeSnapshot = null;

if (importedEmployees > 0 || importedAdmins > 0) {
  try {
    const employeeDecision = importedEmployees > 0
      ? await SubscriptionService.validateResourceLimit(req.tenantId, 'employees', null, 0)
      : null;

    const adminDecision = importedAdmins > 0
      ? await SubscriptionService.validateResourceLimit(req.tenantId, 'admins', null, 0)
      : null;

    const hasEmployeeCharge = employeeDecision?.overage && Number(employeeDecision.extraUnits) > 0;
    const hasAdminCharge = adminDecision?.overage && Number(adminDecision.extraUnits) > 0;

    if (hasEmployeeCharge || hasAdminCharge) {
      // ✅ يتسجّل هنا فورًا — قبل أي transaction. لو الـ charge بعد كده وقع
      // لأي سبب، الأرقام دي محفوظة بالفعل وجاهزة للـ retry job.
      billingChargeSnapshot = {
        employeesChargeInfo: hasEmployeeCharge ? {
          extraUnits: employeeDecision.extraUnits,
          unitPrice: employeeDecision.unitPrice,
          currency: employeeDecision.currency,
        } : null,
        adminsChargeInfo: hasAdminCharge ? {
          extraUnits: adminDecision.extraUnits,
          unitPrice: adminDecision.unitPrice,
          currency: adminDecision.currency,
        } : null,
      };

      const chargeSession = await mongoose.startSession();
      try {
        chargeSession.startTransaction();
        const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId, chargeSession);
        if (!subscription?._id) throw new Error('Current subscription not found');

        if (hasEmployeeCharge) {
          await SubscriptionChargeService.createOverageCharge({
            tenantId: req.tenantId,
            subscriptionId: subscription._id,
            resource: 'employees',
            unitPrice: billingChargeSnapshot.employeesChargeInfo.unitPrice,
            quantity: Number(billingChargeSnapshot.employeesChargeInfo.extraUnits),
            currency: billingChargeSnapshot.employeesChargeInfo.currency,
            eventKey: `employees:bulk_import:${sessionId}`,
            metadata: { sessionId, batchId, importedCount, importedEmployees, importedAdmins, retried: false },
            session: chargeSession,
          });
        }

        if (hasAdminCharge) {
          await SubscriptionChargeService.createOverageCharge({
            tenantId: req.tenantId,
            subscriptionId: subscription._id,
            resource: 'admins',
            unitPrice: billingChargeSnapshot.adminsChargeInfo.unitPrice,
            quantity: Number(billingChargeSnapshot.adminsChargeInfo.extraUnits),
            currency: billingChargeSnapshot.adminsChargeInfo.currency,
            eventKey: `admins:bulk_import:${sessionId}`,
            metadata: { sessionId, batchId, importedCount, importedEmployees, importedAdmins, retried: false },
            session: chargeSession,
          });
        }

        await chargeSession.commitTransaction();
      } catch (chargeErr) {
        if (chargeSession.inTransaction()) await chargeSession.abortTransaction();
        throw chargeErr;
      } finally {
        await chargeSession.endSession();
      }

      billingStatus = 'completed';
    } else {
      billingStatus = 'not_required';
    }
  } catch (billingErr) {
    console.error('[BulkImport] Billing failed. Scheduling retry:', billingErr);
    billingStatus = 'pending_retry';
    billingError = billingErr.message;
    // billingChargeSnapshot اتسجّل بالفعل فوق لو وصلنا لمرحلة اتخاذ القرار — مفيش حاجة تانية مطلوبة هنا

    await Log.create({
      tenantId: req.tenantId, userId: req.user._id, action: 'bulkImportBillingFailed',
      status: 'error', reason: billingErr.message,
      metadata: { sessionId, batchId, importedCount, importedEmployees, importedAdmins },
    }).catch(() => {});
  }
} else {
  billingStatus = 'not_required';
}
    /*
     * ============================================================
     * 7) FINAL SESSION RESULT
     * ============================================================
     */

    importSession.status =
      failedAtBatch
        ? 'partial'
        : 'confirmed';

        importSession.billingChargeSnapshot = billingChargeSnapshot;

    importSession.billingStatus =
      billingStatus;

    importSession.billingError =
      billingError;

    importSession.billingLastAttemptAt =
      billingStatus === 'pending_retry'
        ? new Date()
        : null;

    if (billingStatus === 'pending_retry') {
      importSession.billingAttempts = 1;
    }

    importSession.confirmResult = {
      imported: importedCount,

      importedEmployees,
      importedAdmins,

      failed:
        importSession.rows.length -
        importedCount,

      createdUserIds,

      ...(failedAtBatch
        ? { failedAtBatch }
        : {}),
    };

    await importSession.save();

    /*
     * ============================================================
     * 8) AUDIT LOG
     * ============================================================
     */

    await Log.create({
      tenantId: req.tenantId,

      userId: req.user._id,

      action: 'bulkImportEmployees',

      status:
        failedAtBatch
          ? 'partial'
          : 'success',

      reason:
        `Bulk imported ${importedCount}/${importSession.rows.length} employees`,

      metadata: {
        sessionId,

        importedCount,
        importedEmployees,
        importedAdmins,

        total:
          importSession.rows.length,

        batchSize: BATCH_SIZE,

        batches: batches.length,

        failedAtBatch,

        billingStatus,
      },

    }).catch(() => {});

    /*
     * ============================================================
     * 9) PARTIAL RESPONSE
     * ============================================================
     */

    if (failedAtBatch) {
      return res.status(207).json({
        success: false,

        partial: true,

        imported: importedCount,

        importedEmployees,

        importedAdmins,

        failed:
          importSession.rows.length -
          importedCount,

        total:
          importSession.rows.length,

        billingStatus,

        message:
          `${importedCount} of ${importSession.rows.length} employees were created before an error occurred. ` +
          `The completed batches are safe and will not be duplicated. ` +
          `Session ID: ${sessionId}`,
      });
    }

    /*
     * ============================================================
     * 10) SUCCESS RESPONSE
     * ============================================================
     */

    return res.status(201).json({
      success: true,

      imported: importedCount,

      importedEmployees,
      importedAdmins,

      billingStatus,

      message:
        `${importedCount} employees created. Activation emails are being sent in the background.`,

      ...(billingStatus === 'pending_retry'
        ? {
            billingNote:
              'Employees were created successfully. The plan overage billing adjustment is being retried automatically.',
          }
        : {}),
    });

  } catch (err) {
  console.error(
    '[BulkImport] confirm error:',
    err
  );

  /*
   * ============================================================
   * CRITICAL RECOVERY RULE
   *
   * لو حصل error قبل ما أي batch يعمل commit:
   * processing → validated
   *
   * لو حصل error بعد ما batch واحد على الأقل اتعمل:
   * NEVER نرجع validated
   *
   * لأن ده ممكن يسمح بإعادة import للـ batches
   * اللي اتعملت بالفعل.
   * ============================================================
   */

  if (importSession && claimedSession) {

    /*
     * importedCount موجود خارج الـ try،
     * وبالتالي قيمته هنا هي العدد الحقيقي
     * للـ batches اللي عملت COMMIT بالفعل.
     */

    // controllers/bulkImport/employeeBulkImportController.js — جوه catch الخارجي
if (importedCount > 0) {
  await BulkImportSession.updateOne(
    { _id: importSession._id, tenantId: req.tenantId, status: 'processing' },
    {
      $set: {
        status: 'partial',
        billingStatus: importSession.billingStatus || 'pending_retry',
        billingError: err.message,
        billingChargeSnapshot: importSession.billingChargeSnapshot || null, // ✅ سطر جديد
        confirmResult: {
          imported: importedCount,
          importedEmployees,
          importedAdmins,
          failed: importSession.rows.length - importedCount,
        },
      },
    }
  ).catch(() => {});
}else {

      /*
       * مفيش ولا batch اتعمل.
       * هنا فقط نسمح بإعادة المحاولة.
       */

      await BulkImportSession.updateOne(
        {
          _id: importSession._id,
          tenantId: req.tenantId,
          status: 'processing',
        },
        {
          $set: {
            status: 'validated',
          },

          $unset: {
            processingStartedAt: 1,
          },
        }
      ).catch(() => {});
    }
  }

  return res.status(500).json({
    message:
      importedCount > 0
        ? 'Import partially completed. Already-created employees were preserved.'
        : 'Failed to import employees. Please try again.',
  });
}
};

/* ============================================================
   GET /api/users/bulk-import/session/:id/errors
   ✅ Pagination من الباك — بيجيب صفحة واحدة بس من الأخطاء عن طريق
      MongoDB projection ($slice)، مش بيحمّل الـ document كامل في الذاكرة
============================================================ */
exports.getImportSessionErrors = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid sessionId' });

    const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const skip  = (page - 1) * limit;

    // ✅ نجيب meta الجلسة (بدون rows) + صفحة واحدة من الصفوف الغلط بس عن طريق $filter + $slice
    // في aggregation pipeline — بدل ما نحمّل الـ document كامل (اللي ممكن يحتوي 500 صف) في الذاكرة
    const [result] = await BulkImportSession.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(req.params.id), tenantId: req.tenantId } },
      {
        $project: {
          fileName: 1, totalRows: 1, validRows: 1, invalidRows: 1,
          subscriptionCheck: 1, status: 1, createdAt: 1,
          invalidRowsData: {
            $filter: {
              input: '$rows',
              as: 'row',
              cond: { $eq: ['$$row.status', 'invalid'] },
            },
          },
        },
      },
      {
        $project: {
          fileName: 1, totalRows: 1, validRows: 1, invalidRows: 1,
          subscriptionCheck: 1, status: 1, createdAt: 1,
          errors: {
            $slice: ['$invalidRowsData', skip, limit],
          },
        },
      },
    ]);

    if (!result) return res.status(404).json({ message: 'Session not found or expired' });

    res.json({
      sessionId: result._id,
      fileName: result.fileName,
      totalRows: result.totalRows,
      validRows: result.validRows,
      invalidRows: result.invalidRows,
      subscriptionCheck: result.subscriptionCheck,
      status: result.status,
      canConfirm: result.invalidRows === 0 && result.subscriptionCheck?.allowed,
      pagination: {
        page, limit,
        total: result.invalidRows,
        totalPages: Math.ceil(result.invalidRows / limit),
      },
      errors: result.errors.map(r => ({
        rowNumber: r.rowNumber,
        name: r.raw?.['Name'],
        email: r.raw?.['Email'],
        errors: r.errors,
      })),
    });
  } catch (err) {
    console.error('[BulkImport] getImportSessionErrors error:', err);
    res.status(500).json({ message: 'Failed to load session errors' });
  }
};

/* ============================================================
   GET /api/users/bulk-import/session/:id
   ✅ ملخص خفيف بدون الصفوف — بيتستخدم بعد validate مباشرة أو للـ status check
============================================================ */
exports.getImportSession = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid sessionId' });

    const session = await BulkImportSession.findOne(
      { _id: req.params.id, tenantId: req.tenantId },
      { rows: 0 } // ✅ projection — منستبعدش الـ rows الكبيرة من الاستجابة
    ).lean();

    if (!session) return res.status(404).json({ message: 'Session not found or expired' });
    res.json({ session });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load session' });
  }
};



/* ============================================================
   GET /api/users/bulk-import/template

   ⚠ الدالة دي هي الجزء الوحيد اللي اتعدّل في الملف ده.
   التعديل شكلي/إرشادي بس (ألوان، ملاحظات، dropdowns، شيت تعليمات).
   أسماء الأعمدة وترتيبها ونظام قراءة الملف زي ما هم بالظبط.
============================================================ */

exports.downloadEmployeeImportTemplate = async (req, res) => {
  try {
    const [branches, departments] = await Promise.all([
      Branch.find({ tenantId: req.tenantId }).select('name').lean(),
      Department.find({ tenantId: req.tenantId }).select('name').lean(),
    ]);

    const wb = new ExcelJS.Workbook();
    const branchName = branches[0]?.name || 'Main Branch';
    const deptName = departments[0]?.name || '';

    // تاريخ النهارده بتوقيت الشركة (YYYY-MM-DD) — للأمثلة بس
    let todayStr;
    try {
      todayStr = new Date().toLocaleDateString('en-CA', { timeZone: req.tenantTimezone || 'UTC' });
    } catch (_) {
      todayStr = new Date().toISOString().slice(0, 10);
    }

    const REQUIRED_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } }; // أزرق غامق = مطلوب
    const OPTIONAL_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6B7FA8' } }; // أزرق فاتح = اختياري / بشرط
    const ZEBRA_FILL    = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    const SECTION_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBE4F5' } };

    /* ── Sheet 1: Employees ── */
    const ws = wb.addWorksheet('Employees');
    const headers = [
      'Name', 'Email', 'Role', 'Phone', 'Address',
      'Branch(es)', 'Department(s)',
      'Salary', 'Work Start Time', 'Work End Time', 'Working Days',
      'Is Night Shift', 'Work Timezone',
      'Employment Start Date', 'Original Employment Start Date',
      'Workforce Participation',
      'Admin Scope Type', 'Admin Scope Branches',
    ];
    ws.addRow(headers);
    ws.getRow(1).height = 22;
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).alignment = { vertical: 'middle', wrapText: true };
    ws.columns = headers.map(h => ({ width: Math.max(20, h.length + 6) }));

    // ✅ نجبر أعمدة الوقت والتاريخ تفضل نص دايمًا (عشان إكسل ما يحوّلها لتنسيق تاني)
    ['Work Start Time', 'Work End Time', 'Employment Start Date', 'Original Employment Start Date']
      .forEach(h => { ws.getColumn(headers.indexOf(h) + 1).numFmt = '@'; });

    /* ── ملاحظة (hover) + لون لكل هيدر: غامق = مطلوب، فاتح = اختياري/بشرط ── */
    // req: true = مطلوب دايمًا | false = اختياري | 'cond' = مطلوب بشرط
    const COLUMN_GUIDE = {
      'Name': { req: true, note: 'REQUIRED\nEmployee full name.\nExample: Ahmed Ali' },
      'Email': { req: true, note: 'REQUIRED\nValid email, unique in the company and inside this file.\nThe activation link is sent here.\nExample: ahmed@company.com' },
      'Role': { req: false, note: 'OPTIONAL (default: staff)\nWrite: staff  or  admin\nAdmin rows can only be imported by a Global Admin.' },
      'Phone': { req: false, note: 'OPTIONAL\nFree text.\nExample: +201000000000' },
      'Address': { req: false, note: 'OPTIONAL\nFree text.' },
      'Branch(es)': { req: true, note: 'REQUIRED\nExact branch name from the Reference sheet.\nSeveral branches: separate with a comma.\nExample: Main Branch, Nasr City' },
      'Department(s)': { req: false, note: 'OPTIONAL\nExact department name from the Reference sheet.\nSeveral: separate with a comma.' },
      'Salary': { req: 'cond', note: 'REQUIRED (unless VIEW_CONTROL)\nNumbers only, greater than 0.\nNo currency symbol, no commas.\nExample: 12000' },
      'Work Start Time': { req: 'cond', note: 'REQUIRED (unless VIEW_CONTROL)\n24-hour HH:MM with a leading zero.\nExample: 09:00  (NOT 9:00)' },
      'Work End Time': { req: 'cond', note: 'REQUIRED (unless VIEW_CONTROL)\n24-hour HH:MM with a leading zero.\nExample: 17:00' },
      'Working Days': { req: 'cond', note: 'REQUIRED (unless VIEW_CONTROL)\nFull English day names, first letter capital, separated by commas.\nExample: Sunday,Monday,Tuesday,Wednesday,Thursday' },
      'Is Night Shift': { req: false, note: 'OPTIONAL (default: No)\nWrite: Yes  or  No\nUse Yes only if the shift passes midnight (e.g. 22:00 to 06:00).' },
      'Work Timezone': { req: false, note: 'OPTIONAL\nIANA timezone name. Usually leave EMPTY.\nEmpty = branch timezone, then company timezone.\nExample: Africa/Cairo' },
      'Employment Start Date': { req: false, note: 'OPTIONAL\nFormat: YYYY-MM-DD  (example: 2026-10-01)\nThe first day WorkGuard tracks this employee.\nEmpty = today (the import day).' },
      'Original Employment Start Date': { req: false, note: 'OPTIONAL - leave EMPTY for new hires\nFormat: YYYY-MM-DD  (example: 2019-03-01)\nOnly for employees hired BEFORE you started using WorkGuard.\nMust be on or before Employment Start Date.' },
      'Workforce Participation': { req: false, note: 'OPTIONAL (default: INCLUDED)\nWrite: INCLUDED  or  VIEW_CONTROL\nVIEW_CONTROL = admin who only views/manages the dashboard.\nRequires Role = admin and a Global Admin importer.' },
      'Admin Scope Type': { req: 'cond', note: 'REQUIRED only if Role = admin\nWrite: GLOBAL  (all branches)  or  BRANCH  (selected branches).' },
      'Admin Scope Branches': { req: 'cond', note: 'REQUIRED only if Admin Scope Type = BRANCH\nExact branch names, separated by commas.' },
    };

    headers.forEach((h, i) => {
      const cell = ws.getRow(1).getCell(i + 1);
      const g = COLUMN_GUIDE[h];
      cell.fill = g?.req === true ? REQUIRED_FILL : OPTIONAL_FILL;
      if (g?.note) cell.note = g.note;
    });

    ws.views = [{ state: 'frozen', xSplit: 2, ySplit: 1 }]; // تثبيت الهيدر + الاسم + الإيميل

    const EXAMPLE_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CD' } }; // أصفر فاتح — "احذف قبل الرفع"

    // ── مثال 1: موظف جديد عادي (staff) ──
    const row2 = ws.addRow([
      'Ahmed Ali', 'ahmed@example.com', 'staff', '+201000000000', 'Cairo',
      branchName, deptName,
      12000, '09:00', '17:00', 'Sunday,Monday,Tuesday,Wednesday,Thursday',
      'No', 'Africa/Cairo',
      todayStr, '', 'INCLUDED', '', '',
    ]);

    // ── مثال 2: أدمن فرع (Branch Admin) — اشتغل في الشركة من 2019 قبل WorkGuard ──
    const row3 = ws.addRow([
      'Mona Hassan', 'mona.admin@example.com', 'admin', '+201000000001', 'Giza',
      branchName, '',
      15000, '09:00', '17:00', 'Sunday,Monday,Tuesday,Wednesday,Thursday',
      'No', 'Africa/Cairo',
      todayStr, '2019-03-01', 'INCLUDED', 'BRANCH', branchName,
    ]);

    // ── مثال 3: حساب View & Control (بدون راتب/جدول عمل — إداري بس) ──
    const row4 = ws.addRow([
      'Sara Youssef', 'sara.viewcontrol@example.com', 'admin', '', '',
      branchName, '',
      '', '', '', '',
      '', '',
      todayStr, '', 'VIEW_CONTROL', 'GLOBAL', '',
    ]);

    [row2, row3, row4].forEach(r => {
      r.height = 18;
      r.eachCell({ includeEmpty: true }, c => { c.fill = EXAMPLE_FILL; });
    });

    const noteRow = ws.addRow(['⚠ Delete these 3 example rows AND this warning row before uploading your real data. See the "Instructions" sheet for how to fill each column.']);
    ws.mergeCells(noteRow.number, 1, noteRow.number, headers.length);
    noteRow.getCell(1).font = { italic: true, bold: true, color: { argb: 'FFB91C1C' } };
    noteRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

    /* ── Dropdowns للأعمدة اللي قيمها محددة (مساعدة للمستخدم بس — الباك بيقرا النص نفسه) ── */
    const DROPDOWN_ROWS = 1000;
    const addDropdown = (headerName, list) => {
      const col = headers.indexOf(headerName) + 1;
      for (let r = 2; r <= DROPDOWN_ROWS; r++) {
        if (r === noteRow.number) continue; // الصف المدموج بتاع التحذير
        ws.getCell(r, col).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`"${list.join(',')}"`],
          showErrorMessage: true,
          errorTitle: 'Invalid value',
          error: `Allowed values: ${list.join(', ')}`,
        };
      }
    };
    addDropdown('Role', ['staff', 'admin']);
    addDropdown('Is Night Shift', ['Yes', 'No']);
    addDropdown('Workforce Participation', ['INCLUDED', 'VIEW_CONTROL']);
    addDropdown('Admin Scope Type', ['GLOBAL', 'BRANCH']);

    /* ── Sheet 2: Instructions ── */
    const wsInfo = wb.addWorksheet('Instructions');
    wsInfo.columns = [{ width: 30 }, { width: 14 }, { width: 50 }, { width: 28 }, { width: 70 }];

    const addSection = (title) => {
      wsInfo.addRow([]);
      const r = wsInfo.addRow([title]);
      wsInfo.mergeCells(r.number, 1, r.number, 5);
      r.height = 22;
      r.getCell(1).font = { bold: true, size: 12, color: { argb: 'FF1F3864' } };
      r.getCell(1).fill = SECTION_FILL;
      r.getCell(1).alignment = { vertical: 'middle', indent: 1 };
    };

    const addText = (text, { height = 30, italic = false, color } = {}) => {
      const r = wsInfo.addRow([text]);
      wsInfo.mergeCells(r.number, 1, r.number, 5);
      r.height = height;
      r.getCell(1).alignment = { wrapText: true, vertical: 'top', indent: 1 };
      r.getCell(1).font = { italic, ...(color ? { color: { argb: color } } : {}) };
    };

    const title = wsInfo.addRow(['Employee Bulk Import - Instructions']);
    wsInfo.mergeCells(title.number, 1, title.number, 5);
    title.height = 28;
    title.getCell(1).font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
    title.getCell(1).fill = REQUIRED_FILL;
    title.getCell(1).alignment = { vertical: 'middle', indent: 1 };

    addSection('1. How to fill the file');
    [
      'Step 1: Go to the "Employees" sheet. Delete the 3 yellow example rows and the red warning row below them.',
      'Step 2: Write ONE employee per row, starting from row 2. Do not rename, move, add or delete any column header.',
      'Step 3: Dark blue header = required. Light blue header = optional or conditional. Hover over any header to see a short hint.',
      'Step 4: Branch and department names must be copied exactly from the "Reference" sheet.',
      'Step 5: Save as .xlsx and upload. The system checks every row first and shows you the errors. Nothing is created until you confirm.',
      'If ANY row has an error, nothing can be imported. Fix the file and upload it again.',
    ].forEach(t => addText(t, { height: 20 }));

    addSection('2. Writing style (very important)');
    [
      'Dates: always YYYY-MM-DD (year-month-day), e.g. 2026-10-01. Formats like 01/10/2026 or 1-10-2026 are rejected. The date cells are Text-formatted, so Excel will not change what you type.',
      'Times: 24-hour HH:MM with a leading zero, e.g. 09:00 or 17:30. Write 09:00, not 9:00, and do not use AM/PM.',
      'Working Days: full English names with a capital first letter, separated by commas, e.g. Sunday,Monday,Tuesday. "sunday", "Sun" or Arabic names are rejected.',
      'Several values in one cell (branches, departments): separate with a comma, e.g. Main Branch, Nasr City.',
      'Yes / No columns: write Yes or No. Any other text is treated as No.',
      'Salary: digits only (12000). No currency symbol, no thousands separator, and it must be greater than 0.',
      'Names of branches / departments: must match the Reference sheet exactly (capital letters do not matter, spelling does).',
      'Do not leave spaces or extra text inside cells you do not need. Leave optional cells completely empty.',
    ].forEach(t => addText(t, { height: 34 }));

    addSection('3. The two date columns - what is the difference?');
    addText(
      'Employment Start Date = the first day WorkGuard starts TRACKING this employee (attendance, payroll, leave). ' +
      'It is saved as the official start in the employee\'s employment history. Leave it empty to use today (the import day). ' +
      'Tip: use the first day of your payroll period or the day your team starts using WorkGuard. Do NOT put an old hire date here.',
      { height: 62 }
    );
    addText(
      'Original Employment Start Date = the REAL date the person joined the company, only for employees hired BEFORE you started using WorkGuard (company migration). ' +
      'Leave it EMPTY for new hires (it will equal Employment Start Date). It must be on or before Employment Start Date, otherwise the row is rejected.',
      { height: 62 }
    );
    addText(
      'Example: an employee hired on 2019-03-01 and your company starts WorkGuard on 2026-10-01  =>  Original = 2019-03-01, Employment Start = 2026-10-01. ' +
      'A brand-new hire starting today  =>  Employment Start = today (or empty), Original = empty.',
      { height: 48, italic: true }
    );
    addText(
      'Both dates are interpreted in the employee\'s timezone (Work Timezone, else branch timezone, else company timezone).',
      { height: 20, italic: true }
    );

    addSection('4. Column guide');
    const colHeader = wsInfo.addRow(['Column', 'Required?', 'What to write', 'Example', 'Why it matters / Tips']);
    colHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    colHeader.eachCell(c => { c.fill = REQUIRED_FILL; c.alignment = { vertical: 'middle', wrapText: true }; });

    const YES = 'Yes', OPT = 'Optional', COND = 'Conditional';
    const guideRows = [
      ['Name', YES, 'Employee full name.', 'Ahmed Ali', 'Shown in reports, payslips and the activation email.'],
      ['Email', YES, 'Valid email, unique in the company and inside this file.', 'ahmed@company.com', 'The activation link is sent here and it is the login. An email that already exists in the company is rejected.'],
      ['Role', OPT, '"staff" (default) or "admin".', 'staff', 'Admin rows can only be imported by a Global Admin. Each admin also counts toward your plan\'s admin limit.'],
      ['Phone', OPT, 'Free text.', '+201000000000', 'Informational only.'],
      ['Address', OPT, 'Free text.', 'Cairo', 'Informational only.'],
      ['Branch(es)', YES, 'Exact branch name(s) from the Reference sheet. Several: comma-separated.', 'Main Branch', 'Required for every row, including admins and View & Control accounts. A typo = row rejected. If you are a Branch Admin, only branches inside your scope are accepted.'],
      ['Department(s)', OPT, 'Exact department name(s) from the Reference sheet.', 'Sales', 'Used for filtering, reports and department-level policies.'],
      ['Salary', COND, 'Number greater than 0. Not needed for VIEW_CONTROL.', '12000', 'Base for payroll and absence / late deductions.'],
      ['Work Start Time', COND, '24-hour HH:MM. Not needed for VIEW_CONTROL.', '09:00', 'Used to calculate lateness and daily working hours (calculated automatically).'],
      ['Work End Time', COND, '24-hour HH:MM. Not needed for VIEW_CONTROL.', '17:00', 'Used to calculate early leave and daily working hours. Must be after the start time, unless Is Night Shift = Yes.'],
      ['Working Days', COND, 'Full English day names, comma-separated. Not needed for VIEW_CONTROL.', 'Sunday,Monday,Tuesday,Wednesday,Thursday', 'Defines the work days; every other day is a weekly off. Required working days is calculated from this list.'],
      ['Is Night Shift', OPT, 'Yes / No (default No).', 'No', 'Yes only if the shift crosses midnight (end time earlier than start time).'],
      ['Work Timezone', OPT, 'IANA timezone name. Usually leave empty.', 'Africa/Cairo', 'Empty = branch timezone, then company timezone. Set it only if this employee works in a different timezone from the branch.'],
      ['Employment Start Date', OPT, 'YYYY-MM-DD.', todayStr, 'First day WorkGuard tracks this employee. Empty = import day. See section 3.'],
      ['Original Employment Start Date', OPT, 'YYYY-MM-DD. Leave EMPTY for new hires.', '2019-03-01', 'Real hire date for employees who joined before WorkGuard. Must be on or before Employment Start Date. See section 3.'],
      ['Workforce Participation', OPT, '"INCLUDED" (default) or "VIEW_CONTROL".', 'INCLUDED', 'INCLUDED = counted in attendance/payroll. VIEW_CONTROL = admin account with dashboard access only, not counted as an employee (no salary or schedule needed). Requires Role = admin and a Global Admin importer.'],
      ['Admin Scope Type', COND, 'Only when Role = admin: GLOBAL or BRANCH.', 'BRANCH', 'GLOBAL = access to all branches. BRANCH = limited to the branches in the next column.'],
      ['Admin Scope Branches', COND, 'Only when Admin Scope Type = BRANCH. Comma-separated branch names.', 'Main Branch', 'The branches this admin can manage. Can differ from the admin\'s own Branch(es) column.'],
    ];
    guideRows.forEach((r, i) => {
      const row = wsInfo.addRow(r);
      row.eachCell(c => { c.alignment = { wrapText: true, vertical: 'top' }; });
      if (i % 2 === 1) row.eachCell(c => { c.fill = ZEBRA_FILL; });
    });

    addSection('5. Common mistakes that cause rejected rows');
    [
      'Example rows or the red warning row were left in the file.',
      'Time written as 9:00 instead of 09:00, or with AM/PM.',
      'Working day written in lowercase, abbreviated, or in Arabic.',
      'Date written as DD/MM/YYYY instead of YYYY-MM-DD.',
      'Branch or department name misspelled or not in the Reference sheet.',
      'Same email twice in the file, or an email that already exists in the company.',
      'Salary written with a currency symbol or comma, or left empty (for non-VIEW_CONTROL rows).',
      'Original Employment Start Date later than Employment Start Date.',
      'Role = admin without Admin Scope Type (and Admin Scope Branches when it is BRANCH).',
    ].forEach(t => addText('• ' + t, { height: 20 }));

    addSection('6. Handled automatically (do not add these columns)');
    [
      ['Working Hours Per Day / Required Working Days', 'Calculated from Work Start/End Time and Working Days.'],
      ['Deduction Rates (Absence / Late / Early)', 'Determined automatically by your Attendance Policy hierarchy - not set per employee.'],
      ['Remote Absence / Transit Allowance / Fully Remote', 'Not available via bulk import. Set later from Edit Employee if needed (Fully Remote can only be changed by a Global Admin).'],
      ['Leave balances', 'Created automatically from your leave policy (not created for VIEW_CONTROL accounts).'],
      ['Activation', 'Each employee receives an activation email (valid for 7 days) after the import completes.'],
    ].forEach(r => {
      const row = wsInfo.addRow([r[0], '', r[1]]);
      wsInfo.mergeCells(row.number, 3, row.number, 5);
      row.getCell(1).alignment = { wrapText: true, vertical: 'top' };
      row.getCell(3).alignment = { wrapText: true, vertical: 'top' };
      row.height = 30;
    });

    addSection('7. Limits');
    addText(`Maximum ${MAX_ROWS} employees per file. For larger companies, split into multiple files.`, { height: 20, italic: true, color: 'FF6B7280' });

    /* ── Sheet 3: Reference ── */
    const wsRef = wb.addWorksheet('Reference');
    wsRef.columns = [{ width: 32 }, { width: 32 }];
    wsRef.addRow(['Branches', 'Departments']);
    wsRef.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsRef.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } };
    const maxLen = Math.max(branches.length, departments.length);
    for (let i = 0; i < maxLen; i++) {
      wsRef.addRow([branches[i]?.name || '', departments[i]?.name || '']);
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="employee_import_template.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('[BulkImport] template error:', err);
    res.status(500).json({ message: 'Failed to generate template' });
  }
};