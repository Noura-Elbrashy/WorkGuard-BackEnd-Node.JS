
/* ============================================================
   controllers/overtimeBonus/overtimeEntryController.js
    Multi-tenant SaaS — tenantId في كل query بدون استثناء
   
   ============================================================ */

const OvertimeEntry = require('../../models/OvertimeEntry');
const PayrollRun    = require('../../models/PayrollRun');
const mongoose      = require('mongoose');
const scopeGuard    = require('../../security/scopeGuard');
const { normalizeDay ,resolveTimezone,getDayBoundaries} = require('../../helpers/normalizeDay');
const Log                    = require('../../models/Log');
const User                   = require('../../models/User');
const Branch = require('../../models/Branch');
const { notifyDashboardChanged } = require('../../services/notifications/dashboardRealtime.service');

const { attachUserAvatars } = require('../../services/profilePicture.service');

const VALID_TYPES = ['BEFORE_SHIFT', 'AFTER_SHIFT_DAY', 'AFTER_SHIFT_NIGHT', 'WEEKLY_OFF', 'HOLIDAY', 'EXCEPTIONAL'];

const VALID_STATUS = ['pending', 'approved', 'rejected'];

// function normalizeDate(date) {
//   const d = new Date(date); d.setHours(0, 0, 0, 0); return d;
// }

function validatePagination(page, limit) {
  const pageNum  = Math.max(parseInt(page)  || 1,  1);
  const limitNum = Math.min(parseInt(limit) || 20, 100);
  return { page: pageNum, limit: limitNum, skip: (pageNum - 1) * limitNum };
}

/* =========================================================
   Payroll lock helpers
   (entry.date دايماً UTC midnight، فبنستخدم UTC زي recalculateDayForUser)
========================================================= */
const MAX_BULK = 500;

const periodOf = (date) => {
  const d = new Date(date);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
};

const lockKey = (e) => {
  const { year, month } = periodOf(e.date);
  return `${e.user}|${year}|${month}`;
};

// فحص واحد (للـ approve / reject الفردي)
async function isEntryPayrollLocked(tenantId, entry) {
  const { year, month } = periodOf(entry.date);
  return !!(await PayrollRun.exists({
    tenantId, user: entry.user,
    'period.year': year, 'period.month': month,
    status: 'approved',
  }));
}

// فحص مجمّع (للـ bulk): query واحد لكل الموظفين
async function getLockedKeys(tenantId, entries) {
  const users = [...new Set(entries.map(e => String(e.user)))];
  if (!users.length) return new Set();

  const runs = await PayrollRun.find({
    tenantId, user: { $in: users }, status: 'approved',
  }).select('user period').lean();

  return new Set(runs.map(r => `${r.user}|${r.period.year}|${r.period.month}`));
}
/* =========================================================
   GET ENTRIES
========================================================= */
exports.getEntries = async (req, res) => {
  try {
    const { userId, type, status, source, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
    const { page: pageNum, limit: limitNum, skip } = validatePagination(page, limit);

    // ✅ tenantId في الـ filter
    const filter = { tenantId: req.tenantId };

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });
      if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });
      filter.user = userId;
    } else {
      const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
      if (scopedUserIds) filter.user = { $in: scopedUserIds };
    }

    if (type) {
      if (!VALID_TYPES.includes(type)) return res.status(400).json({ message: `type must be one of ${VALID_TYPES.join(', ')}` });
      filter.type = type;
    }
    if (status) {
      if (!VALID_STATUS.includes(status)) return res.status(400).json({ message: `status must be one of ${VALID_STATUS.join(', ')}` });
      filter.status = status;
    }
    if (source) filter.source = source;
    
    
    if (dateFrom || dateTo) {
      filter.date = {};

//let tz = req.tenantTimezone; // fallback

// لو فيه user محدد → استخدم timezone بتاعه
// if (userId) {
//   const user = await User.findById(userId).select('branches').lean();
//   const branchId = user?.branches?.length === 1 ? user.branches[0] : null;

//   if (branchId) {
//     const branch = await Branch.findById(branchId).select('timezone').lean();
//     tz = resolveTimezone(branch, req.tenant);
//   }
// }
//
const tz = req.tenantTimezone;

if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, tz);

