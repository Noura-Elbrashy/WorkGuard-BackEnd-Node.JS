
/* ============================================================
   controllers/departmentController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ============================================================ */

const mongoose   = require('mongoose');
const Department = require('../models/Department');
const User       = require('../models/User');
const EntityHistory = require('../models/EntityHistory');
const { withAvatar } = require('../services/profilePicture.service');
const scopeGuard = require('../security/scopeGuard');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* سجل على الموظف: أصبح/لم يعد مديرًا للقسم (الاسم محفوظ وقت التغيير) */
const managerRecords = (req, dept, { gainedBy = null, lostBy = null } = {}) => {
  const base = {
    tenantId: req.tenantId, entityType: 'user', field: 'managedDepartment',
    meta: { departmentName: dept.name },
    changedBy: req.user._id, changedByName: req.user.name, source: 'admin',
  };
  const rows = [];
  if (lostBy)   rows.push({ ...base, entityId: lostBy,   oldValue: dept._id, newValue: null });
  if (gainedBy) rows.push({ ...base, entityId: gainedBy, oldValue: null,     newValue: dept._id });
  return rows;
};

/* ============================================================
   CREATE DEPARTMENT
   ============================================================ */
exports.createDepartment = async (req, res) => {
  try {
    const { name, description, branches, manager } = req.body;

    if (!name)
      return res.status(400).json({ message: 'Department name is required' });
const deptExists  = await Department.exists({
  tenantId: req.tenantId,
  name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' }
});

let mgrDoc = null;
if (manager) {
  if (!isValidId(manager)) return res.status(400).json({ message: 'Invalid manager' });
  mgrDoc = await User.findOne({ _id: manager, tenantId: req.tenantId, currentEmploymentStatus: 'active' })
    .select('name').lean();
  if (!mgrDoc) return res.status(400).json({ message: 'Invalid manager' });
}

if (deptExists )
  return res.status(400).json({ message: 'Department already exists' });


    if (branches?.length) {
      for (const branchId of branches) {
        if (!await scopeGuard.canAccessBranch(req.user, branchId))
          return res.status(403).json({ message: 'Branch outside your scope' });
      }
    }

    // ✅ tenantId في الـ create
   const session = await mongoose.startSession();
let dept;
try {
  await session.withTransaction(async () => {
    [dept] = await Department.create([{
      tenantId: req.tenantId, name, description,
      branches: branches || [], manager: manager || null, createdBy: req.user._id,
    }], { session });

    
   if (mgrDoc) {
  await EntityHistory.create([
    {
      tenantId: req.tenantId, entityType: 'department', entityId: dept._id, field: 'manager',
      oldValue: null, newValue: mgrDoc._id, meta: { oldName: null, newName: mgrDoc.name },
      changedBy: req.user._id, changedByName: req.user.name,
    },
    ...managerRecords(req, dept, { gainedBy: mgrDoc._id }),
    ], { session, ordered: true });
}
  });
} finally { await session.endSession(); }


    return res.status(201).json({ message: 'Department created', department: dept });

  } catch (err) {
    console.error('[createDepartment]', err);
    return res.status(500).json({ message: 'Failed to create department' });
  }
};


/* ============================================================
   GET ALL DEPARTMENTS
   ============================================================ */
exports.getDepartments = async (req, res) => {
  try {
    const { page = 1, limit = 10, branchId, search } = req.query;

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit) || 10, 50);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ tenantId أول حاجة دايماً
    const filter = { tenantId: req.tenantId };
