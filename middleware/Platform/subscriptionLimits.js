// // middleware/platform/subscriptionLimits.js
// const SubscriptionService = require('../../services/subscription/SubscriptionService');
// const PlatformLog = require('../../models/Platform/PlatformLog');

// const LIMIT_ACTION_MAP = {
//   employees: 'employeeLimitReached',
//   branches: 'branchLimitReached',
//   admins: 'adminLimitReached',
// };

// /**
//  * Factory عامة — بتبني middleware للتحقق من Resource معين.
//  * ⚠️ بتعتمد على SubscriptionService.validateResourceLimit كمصدر وحيد للقرار.
//  */
// function buildLimitMiddleware(resource) {
//   return async function (req, res, next) {
//     try {
//       const decision = await SubscriptionService.validateResourceLimit(req.tenantId, resource);

//       if (!decision.allowed) {
//         // Fire-and-forget — تسجيل الحدث للمتابعة من الـ Platform، مش لازم يبطئ الطلب
//         PlatformLog.create({
//           tenantId: req.tenantId,
//           action: LIMIT_ACTION_MAP[resource],
//           status: 'warning',
//           reason: decision.message,
//           metadata: decision,
//         }).catch(() => {});
// return res.status(403).json({
//   success: false,

//   message:
//     decision.message ||
//     'You have reached your subscription limit.',

//   code: decision.reason,

//   resource,

//   policy:
//     decision.policy ?? null,

//   limit:
//     decision.limit ?? null,

//   usage:
//     decision.usageCount ?? null,
// });
//         // return res.status(403).json({
//         //   success: false,
//         //   message:
//         //     decision.message ||
//         //     'You have reached your subscription limit for this resource.',
//         //   code: decision.reason,
//         //   limit: decision.limit ?? null,
//         //   usage: decision.usageCount ?? null,
//         // });
//       }

//       // ✅ Overage مسموح — مانوقفش الطلب، بس نحمل التفاصيل عشان الكنترولر
//       // يقدر يرجعها في الـ Response النهائي (تحذير للفرونت + Confirmation)
// //       if (decision.overage) {
// //         req.subscriptionOverage = req.subscriptionOverage || {};
// //         req.subscriptionOverage[resource] = decision;

// //         req.subscriptionWarnings =
// //   req.subscriptionWarnings || [];

// // req.subscriptionWarnings.push({

// //   resource,

// //   policy: decision.policy,

// //   unitPrice: decision.unitPrice,

// //   extraUnits: decision.extraUnits,

// //   additionalCost:
// //     decision.additionalCost,

// //   message:
// //     decision.message,
// // // resourceName: resource,
// // currency: decision.currency,

// // });

// //         PlatformLog.create({
// //           tenantId: req.tenantId,
// //           action: 'overageCreated',
// //           status: 'warning',
// //           reason:
// // decision.message,
// //           metadata: decision,
// //         }).catch(() => {});
// //       }
// if (
//     decision.overage &&
//     req.body.confirmOverage !== true
// ) {

//     return res.status(409).json({

//         success:false,

//         requiresConfirmation:true,

//         resource,

//         policy:decision.policy,

//         unitPrice:decision.unitPrice,

//         additionalCost:decision.additionalCost,

//         currency:decision.currency,

//         message:decision.message,

//     });

// }
//       next();
//     } catch (err) {
//       console.error(`[checkResourceLimit:${resource}]`, err);
//       return res.status(500).json({ message: 'Failed to validate subscription limits' });
//     }
//   };
// }

// const checkEmployeeLimit = buildLimitMiddleware('employees');
// const checkBranchLimit = buildLimitMiddleware('branches');
// const _checkAdminLimitRaw = buildLimitMiddleware('admins');

// /**
//  * ⚠️ حالة خاصة: الأدمن بيستهلك خانة "موظف" وخانة "أدمن" في نفس الوقت
//  * (نفس السطر بيتحسب في getActiveEmployees و getActiveAdmins معًا).
//  * فبنطبّق فحص حد الأدمن فقط لو الطلب فعليًا بيُنشئ/يرقّي مستخدم لدور admin.
//  * لو الطلب لموظف عادي (role !== 'admin')، بنعدي على طول من غير فحص إضافي.
//  */
// function checkAdminLimit(req, res, next) {
//   if (req.body?.role !== 'admin') return next();
//   return _checkAdminLimitRaw(req, res, next);
// }

// module.exports = {
//   checkEmployeeLimit,
//   checkBranchLimit,
//   checkAdminLimit,
// };




// middleware/platform/subscriptionLimits.js

const SubscriptionService = require('../../services/subscription/SubscriptionService');
const PlatformLog = require('../../models/Platform/PlatformLog');

const LIMIT_ACTION_MAP = {
  employees: 'employeeLimitReached',
  branches: 'branchLimitReached',
  admins: 'adminLimitReached',
};

/**
 * Generic middleware for validating subscription resource limits.
 *
 * Responsibilities:
 * - Reject requests when the subscription does NOT allow the operation.
 * - Log limit violations for platform monitoring.
 *
 * Overage confirmation and pending charge creation are handled
 * inside the controller within the database transaction.
 */
function buildLimitMiddleware(resource) {
  return async function (req, res, next) {
    try {

      const decision =
        await SubscriptionService.validateResourceLimit(
          req.tenantId,
          resource
        );
      // Subscription does not allow this operation.
      if (!decision.allowed) {

        // Fire-and-forget platform audit.
        PlatformLog.create({
          tenantId: req.tenantId,
          action: LIMIT_ACTION_MAP[resource],
          status: 'warning',
          reason: decision.message,
          metadata: decision,
        }).catch(() => {});

        return res.status(403).json({

          success: false,

          message:
            decision.message ||
            'You have reached your subscription limit.',

          code: decision.reason,

          resource,

          policy:
            decision.policy ?? null,

          limit:
            decision.limit ?? null,

          usage:
            decision.usageCount ?? null,

        });

      }

      // Allowed (including overage).
      // The controller is responsible for:
      // - Confirmation (confirmOverage)
      // - Pending charge creation
      // - Database transaction
      return next();

    } catch (err) {

      console.error(
        `[checkResourceLimit:${resource}]`,
        err
      );

      return res.status(500).json({
        message:
          'Failed to validate subscription limits',
      });

    }
  };
}

const checkEmployeeLimit =
  buildLimitMiddleware('employees');

const checkBranchLimit =
  buildLimitMiddleware('branches');

const _checkAdminLimitRaw =
  buildLimitMiddleware('admins');

/**
 * Admins consume both an employee slot and an admin slot.
 * Only validate the admin limit when the request is actually
 * creating or promoting a user to the admin role.
 */
function checkAdminLimit(req, res, next) {

  if (req.body?.role !== 'admin') {
    return next();
  }

  return _checkAdminLimitRaw(req, res, next);

}

module.exports = {
  checkEmployeeLimit,
  checkBranchLimit,
  checkAdminLimit,
};