if (dateTo) {
  const end = normalizeDay(dateTo, tz);
  // const next = new Date(end);
  // next.setUTCDate(next.getUTCDate() + 1);

  const next = new Date(end.getTime() + 24 * 60 * 60 * 1000);

  filter.date.$lt = next;
}}



// if (dateTo) {
//   const end = normalizeDay(dateTo, tz);
//   end.setUTCHours(23, 59, 59, 999);
//   filter.date.$lte = end;
// }}


const ALLOWED_SORT_FIELDS = [
  'date',
  'createdAt',
  'amount',
  'status',
  'type'
];

const sortBy =
  ALLOWED_SORT_FIELDS.includes(req.query.sortBy)
    ? req.query.sortBy
    : 'date';

const sortOrder =
  req.query.sortOrder === 'asc'
    ? 1
    : -1;

    const statsFilter = { ...filter };

delete statsFilter.status;
delete statsFilter.type;
delete statsFilter.source;


    const [entries, total,
       totalEntries,
  approvedEntries,
  pendingEntries,
  rejectedEntries,
  exceptionalEntries,
autoGeneratedEntries] = await Promise.all([

      OvertimeEntry.find(filter)
        .populate('user', 'name email workTimezone')
        .populate('approvedBy', 'name').populate('createdBy', 'name')

        .sort({ [sortBy]: sortOrder })
        //.sort({ date: -1 })
        
        .skip(skip).limit(limitNum).lean(),
      OvertimeEntry.countDocuments(filter),

//       OvertimeEntry.countDocuments({
//   tenantId: req.tenantId,
//     ...statsFilter,
// }),
OvertimeEntry.countDocuments(statsFilter),

OvertimeEntry.countDocuments({
  // tenantId: req.tenantId,
    ...statsFilter,
  status: 'approved'
}),

OvertimeEntry.countDocuments({
  // tenantId: req.tenantId,
    ...statsFilter,
  status: 'pending'
}),

OvertimeEntry.countDocuments({
  // tenantId: req.tenantId,
    ...statsFilter,
  status: 'rejected'
}),

OvertimeEntry.countDocuments({
  // tenantId: req.tenantId,
    ...statsFilter,
  type: 'EXCEPTIONAL'
}),
OvertimeEntry.countDocuments({
  ...statsFilter,
  source: 'auto'
}),
    ]);

    const entriesWithAvatars = await attachUserAvatars(entries, {
  tenantId: req.tenantId,
});

    res.json({
     data: entriesWithAvatars,
      pagination: {
  page: pageNum,
  limit: limitNum,
  total,
  pages: Math.ceil(total / limitNum),

  hasNextPage:
    pageNum < Math.ceil(total / limitNum),

  hasPrevPage:
    pageNum > 1
},

  stats: {
    totalEntries,
    approvedEntries,
    pendingEntries,
    rejectedEntries,
    exceptionalEntries,
    autoGeneratedEntries
  }
      
     
    
    });

  } catch (err) {
    console.error('GET OVERTIME ENTRIES ERROR:', err);
    res.status(500).json({ message: 'Failed to fetch overtime entries' });
  }
};


/* =========================================================
   GET ENTRY BY ID
========================================================= */
exports.getEntryById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const entry = await OvertimeEntry.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('user', 'name email workTimezone branches').populate('approvedBy', 'name').populate('createdBy', 'name').lean();

    if (!entry) return res.status(404).json({ message: 'OvertimeEntry not found' });

    if (!await scopeGuard.canAccessUser(req.user, entry.user._id))
      return res.status(403).json({ message: 'User outside your scope' });

    res.json({ data: entry });

  } catch (err) {
    console.error('GET ENTRY ERROR:', err);
    res.status(500).json({ message: 'Failed to fetch overtime entry' });
  }
};


