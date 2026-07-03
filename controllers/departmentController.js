// const Department = require('../models/Department');
// const User = require('../models/User');
// const asyncHandler = require('express-async-handler');

// // ─── helpers ─────────────────────────────────────────────────────────────────

// /**
//  * يتحقق إن الادمن عنده صلاحية على الفرع المطلوب
//  * GLOBAL admin → يعدي على كل حاجة
//  * BRANCH admin  → لازم الفرع يكون من فروعه
//  */
// const assertBranchAccess = (admin, branchIds = []) => {
//   if (admin.adminScope?.type === 'GLOBAL') return; // ✅ سوبر ادمن
//   const allowed = (admin.adminScope?.branches || []).map(String);
//   const denied = branchIds.map(String).filter((b) => !allowed.includes(b));
//   if (denied.length) {
//     const err = new Error('ليس لديك صلاحية على أحد الفروع المحددة');
//     err.statusCode = 403;
//     throw err;
//   }
// };

// // ─── CREATE ──────────────────────────────────────────────────────────────────

// /**
//  * POST /api/departments
//  * body: { name, description?, branches[], managerId? }
//  */
// exports.createDepartment = asyncHandler(async (req, res) => {
//   const { name, description, branches = [], managerId } = req.body;

//   assertBranchAccess(req.user, branches);

//   const department = await Department.create({
//     name,
//     description,
//     branches,
//     manager: managerId || null,
//     createdBy: req.user._id,
//   });

//   res.status(201).json({ success: true, data: department });
// });

// // ─── READ ALL ─────────────────────────────────────────────────────────────────

// /**
//  * GET /api/departments
//  * query: branchId?, isActive?
//  */
// exports.getDepartments = asyncHandler(async (req, res) => {
//   const filter = {};

//   // فلتر حسب الفرع
//   if (req.query.branchId) {
//     filter.branches = req.query.branchId;
//   }

//   // ادمن فرع → يشوف فروعه بس
//   if (req.user.adminScope?.type === 'BRANCH') {
//     filter.branches = { $in: req.user.adminScope.branches };
//   }

//   if (req.query.isActive !== undefined) {
//     filter.isActive = req.query.isActive === 'true';
//   }

//   const departments = await Department.find(filter)
//     .populate('branches', 'name')
//     .populate('manager', 'name email')
//     .populate('createdBy', 'name')
//     .sort({ createdAt: -1 })
//     .lean();

//   // أضف عدد الموظفين لكل قسم في استعلام واحد
//   const deptIds = departments.map((d) => d._id);
//   const counts = await User.aggregate([
//     { $match: { departments: { $in: deptIds }, isActive: true } },
//     { $unwind: '$departments' },
//     { $match: { departments: { $in: deptIds } } },
//     { $group: { _id: '$departments', count: { $sum: 1 } } },
//   ]);

//   const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
//   const data = departments.map((d) => ({
//     ...d,
//     membersCount: countMap[String(d._id)] || 0,
//   }));

//   res.json({ success: true, data });
// });

// // ─── READ ONE ────────────────────────────────────────────────────────────────

// /**
//  * GET /api/departments/:id
//  */
// exports.getDepartment = asyncHandler(async (req, res) => {
//   const department = await Department.findById(req.params.id)
//     .populate('branches', 'name')
//     .populate('manager', 'name email phone')
//     .populate('createdBy', 'name');

//   if (!department) {
//     res.status(404);
//     throw new Error('القسم غير موجود');
//   }

//   // موظفو القسم
//   const members = await User.find(
//     { departments: department._id, isActive: true },
//     'name email role phone'
//   ).lean();

//   res.json({ success: true, data: { ...department.toObject(), members } });
// });

// // ─── UPDATE ──────────────────────────────────────────────────────────────────

// /**
//  * PUT /api/departments/:id
//  * body: { name?, description?, branches?, managerId?, isActive? }
//  */
// exports.updateDepartment = asyncHandler(async (req, res) => {
//   const department = await Department.findById(req.params.id);
//   if (!department) {
//     res.status(404);
//     throw new Error('القسم غير موجود');
//   }

//   const { name, description, branches, managerId, isActive } = req.body;

//   if (branches) assertBranchAccess(req.user, branches);

