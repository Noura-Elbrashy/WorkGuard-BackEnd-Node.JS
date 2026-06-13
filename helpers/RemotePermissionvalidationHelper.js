
//const mongoose = require('mongoose');

/**
 * ✅ Validate Remote Permission input
 */
// exports.validateRemotePermissionInput = (data) => {
//   const { 
//     userId, 
//     userIds, 
//     branchId, 
//     date, 
//     dateFrom, 
//     dateTo,
//     isSingle,
//     isBulk
//   } = data;

//   // 1️⃣ Single Permission Validation
//   if (isSingle) {
//     // User ID
//     if (!userId) {
//       return { 
//         valid: false, 
//         message: 'Employee must be specified',
//         field: 'userId'
//       };
//     }

//     if (!mongoose.Types.ObjectId.isValid(userId)) {
//       return { 
//         valid: false, 
//         message: 'Invalid employee ID',
//         field: 'userId'
//       };
//     }

//     // Date
//     if (!date) {
//       return { 
//         valid: false, 
//         message: 'Date is required',
//         field: 'date'
//       };
//     }

//     const targetDate = new Date(date);
//     if (isNaN(targetDate.getTime())) {
//       return { 
//         valid: false, 
//         message: 'Invalid date',
//         field: 'date'
//       };
//     }

//     // Branch ID (optional, but must be valid if provided)
//     if (branchId && !mongoose.Types.ObjectId.isValid(branchId)) {
//       return { 
//         valid: false, 
//         message: 'Invalid branch ID',
//         field: 'branchId'
//       };
//     }
//   }

//   // 2️⃣ Bulk Permission Validation
//   if (isBulk) {
//     // Must provide either userIds or branchId
//     if (!userIds && !branchId) {
//       return { 
//         valid: false, 
//         message: 'You must specify employees or a branch',
//         field: 'userIds'
//       };
//     }

//     // Validate userIds array
//     if (userIds) {
//       if (!Array.isArray(userIds)) {
//         return { 
//           valid: false, 
//           message: 'Employee list must be an array',
//           field: 'userIds'
//         };
//       }

//       if (userIds.length === 0) {
//         return { 
//           valid: false, 
//           message: 'At least one employee must be selected',
//           field: 'userIds'
//         };
//       }

//       // Max 100 users at once
//       if (userIds.length > 100) {
//         return { 
//           valid: false, 
//           message: 'Cannot grant permissions to more than 100 employees at once',
//           field: 'userIds'
//         };
//       }

//       // Validate each user ID
//       for (const id of userIds) {
//         if (!mongoose.Types.ObjectId.isValid(id)) {
//           return { 
//             valid: false, 
//             message: 'One or more employee IDs are invalid',
//             field: 'userIds'
//           };
//         }
//       }
//     }

//     // Validate branchId
//     if (branchId && !mongoose.Types.ObjectId.isValid(branchId)) {
//       return { 
//         valid: false, 
//         message: 'Invalid branch ID',
//         field: 'branchId'
//       };
//     }

//     // Must provide either date or dateFrom
//     if (!date && !dateFrom) {
//       return { 
//         valid: false, 
//         message: 'You must specify a date or a date range',
//         field: 'dateFrom'
//       };
//     }

//     // Validate date
//     if (date) {
//       const d = new Date(date);
//       if (isNaN(d.getTime())) {
//         return { 
//           valid: false, 
//           message: 'Invalid date',
//           field: 'date'
//         };
//       }
//     }

//     // Validate dateFrom
//     if (dateFrom) {
//       const from = new Date(dateFrom);
//       if (isNaN(from.getTime())) {
//         return { 
//           valid: false, 
//           message: 'Invalid start date',
//           field: 'dateFrom'
//         };
//       }

//       // Validate dateTo if provided
//       if (dateTo) {
//         const to = new Date(dateTo);
//         if (isNaN(to.getTime())) {
//           return { 
//             valid: false, 
//             message: 'Invalid end date',
//             field: 'dateTo'
//           };
//         }