/* =========================================================
   ADD EXCEPTIONAL BONUS
========================================================= */
exports.addExceptional = async (req, res) => {
  try {
    const { userId, date, amount, notes , branchId } = req.body;

    if (!userId || !date || amount == null) return res.status(400).json({ message: 'userId, date and amount are required' });
    if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });
    if (Number(amount) <= 0) return res.status(400).json({ message: 'amount must be greater than 0' });
    if (!notes?.trim()) return res.status(400).json({ message: 'notes are required for exceptional bonus' });

    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'User outside your scope' });

    // const normalizedDate = normalizeDate(date);
const user = await User.findById(userId)
  .select('workTimezone workforceParticipation')
  .lean();

if (!user) {
  return res.status(404).json({
    message: 'User not found'
  });
}

if (user.workforceParticipation === 'VIEW_CONTROL') {
  return res.status(400).json({ message: 'This user does not participate in payroll and cannot receive bonus entries' });
}
    // let tz = req.tenantTimezone;
let tz =
  user.workTimezone ||
  req.tenantTimezone;

let timezoneSource =
  user.workTimezone
    ? 'user'
    : 'tenant';

//const user = await User.findById(userId).select('branches').lean();

//const branchId = entry.branch || null;

//const branchId = user?.branches?.length === 1 ? user.branches[0] : null;

// const user = await User.findById(userId).select('branches').lean();

// const branchId = user?.branches?.length === 1 ? user.branches[0] : null;


if (branchId) {
  const branch = await Branch.findById(branchId).select('timezone').lean();
  tz = resolveTimezone(branch, req.tenant);
  timezoneSource = 'branch';
}

const normalizedDate = normalizeDay(date, tz);

// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   tz = resolveTimezone(branch, req.tenant);
// }

// const normalizedDate = normalizeDay(date, tz);

   // const normalizedDate = normalizeDay(date, req.tenantTimezone);


    // ✅ tenantId في الـ duplicate check
    const existing = await OvertimeEntry.findOne({
      tenantId: req.tenantId,
      user:     userId,
      date:     normalizedDate,
      type:     'EXCEPTIONAL',
      source:   'manual',
    });
    if (existing)
      return res.status(409).json({ message: 'Exceptional entry already exists for this date', existingId: existing._id });

    // ✅ tenantId في الـ create
    const entry = await OvertimeEntry.create({
      tenantId:        req.tenantId,
      user:            userId,
      branch: branchId || null,
      date:            normalizedDate,
      timezoneSnapshot: {
  timezone: tz,
  source: timezoneSource,
  capturedAt: new Date()
},
      source:          'manual',
      type:            'EXCEPTIONAL',
      minutes:         0,
      cappedMinutes:   0,
      rateType:        'fixed',
      multiplier:      1,
      fixedRatePerHour: null,
      hourlySalary:    0,
      amount:          Number(amount),
      status:          'approved',
      approvedBy:      req.user._id,
      approvedAt:      new Date(),
      notes:           notes.trim(),
      createdBy:       req.user._id,
    });


    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id, // الأدمن اللي عمل الأكشن
  action: 'addExceptional',
  status: 'success',
  metadata: {
    entryId: entry._id,
    targetUser: entry.user,
    date: entry.date
  }
});
    res.status(201).json({ data: entry });

  } catch (err) {
    console.error('ADD EXCEPTIONAL ERROR:', err);
    res.status(500).json({ message: 'Failed to create exceptional entry' });
  }
};


/* =========================================================
   APPROVE ENTRY
========================================================= */
exports.approveEntry = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const entry = await OvertimeEntry.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });
    if (entry.status === 'approved') return res.status(400).json({ message: 'Entry already approved' });

    if (!await scopeGuard.canAccessUser(req.user, entry.user))
      return res.status(403).json({ message: 'User outside your scope' });

        if (await isEntryPayrollLocked(req.tenantId, entry))
      return res.status(403).json({ message: 'Payroll approved for this period. Entry locked.' });

    entry.status     = 'approved';
    entry.approvedBy = req.user._id;
    entry.approvedAt = new Date();
    entry.rejectedReason = null;
    await entry.save();

    notifyDashboardChanged(req.tenantId, entry.branch);