//   if (name !== undefined) department.name = name;
//   if (description !== undefined) department.description = description;
//   if (branches !== undefined) department.branches = branches;
//   if (managerId !== undefined) department.manager = managerId || null;
//   if (isActive !== undefined) department.isActive = isActive;

//   await department.save();

//   res.json({ success: true, data: department });
// });

// // ─── DELETE (soft) ────────────────────────────────────────────────────────────

// /**
//  * DELETE /api/departments/:id
//  * soft delete بس — مش بنمسح الداتا
//  */
// exports.deleteDepartment = asyncHandler(async (req, res) => {
//   const department = await Department.findById(req.params.id);
//   if (!department) {
//     res.status(404);
//     throw new Error('القسم غير موجود');
//   }

//   department.isActive = false;
//   await department.save();

//   // اختياري: شيل الموظفين من القسم
//   // await User.updateMany({ departments: department._id }, { $pull: { departments: department._id } });

//   res.json({ success: true, message: 'تم تعطيل القسم بنجاح' });
// });

// // ─── ASSIGN / REMOVE MEMBERS ─────────────────────────────────────────────────

// /**
//  * POST /api/departments/:id/members
//  * body: { userIds: [] }
//  * يضيف موظفين للقسم
//  */
// exports.addMembers = asyncHandler(async (req, res) => {
//   const { userIds } = req.body;
//   if (!userIds?.length) {
//     res.status(400);
//     throw new Error('يجب تحديد موظف واحد على الأقل');
//   }

//   const department = await Department.findById(req.params.id);
//   if (!department) {
//     res.status(404);
//     throw new Error('القسم غير موجود');
//   }

//   // $addToSet → بيمنع التكرار تلقائياً
//   await User.updateMany(
//     { _id: { $in: userIds } },
//     { $addToSet: { departments: department._id } }
//   );

//   res.json({ success: true, message: `تم إضافة ${userIds.length} موظف للقسم` });
// });

// /**
//  * DELETE /api/departments/:id/members
//  * body: { userIds: [] }
//  * يشيل موظفين من القسم
//  */
// exports.removeMembers = asyncHandler(async (req, res) => {
//   const { userIds } = req.body;
//   if (!userIds?.length) {
//     res.status(400);
//     throw new Error('يجب تحديد موظف واحد على الأقل');
//   }

//   const department = await Department.findById(req.params.id);
//   if (!department) {
//     res.status(404);
//     throw new Error('القسم غير موجود');
//   }

//   await User.updateMany(
//     { _id: { $in: userIds } },
//     { $pull: { departments: department._id } }
//   );

//   res.json({ success: true, message: `تم إزالة ${userIds.length} موظف من القسم` });
// });

// /**
//  * PUT /api/departments/:id/manager
//  * body: { managerId }
//  * يعيّن مدير للقسم
//  */
// exports.setManager = asyncHandler(async (req, res) => {
//   const { managerId } = req.body;

//   const department = await Department.findById(req.params.id);
//   if (!department) {
//     res.status(404);
//     throw new Error('القسم غير موجود');
//   }

//   // تأكد إن المدير موظف حقيقي
//   const manager = await User.findById(managerId).select('name role');
//   if (!manager) {
//     res.status(404);
//     throw new Error('الموظف غير موجود');
//   }

//   department.manager = managerId;
//   await department.save();

//   res.json({ success: true, message: `تم تعيين ${manager.name} مديراً للقسم` });
// });




// // controllers/departmentController.js
// const mongoose = require('mongoose');
// const Department = require('../models/Department');
// const User = require('../models/User');
// const scopeGuard = require('../security/scopeGuard');

// // ── CREATE ──────────────────────────────────────────────
// exports.createDepartment = async (req, res) => {
//   try {
//     const { name, description, branches, manager } = req.body;

//     if (!name) {
//       return res.status(400).json({ message: 'Department name is required' });
//     }

//     // Branch scope check
//     if (branches?.length) {
//       for (const branchId of branches) {
//         if (!await scopeGuard.canAccessBranch(req.user, branchId)) {
//           return res.status(403).json({ message: 'Branch outside your scope' });
//         }
//       }
//     }

//     const dept = await Department.create({
//       name,
//       description,
//       branches: branches || [],
//       manager: manager || null,
//       createdBy: req.user._id
//     });

//     return res.status(201).json({ message: 'Department created', department: dept });