const tenantObjectId = new mongoose.Types.ObjectId(req.tenantId);
    if (req.user.adminScope?.type === 'BRANCH')
      filter.branches = { $in: req.user.adminScope.branches };

    // if (branchId) {
    //   if (!isValidId(branchId))
    //     return res.status(400).json({ message: 'Invalid branchId' });
    //   if (!await scopeGuard.canAccessBranch(req.user, branchId))
    //     return res.status(403).json({ message: 'Branch outside your scope' });
    //   filter.branches = mongoose.Types.ObjectId.createFromHexString(branchId);
    // }

    if (branchId) {
  if (!isValidId(branchId))
    return res.status(400).json({ message: 'Invalid branchId' });

  if (!await scopeGuard.canAccessBranch(req.user, branchId))
    return res.status(403).json({ message: 'Branch outside your scope' });

  filter.branches = {
    $in: [new mongoose.Types.ObjectId(branchId)]
  };
}

    if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

    const [departments, total] = await Promise.all([
      Department.find(filter)
        .populate('branches', 'name')
        .populate('manager', 'name email profilePicture')
        .skip(skip).limit(limitNum)
        .lean(),
      Department.countDocuments(filter),
    ]);

    const deptIds = departments.map(d => d._id);

    if (!deptIds.length) {
  return res.json({
    departments: [],
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
}


const userCounts = await User.aggregate([
  {
    $match: {
      tenantId: tenantObjectId,
      
      currentEmploymentStatus: 'active',
    },
  },
  { $unwind: '$departments' },
  {
    $match: {
      departments: { $in: deptIds },
    },
  },
  {
    $group: {
      _id: '$departments',
      count: { $sum: 1 },
    },
  },
]);
    const countMap = Object.fromEntries(userCounts.map(u => [String(u._id), u.count]));

    const result = departments.map(d => ({
      ...d,
        manager: d.manager ? withAvatar(d.manager) : null,

      employeeCount: countMap[String(d._id)] || 0,
    }));

    return res.json({
      departments: result,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });

  } catch (err) {
    console.error('[getDepartments]', err);
    return res.status(500).json({ message: 'Failed to fetch departments' });
  }
};


/* ============================================================
   GET DEPARTMENT BY ID
   ============================================================ */
exports.getDepartmentById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId })
      .populate('branches', 'name')
      .populate('manager', 'name email profilePicture')
      .lean();

    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (req.user.adminScope?.type === 'BRANCH') {
      const allowed = dept.branches.some(b =>
        req.user.adminScope.branches.map(String).includes(String(b._id))
      );
      if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
    }

    // ✅ tenantId في الـ countDocuments
    const employeeCount = await User.countDocuments({
      tenantId:                req.tenantId,
      departments:             id,
      currentEmploymentStatus: 'active',   // ✅ الحقل الصح
    });
const manager = dept.manager ? withAvatar(dept.manager) : null;

    return res.json({ department: { ...dept,
       manager, employeeCount } });

  } catch (err) {
    console.error('[getDepartmentById]', err);
    return res.status(500).json({ message: 'Failed to fetch department' });
  }
};


/* ============================================================
   UPDATE DEPARTMENT
   ============================================================ */
exports.updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId });
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (req.user.adminScope?.type === 'BRANCH') {
      const allowed = dept.branches.some(b =>
        req.user.adminScope.branches.map(String).includes(String(b))
      );
      
      if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
    }

    const { name, description, branches, manager, isActive } = req.body;
    if (name)        dept.name        = name;
    if (description) dept.description = description;
    // if (branches)    dept.branches    = branches;
    if (branches) {
  for (const branchId of branches) {
    if (!await scopeGuard.canAccessBranch(req.user, branchId))
      return res.status(403).json({ message: 'Branch outside your scope' });
  }
  dept.branches = branches;
};

let managerChange = null;
if (manager !== undefined) {
  const newMgr = manager || null;
  if (String(dept.manager || '') !== String(newMgr || '')) {
    let newMgrDoc = null;
    if (newMgr) {
      if (!isValidId(newMgr)) return res.status(400).json({ message: 'Invalid manager' });
      newMgrDoc = await User.findOne({ _id: newMgr, tenantId: req.tenantId, currentEmploymentStatus: 'active' })
        .select('name').lean();
      if (!newMgrDoc) return res.status(400).json({ message: 'Invalid manager' });
    }
    const oldMgrDoc = dept.manager
      ? await User.findOne({ _id: dept.manager, tenantId: req.tenantId }).select('name').lean()
      : null;
    managerChange = {
      oldValue: dept.manager || null, newValue: newMgr,
      meta: { oldName: oldMgrDoc?.name || null, newName: newMgrDoc?.name || null },
    };
    dept.manager = newMgr;
  }
}
// let managerChange = null;
// if (manager !== undefined) {
//   const newMgr = manager || null;
//   let newMgrDoc = null;
//   if (newMgr) {
//     if (!isValidId(newMgr)) return res.status(400).json({ message: 'Invalid manager' });
//     newMgrDoc = await User.findOne({ _id: newMgr, tenantId: req.tenantId, currentEmploymentStatus: 'active' })
//       .select('name').lean();
//     if (!newMgrDoc) return res.status(400).json({ message: 'Invalid manager' });
//   }
//   if (String(dept.manager || '') !== String(newMgr || '')) {
//     const oldMgrDoc = dept.manager
//       ? await User.findOne({ _id: dept.manager, tenantId: req.tenantId }).select('name').lean()
//       : null;
//     managerChange = {
//       oldValue: dept.manager || null, newValue: newMgr,
//       meta: { oldName: oldMgrDoc?.name || null, newName: newMgrDoc?.name || null },
//     };
//   }
//   dept.manager = newMgr;
// }


    if (typeof isActive === 'boolean')  dept.isActive = isActive;

    const session = await mongoose.startSession();