await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id, // الأدمن اللي عمل الأكشن
  action: 'approveOvertime',
  status: 'success',
  metadata: {
    entryId: entry._id,
    targetUser: entry.user,
    date: entry.date
  }
});
    res.json({ data: entry });

  } catch (err) {
    console.error('APPROVE ENTRY ERROR:', err);
    res.status(500).json({ message: 'Failed to approve entry' });
  }
};


/* =========================================================
   REJECT ENTRY
========================================================= */
exports.rejectEntry = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    const { reason } = req.body;
    if (!reason?.trim()) return res.status(400).json({ message: 'reason is required' });

    // ✅ tenantId في الـ findOne
    const entry = await OvertimeEntry.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });
    if (entry.status === 'rejected') return res.status(400).json({ message: 'Entry already rejected' });

    if (!await scopeGuard.canAccessUser(req.user, entry.user))
      return res.status(403).json({ message: 'User outside your scope' });

        if (entry.status === 'approved' && await isEntryPayrollLocked(req.tenantId, entry))
      return res.status(403).json({ message: 'Payroll approved for this period. Entry locked.' });

    entry.status         = 'rejected';
    entry.rejectedReason = reason.trim();
    entry.approvedBy     = null;
    entry.approvedAt     = null;
    await entry.save();

    notifyDashboardChanged(req.tenantId, entry.branch);

await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id, // الأدمن اللي عمل الأكشن
  action: 'rejectOvertime',
  status: 'success',
  metadata: {
    entryId: entry._id,
    targetUser: entry.user,
    date: entry.date
  }
});
    res.json({ data: entry });

  } catch (err) {
    console.error('REJECT ENTRY ERROR:', err);
    res.status(500).json({ message: 'Failed to reject entry' });
  }
};


/* =========================================================
   DELETE ENTRY
========================================================= */
exports.deleteEntry = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const entry = await OvertimeEntry.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!entry) return res.status(404).json({ message: 'Entry not found' });

    if (entry.source === 'auto')
      return res.status(403).json({ message: 'Auto generated entries cannot be deleted' });

    if (!await scopeGuard.canAccessUser(req.user, entry.user))
      return res.status(403).json({ message: 'User outside your scope' });

    // const entryDate = new Date(entry.date);

let tz =
  entry.timezoneSnapshot?.timezone ||
  req.tenantTimezone;

// let tz = req.tenantTimezone;

// if (entry.branch) {
//   const branch = await Branch.findById(entry.branch)
//     .select('timezone')
//     .lean();

//   tz = resolveTimezone(branch, req.tenant);
// }

// const tz = req.tenantTimezone;

//  const user = await User.findById(entry.user).select('branches').lean();

//  const branchId = user?.branches?.length === 1 ? user.branches[0] : null;




// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   tz = resolveTimezone(branch, req.tenant);
// }

const entryDate = normalizeDay(entry.date, tz);

// const entryDate = normalizeDay(entry.date, req.tenantTimezone);

    // ✅ tenantId في الـ PayrollRun query
    const payroll = await PayrollRun.findOne({
      tenantId:       req.tenantId,
      user:           entry.user,
      'period.year':  
     // entryDate.getFullYear()
      entryDate.getUTCFullYear()
,
      'period.month': 
      //entryDate.getMonth()
      entryDate.getUTCMonth() + 1,
      status:         'approved',
    }).lean();

    if (payroll)
      return res.status(403).json({ message: 'Payroll approved for this period. Entry locked.' });

    await entry.deleteOne();


notifyDashboardChanged(req.tenantId, entry.branch);


    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id, // الأدمن اللي عمل الأكشن
  action: 'deleteOvertime',
  status: 'success',
  metadata: {
    entryId: entry._id,
    targetUser: entry.user,
    date: entry.date
  }
});
    res.json({ success: true });

  } catch (err) {
    console.error('DELETE ENTRY ERROR:', err);
    res.status(500).json({ message: 'Failed to delete entry' });
  }
};