//   } catch (err) {
//     console.error('[createDepartment]', err);
//     return res.status(500).json({ message: 'Failed to create department' });
//   }
// };

// // ── GET ALL ─────────────────────────────────────────────
// exports.getDepartments = async (req, res) => {
//   try {
//     const { page = 1, limit = 10, branchId, search } = req.query;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit) || 10, 50);
//     const skip     = (pageNum - 1) * limitNum;
//  const filter = {}; 
//     // const filter = { isActive: true };

//     // Scope filter
//     if (req.user.adminScope?.type === 'BRANCH') {
//       filter.branches = { $in: req.user.adminScope.branches };
//     }

//     if (branchId) {
//       if (!mongoose.Types.ObjectId.isValid(branchId)) {
//         return res.status(400).json({ message: 'Invalid branchId' });
//       }
//       if (!await scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       }
//       filter.branches = mongoose.Types.ObjectId.createFromHexString(branchId);
//     }

//     if (search) {
//       filter.name = { $regex: search, $options: 'i' };
//     }

//     const [departments, total] = await Promise.all([
//       Department.find(filter)
//         .populate('branches', 'name')
//         .populate('manager', 'name email')
//         .skip(skip)
//         .limit(limitNum)
//         .lean(),
//       Department.countDocuments(filter)
//     ]);

//     // أضيفي عدد الموظفين لكل قسم
//     const deptIds = departments.map(d => d._id);
//     const userCounts = await User.aggregate([
//       { $match: { departments: { $in: deptIds }, employmentStatus: 'active' } },
//       { $unwind: '$departments' },
//       { $group: { _id: '$departments', count: { $sum: 1 } } }
//     ]);

//     const countMap = Object.fromEntries(userCounts.map(u => [String(u._id), u.count]));

//     const result = departments.map(d => ({
//       ...d,
//       employeeCount: countMap[String(d._id)] || 0
//     }));

//     return res.json({
//       departments: result,
//       pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) }
//     });

//   } catch (err) {
//     console.error('[getDepartments]', err);
//     return res.status(500).json({ message: 'Failed to fetch departments' });
//   }
// };

// // ── GET BY ID ────────────────────────────────────────────
// exports.getDepartmentById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const dept = await Department.findById(id)
//       .populate('branches', 'name')
//       .populate('manager', 'name email')
//       .lean();

//     if (!dept) return res.status(404).json({ message: 'Department not found' });

//     // Scope check
//     if (req.user.adminScope?.type === 'BRANCH') {
//       const allowed = dept.branches.some(b =>
//         req.user.adminScope.branches.map(String).includes(String(b._id))
//       );
//       if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
//     }

//     // عدد الموظفين
//     const employeeCount = await User.countDocuments({
//       departments: id,
//       employmentStatus: 'active'
//     });

//     return res.json({ department: { ...dept, employeeCount } });

//   } catch (err) {
//     console.error('[getDepartmentById]', err);
//     return res.status(500).json({ message: 'Failed to fetch department' });
//   }
// };

// // ── UPDATE ───────────────────────────────────────────────
// exports.updateDepartment = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { name, description, branches, manager, isActive } = req.body;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const dept = await Department.findById(id);
//     if (!dept) return res.status(404).json({ message: 'Department not found' });

//     // Scope check
//     if (req.user.adminScope?.type === 'BRANCH') {
//       const allowed = dept.branches.some(b =>
//         req.user.adminScope.branches.map(String).includes(String(b))
//       );
//       if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
//     }

//     if (name)        dept.name        = name;
//     if (description) dept.description = description;
//     if (branches)    dept.branches    = branches;
//     if (manager !== undefined) dept.manager = manager;
//     if (typeof isActive === 'boolean') dept.isActive = isActive;

//     await dept.save();

//     return res.json({ message: 'Department updated', department: dept });

//   } catch (err) {
//     console.error('[updateDepartment]', err);
//     return res.status(500).json({ message: 'Failed to update department' });
//   }
// };

// // ── DELETE ───────────────────────────────────────────────
// exports.deleteDepartment = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const dept = await Department.findById(id);
//     if (!dept) return res.status(404).json({ message: 'Department not found' });

//     // Scope check
//     if (req.user.adminScope?.type === 'BRANCH') {
//       const allowed = dept.branches.some(b =>
//         req.user.adminScope.branches.map(String).includes(String(b))
//       );
//       if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
//     }