try {
  await session.withTransaction(async () => {
    await dept.save({ session });
    if (managerChange) {
  await EntityHistory.create([
    {
      tenantId: req.tenantId, entityType: 'department', entityId: dept._id, field: 'manager',
      ...managerChange, changedBy: req.user._id, changedByName: req.user.name,
    },
    ...managerRecords(req, dept, { gainedBy: managerChange.newValue, lostBy: managerChange.oldValue }),
  ], { session, ordered: true });
}
  });
} finally { await session.endSession(); }

    return res.json({ message: 'Department updated', department: dept });

  } catch (err) {
    console.error('[updateDepartment]', err);
    return res.status(500).json({ message: 'Failed to update department' });
  }
};


/* ============================================================
   DELETE DEPARTMENT
   ============================================================ */
exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId });
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (req.user.adminScope?.type === 'BRANCH') {
      const allowed = dept.branches.some(b =>
        req.user.adminScope.branches.map(String).includes(String(b))
      );
      if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
    }


    const deptObjId = mongoose.Types.ObjectId.createFromHexString(id);

// الموظفين اللي في القسم ده (قبل الـ pull) — projection خفيف
const members = await User.find({ tenantId: req.tenantId, departments: deptObjId })
  .select('departments').lean();

const session = await mongoose.startSession();
try {
  await session.withTransaction(async () => {
    if (members.length) {
      await User.updateMany(
        { tenantId: req.tenantId, _id: { $in: members.map(u => u._id) } },
        { $pull: { departments: deptObjId } },
        { session }
      );

      // chunking عشان الأقسام الكبيرة (آلاف الموظفين)
      const docs = members.map(u => {
        const old = (u.departments || []).map(String).sort();
        return {
          tenantId: req.tenantId, entityType: 'user', entityId: u._id, field: 'departments',
          oldValue: old, newValue: old.filter(d => d !== id),
          meta: { reason: 'department_deleted', departmentName: dept.name },
          changedBy: req.user._id, changedByName: req.user.name, source: 'admin',
        };
      });
      for (let i = 0; i < docs.length; i += 1000) {
        await EntityHistory.insertMany(docs.slice(i, i + 1000), { session, ordered: true });
      }
    }

    if (dept.manager) {
    await EntityHistory.create(managerRecords(req, dept, { lostBy: dept.manager }), { session, ordered: true });
}

    await dept.deleteOne({ session });
  });
} finally { await session.endSession(); }

return res.json({ message: 'Department deleted', affectedEmployees: members.length });

  } catch (err) {
    console.error('[deleteDepartment]', err);
    return res.status(500).json({ message: 'Failed to delete department' });
  }
};


/* ============================================================
   ASSIGN EMPLOYEES
   ============================================================ */
exports.assignEmployees = async (req, res) => {
  try {
    const { id }      = req.params;
    const { userIds } = req.body;

    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid department id' });
if (!Array.isArray(userIds) || !userIds.length)
  return res.status(400).json({ message: 'userIds must be a non-empty array' });


    // ✅ tenantId في الـ findOne
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId });
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (req.user.adminScope?.type === 'BRANCH') {
  const mine = req.user.adminScope.branches.map(String);
  if (!dept.branches.some(b => mine.includes(String(b))))
    return res.status(403).json({ message: 'Department outside your scope' });
}

    const ids = [...new Set(userIds.map(String))];
if (ids.length > 500 || !ids.every(isValidId))
  return res.status(400).json({ message: 'Invalid userIds (max 500)' });