/* =========================================================
   GET OVERTIME STATS
========================================================= */
exports.getOvertimeStats = async (req, res) => {
  try {
    const scopedUsers = await scopeGuard.getScopedUserIds(req.user);

    // ✅ tenantId في الـ aggregate $match
    const match = { tenantId: req.tenantId };
    if (scopedUsers) match.user = { $in: scopedUsers };

    const stats = await OvertimeEntry.aggregate([
      { $match: match },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);

    const result = { total: 0, BEFORE_SHIFT: 0, AFTER_SHIFT_DAY: 0, AFTER_SHIFT_NIGHT: 0, WEEKLY_OFF: 0, HOLIDAY: 0, EXCEPTIONAL: 0 };
    stats.forEach(s => { result[s._id] = s.count; result.total += s.count; });

    res.json(result);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch overtime stats' });
  }
};


/* =========================================================
   BULK APPROVE / REJECT
   body: { entryIds: [...] }  أو  { allPending: true, dateFrom?, dateTo? }
   reject بيحتاج reason
========================================================= */
async function bulkDecide(req, res, decision /* 'approved' | 'rejected' */) {
  try {
    const { entryIds, allPending, dateFrom, dateTo, reason } = req.body;

    if (decision === 'rejected' && !reason?.trim())
      return res.status(400).json({ message: 'reason is required' });

    const filter = { tenantId: req.tenantId, status: 'pending' };

    if (Array.isArray(entryIds) && entryIds.length) {
      if (entryIds.length > MAX_BULK || !entryIds.every(id => mongoose.Types.ObjectId.isValid(id)))
        return res.status(400).json({ message: 'Invalid entryIds' });
      filter._id = { $in: entryIds };

    } else if (allPending === true) {
      if (dateFrom || dateTo) {
        const tz = req.tenantTimezone;
        filter.date = {};
        if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, tz);
        if (dateTo)   filter.date.$lt  = new Date(normalizeDay(dateTo, tz).getTime() + 24 * 60 * 60 * 1000);
      }

    } else {
      return res.status(400).json({ message: 'entryIds or allPending is required' });
    }

    // النطاق: الأدمن يشوف بس موظفينه (Global = null = بدون فلتر)
    const scoped = await scopeGuard.getScopedUserIds(req.user);
    if (scoped) filter.user = { $in: scoped };

    const found = await OvertimeEntry.find(filter)
      .limit(MAX_BULK + 1)
      .select('_id user date branch')
      .lean();

    const hasMore = found.length > MAX_BULK;
    const entries = hasMore ? found.slice(0, MAX_BULK) : found;

    if (!entries.length)
      return res.json({ updated: 0, skippedLocked: 0, hasMore: false });

    const locked     = await getLockedKeys(req.tenantId, entries);
    const actionable = entries.filter(e => !locked.has(lockKey(e)));

    const $set = decision === 'approved'
      ? { status: 'approved', approvedBy: req.user._id, approvedAt: new Date(), rejectedReason: null }
      : { status: 'rejected', approvedBy: null, approvedAt: null, rejectedReason: reason.trim() };

    let updated = 0;
    if (actionable.length) {
      const result = await OvertimeEntry.updateMany(
        { _id: { $in: actionable.map(e => e._id) }, tenantId: req.tenantId, status: 'pending' },
        { $set }
      );
      updated = result.modifiedCount;
    }

   const branches = [...new Set(actionable.map(e => e.branch).filter(Boolean).map(String))];
if (updated > 0) notifyDashboardChanged(req.tenantId, branches);

    Log.create({
      tenantId: req.tenantId,
      userId: req.user._id,
      action: decision === 'approved' ? 'bulkApproveOvertime' : 'bulkRejectOvertime',
      status: 'success',
      metadata: {
        updated,
        skippedLocked: entries.length - actionable.length,
        mode: filter._id ? 'ids' : 'allPending',
      },
    }).catch(() => {});

    return res.json({
      updated,
      skippedLocked: entries.length - actionable.length,
      hasMore,
    });

  } catch (err) {
    console.error('BULK OVERTIME DECISION ERROR:', err);
    res.status(500).json({ message: 'Failed to process overtime entries' });
  }
}

exports.bulkApprove = (req, res) => bulkDecide(req, res, 'approved');
exports.bulkReject  = (req, res) => bulkDecide(req, res, 'rejected');