//     // شيلي الموظفين من القسم
//     await User.updateMany(
//       { departments: id },
//       { $pull: { departments: mongoose.Types.ObjectId.createFromHexString(id) } }
//     );

//     await dept.deleteOne();

//     return res.json({ message: 'Department deleted' });

//   } catch (err) {
//     console.error('[deleteDepartment]', err);
//     return res.status(500).json({ message: 'Failed to delete department' });
//   }
// };

// // ── ASSIGN EMPLOYEES ─────────────────────────────────────
// exports.assignEmployees = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { userIds } = req.body; // array of user IDs

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid department id' });
//     }

//     const dept = await Department.findById(id);
//     if (!dept) return res.status(404).json({ message: 'Department not found' });

//     // Scope check على كل موظف
//     for (const userId of userIds) {
//       if (!await scopeGuard.canAccessUser(req.user, userId)) {
//         return res.status(403).json({ message: `User ${userId} outside your scope` });
//       }
//     }

//     await User.updateMany(
//       { _id: { $in: userIds } },
//       { $addToSet: { departments: mongoose.Types.ObjectId.createFromHexString(id) } }
//     );

//     return res.json({ message: `${userIds.length} employees assigned to department` });

//   } catch (err) {
//     console.error('[assignEmployees]', err);
//     return res.status(500).json({ message: 'Failed to assign employees' });
//   }
// };

// // ── REMOVE EMPLOYEE ──────────────────────────────────────
// exports.removeEmployee = async (req, res) => {
//   try {
//     const { id, userId } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     await User.findByIdAndUpdate(userId, {
//       $pull: { departments: mongoose.Types.ObjectId.createFromHexString(id) }
//     });

//     return res.json({ message: 'Employee removed from department' });

//   } catch (err) {
//     console.error('[removeEmployee]', err);
//     return res.status(500).json({ message: 'Failed to remove employee' });
//   }
// };

// // ── DEACTIVATE (Soft Delete) ──────────────────────────────────────────────────
// exports.deactivateDepartment = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const dept = await Department.findById(id);
//     if (!dept) return res.status(404).json({ message: 'Department not found' });

//     if (!dept.isActive) {
//       return res.status(400).json({ message: 'Department already deactivated' });
//     }

//     // Scope check
//     if (req.user.adminScope?.type === 'BRANCH') {
//       const allowed = dept.branches.some(b =>
//         req.user.adminScope.branches.map(String).includes(String(b))
//       );
//       if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
//     }

//     dept.isActive = false;
//     await dept.save();

//     return res.json({ message: 'Department deactivated successfully' });

//   } catch (err) {
//     console.error('[deactivateDepartment]', err);
//     return res.status(500).json({ message: 'Failed to deactivate department' });
//   }
// };

// exports.reactivateDepartment = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const dept = await Department.findById(id);
//     if (!dept) return res.status(404).json({ message: 'Department not found' });

//     if (dept.isActive) {
//       return res.status(400).json({ message: 'Department already active' });
//     }

//     // Scope check
//     if (req.user.adminScope?.type === 'BRANCH') {
//       const allowed = dept.branches.some(b =>
//         req.user.adminScope.branches.map(String).includes(String(b))
//       );
//       if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
//     }

//     dept.isActive = true;
//     await dept.save();

//     return res.json({ message: 'Department reactivated successfully' });

//   } catch (err) {
//     console.error('[reactivateDepartment]', err);
//     return res.status(500).json({ message: 'Failed to reactivate department' });
//   }
// };



//----------------------------------------------------------------------------------------------------------------

/* ============================================================
   controllers/departmentController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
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

    // ✅ tenantId في الـ User.aggregate
// const userCounts = await User.aggregate([
//   {
//     $match: {
//       tenantId: req.tenantId,
//       departments: { $in: deptIds },
//       currentEmploymentStatus: 'active',
//     },
//   },
//   { $unwind: '$departments' },
//   {
//     $match: {
//       departments: { $in: deptIds }
//     }
//   },
//   {
//     $group: {
//       _id: '$departments',
//       count: { $sum: 1 }
//     }
//   }
// ]);
const userCounts = await User.aggregate([
  {
    $match: {
      tenantId: tenantObjectId,
      // tenantId: mongoose.Types.ObjectId.createFromHexString(req.tenantId),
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