for (const userId of ids) {
  if (!await scopeGuard.canAccessUser(req.user, userId))
    return res.status(403).json({ message: `User ${userId} outside your scope` });
}

// بنغيّر بس اللي مش فعلاً في القسم — مفيش history مزيف
const users = await User.find({ tenantId: req.tenantId, _id: { $in: ids } })
  .select('departments').lean();
const toChange = users.filter(u => !(u.departments || []).some(d => String(d) === id));

if (toChange.length) {
  const deptObjId = mongoose.Types.ObjectId.createFromHexString(id);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await User.updateMany(
        { tenantId: req.tenantId, _id: { $in: toChange.map(u => u._id) } },
        { $addToSet: { departments: deptObjId } },
        { session }
      );
      await EntityHistory.insertMany(toChange.map(u => {
        const old = (u.departments || []).map(String).sort();
        return {
          tenantId: req.tenantId, entityType: 'user', entityId: u._id, field: 'departments',
          oldValue: old, newValue: [...old, id].sort(),
          changedBy: req.user._id, changedByName: req.user.name, source: 'admin',
        };
      }), { session });
    });
  } finally { await session.endSession(); }
}

return res.json({ message: `${toChange.length} employees assigned to department`, assigned: toChange.length });

  

  } catch (err) {
    console.error('[assignEmployees]', err);
    return res.status(500).json({ message: 'Failed to assign employees' });
  }
};


/* ============================================================
   REMOVE EMPLOYEE
   ============================================================ */
exports.removeEmployee = async (req, res) => {
  try {
    const { id, userId } = req.params;

    if (!isValidId(id) || !isValidId(userId))
      return res.status(400).json({ message: 'Invalid id' });

    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'User outside your scope' });

    // ✅ tenantId في الـ findOneAndUpdate
   const deptObjId = mongoose.Types.ObjectId.createFromHexString(id);
const session = await mongoose.startSession();
let before = null;
try {
  await session.withTransaction(async () => {
    // بيرجّع الـ doc القديم (قبل الـ pull) → مفيش query قراءة زيادة
    before = await User.findOneAndUpdate(
      { _id: userId, tenantId: req.tenantId, departments: deptObjId },
      { $pull: { departments: deptObjId } },
      { session, projection: { departments: 1 } }
    ).lean();
    if (!before) return;

    const old = (before.departments || []).map(String).sort();
    await EntityHistory.create([{
      tenantId: req.tenantId, entityType: 'user', entityId: userId, field: 'departments',
      oldValue: old, newValue: old.filter(d => d !== id),
      changedBy: req.user._id, changedByName: req.user.name, source: 'admin',
    }], { session });
  });
} finally { await session.endSession(); }

if (!before) return res.status(404).json({ message: 'Employee not found in this department' });
return res.json({ message: 'Employee removed from department' });

  } catch (err) {
    console.error('[removeEmployee]', err);
    return res.status(500).json({ message: 'Failed to remove employee' });
  }
};


/* ============================================================
   DEACTIVATE DEPARTMENT
   ============================================================ */
exports.deactivateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId });
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (!dept.isActive)
      return res.status(400).json({ message: 'Department already deactivated' });

    if (req.user.adminScope?.type === 'BRANCH') {
      const allowed = dept.branches.some(b =>
        req.user.adminScope.branches.map(String).includes(String(b))
      );
      if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
    }

    dept.isActive = false;
    await dept.save();
    return res.json({ message: 'Department deactivated successfully' });

  } catch (err) {
    console.error('[deactivateDepartment]', err);
    return res.status(500).json({ message: 'Failed to deactivate department' });
  }
};


/* ============================================================
   REACTIVATE DEPARTMENT
   ============================================================ */
exports.reactivateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId });
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (dept.isActive)
      return res.status(400).json({ message: 'Department already active' });

    if (req.user.adminScope?.type === 'BRANCH') {
      const allowed = dept.branches.some(b =>
        req.user.adminScope.branches.map(String).includes(String(b))
      );
      if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
    }

    dept.isActive = true;
    await dept.save();
    return res.json({ message: 'Department reactivated successfully' });

  } catch (err) {
    console.error('[reactivateDepartment]', err);
    return res.status(500).json({ message: 'Failed to reactivate department' });
  }
};