//         if (to < from) {
//           return { 
//             valid: false, 
//             message: 'End date cannot be before start date',
//             field: 'dateTo'
//           };
//         }
//       }
//     }
//   }

//   return { valid: true };
// };










//helpers/RemotePermissionvalidationHelper.js
/* ✅ Validate date format*/

const mongoose = require('mongoose');
const { normalizeDay } = require('../helpers/normalizeDay');


exports.validateRemotePermissionInput = (data,timezone) => {
  const {
    userId,
    userIds,
    branchId,
    date,
    dateFrom,
    dateTo,
    isSingle,
    isBulk
  } = data;

  if (isSingle) {
    if (!userId) {
      return {
        valid: false,
        code: 'REMOTE_PERMISSION.USER_REQUIRED',
        field: 'userId'
      };
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return {
        valid: false,
        code: 'REMOTE_PERMISSION.USER_INVALID',
        field: 'userId'
      };
    }

    if (!date) {
      return {
        valid: false,
        code: 'REMOTE_PERMISSION.DATE_REQUIRED',
        field: 'date'
      };
    }

    // if (isNaN(new Date(date).getTime())) {
    //   return {
    //     valid: false,
    //     code: 'REMOTE_PERMISSION.DATE_INVALID',
    //     field: 'date'
    //   };
    // }

    const normalized = normalizeDay(date, timezone);

if (!normalized) {
  return {
    valid: false,
    code: 'REMOTE_PERMISSION.DATE_INVALID',
    field: 'date'
  };
}

    if (branchId && !mongoose.Types.ObjectId.isValid(branchId)) {
      return {
        valid: false,
        code: 'REMOTE_PERMISSION.BRANCH_INVALID',
        field: 'branchId'
      };
    }
  }

  if (isBulk) {
    if (!userIds && !branchId) {
      return {
        valid: false,
        code: 'REMOTE_PERMISSION.TARGET_REQUIRED'
      };
    }

    //if (!date && !dateFrom) 
      if (!date && (!dateFrom || !dateTo)){
      return {
        valid: false,
        code: 'REMOTE_PERMISSION.DATE_RANGE_REQUIRED'
      };
    }

//     const from = normalizeDay(dateFrom, timezone);
// const to   = normalizeDay(dateTo, timezone);
let from = null;
let to   = null;

if (dateFrom) from = normalizeDay(dateFrom, timezone);
if (dateTo)   to   = normalizeDay(dateTo, timezone);

if ((dateFrom || dateTo) && (!from || !to || to < from)) {
  return {
    valid: false,
    code: 'REMOTE_PERMISSION.DATE_RANGE_INVALID'
  };
}

// //if (to < from)
//   if (!from || !to || to < from) {
//   return {
//     valid: false,
//     code: 'REMOTE_PERMISSION.DATE_RANGE_INVALID'
//   };
// }

    // if (dateTo && new Date(dateTo) < new Date(dateFrom)) {
    //   return {
    //     valid: false,
    //     code: 'REMOTE_PERMISSION.DATE_RANGE_INVALID'
    //   };
    // }


  }

  return { valid: true };
};

/**
 * ✅ Validate date format
 */
exports.isValidDate = (dateString) => {
  const date = new Date(dateString);
  return !isNaN(date.getTime());
};

/**
 * ✅ Check if date is today or in the future
 */
exports.isFutureDate = (dateString, timezone) => {
  if (!timezone) throw new Error('timezone is required');

  const date  = normalizeDay(dateString, timezone);
  const today = normalizeDay(new Date(), timezone);
if (!date || !today) return false;

  return date >= today;
};

/**
 * ✅ Validate ObjectId
 */
exports.isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

/**
 * ✅ Sanitize reason text
 */
exports.sanitizeReason = (reason) => {
  if (!reason || typeof reason !== 'string') {
    return '';
  }

  // Remove HTML tags
  let sanitized = reason.replace(/<[^>]*>?/gm, '');
  
  // Trim whitespace
  sanitized = sanitized.trim();
  
  // Max length: 500 characters
  if (sanitized.length > 500) {
    sanitized = sanitized.substring(0, 500);
  }
  
  return sanitized;
};
