
/* ============================================================
   controllers/departmentController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ============================================================ */

const mongoose   = require('mongoose');
const Department = require('../models/Department');
const User       = require('../models/User');
const scopeGuard = require('../security/scopeGuard');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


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
  name: { $regex: `^${name}$`, $options: 'i' }
});

if (manager) {
  const managerExists = await User.exists({
    _id: manager,
    tenantId: req.tenantId
  });

  if (!managerExists)
    return res.status(400).json({ message: 'Invalid manager' });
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
    const dept = await Department.create({
      tenantId:    req.tenantId,
      name,
      description,
      branches:    branches || [],
      manager:     manager  || null,
      createdBy:   req.user._id,
    });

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

    if (search) filter.name = { $regex: search, $options: 'i' };

    const [departments, total] = await Promise.all([
      Department.find(filter)
        .populate('branches', 'name')
        .populate('manager', 'name email')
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
      .populate('manager', 'name email')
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

    return res.json({ department: { ...dept, employeeCount } });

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

    if (manager !== undefined) {
  if (manager) {
    const exists = await User.exists({
      _id: manager,
      tenantId: req.tenantId
    });

    if (!exists)
      return res.status(400).json({ message: 'Invalid manager' });
  }

  dept.manager = manager;
}


    if (typeof isActive === 'boolean')  dept.isActive = isActive;

    await dept.save();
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

    // ✅ tenantId في الـ updateMany
    await User.updateMany(
      { tenantId: req.tenantId, departments: id },
      { $pull: { departments: mongoose.Types.ObjectId.createFromHexString(id) } }
    );

    await dept.deleteOne();
    return res.json({ message: 'Department deleted' });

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

    for (const userId of userIds) {
      if (!await scopeGuard.canAccessUser(req.user, userId))
        return res.status(403).json({ message: `User ${userId} outside your scope` });
    }

    // ✅ tenantId في الـ updateMany
    await User.updateMany(
      { tenantId: req.tenantId, _id: { $in: userIds } },
      { $addToSet: { departments: mongoose.Types.ObjectId.createFromHexString(id) } }
    );

    return res.json({ message: `${userIds.length} employees assigned to department` });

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
    const updated =await User.findOneAndUpdate(
      { _id: userId, tenantId: req.tenantId },
      { $pull: { departments: mongoose.Types.ObjectId.createFromHexString(id) } }
    );

if (!updated) {
  return res.status(404).json({ message: 'User not found' });
}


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