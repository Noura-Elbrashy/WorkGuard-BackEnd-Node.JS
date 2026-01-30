
// const Holiday = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// module.exports = async function isHoliday(date, branchId, userId) {
//   try {
//     const dayStart = normalizeDay(date);
//     const dayEnd = new Date(dayStart);
//     dayEnd.setHours(23, 59, 59, 999);


//     const query = {
//         status: 'active',
//       startDate: { $lte: dayEnd },
//       endDate: { $gte: dayStart },
//       $or: [{ scope: 'global' }]
//     };

//     if (branchId) {
//       query.$or.push({ scope: 'branch', branch: branchId });
//     }

//     if (userId) {
//       query.$or.push({ scope: 'user', user: userId });
//     }

//     const holidays = await Holiday.find(query).lean();
//     if (!holidays.length) return null;

//     const priorityOrder = { user: 3, branch: 2, global: 1 };

//     holidays.sort(
//       (a, b) =>
//         (priorityOrder[b.scope] || 0) -
//         (priorityOrder[a.scope] || 0)
//     );

//     return holidays[0];
//   } catch (err) {
//     console.error('isHoliday error:', err);
//     return null;
//   }
// };

const Holiday = require('../models/Holiday');
const normalizeDay = require('./normalizeDay');

const PRIORITY = {
  user: 3,
  branch: 2,
  global: 1
};

module.exports = async function isHoliday(date, branchId, userId) {
  try {
    const day = normalizeDay(date);
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    const query = {
      status: 'active',
      startDate: { $lte: dayEnd },
      endDate: { $gte: day },
      $or: [{ scope: 'global' }]
    };

    if (branchId) {
      query.$or.push({ scope: 'branch', branch: branchId });
    }

    if (userId) {
      query.$or.push({ scope: 'user', user: userId });
    }

    const holidays = await Holiday.find(query).lean();
    if (!holidays.length) return null;

    // فلترة الإلغاءات الجزئية
    const valid = holidays.filter(h => {
      if (!h.cancelFrom) return true;
      return day < new Date(h.cancelFrom);
    });

    if (!valid.length) return null;

    // أعلى أولوية
    valid.sort(
      (a, b) => (PRIORITY[b.scope] || 0) - (PRIORITY[a.scope] || 0)
    );

    return valid[0];
  } catch (err) {
    console.error('isHoliday error:', err);
    return null;
  }
};


