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
