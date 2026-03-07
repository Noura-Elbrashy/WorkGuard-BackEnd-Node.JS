// const express = require('express');
// const router = express.Router();
// const {
//   createDepartment,
//   getDepartments,
//   getDepartment,
//   updateDepartment,
//   deleteDepartment,
//   addMembers,
//   removeMembers,
//   setManager,
// } = require('../controllers/departmentController');

// const { protect, adminOnly } = require('../middleware/auth'); 
// // استخدم الـ middleware الموجود عندك

// // ── كل الروتس محتاجة login ────────────────────────────────────────────────────
// router.use(protect);

// // ── CRUD أساسي ───────────────────────────────────────────────────────────────
// router
//   .route('/')
//   .get(getDepartments)          // staff + admin يقدروا يشوفوا
//   .post(adminOnly, createDepartment); // admin بس

// router
//   .route('/:id')
//   .get(getDepartment)
//   .put(adminOnly, updateDepartment)
//   .delete(adminOnly, deleteDepartment);

// // ── إدارة الأعضاء ─────────────────────────────────────────────────────────────
// router.post('/:id/members', adminOnly, addMembers);
// router.delete('/:id/members', adminOnly, removeMembers);
// router.put('/:id/manager', adminOnly, setManager);

// module.exports = router;



// routes/departmentRoutes.js
const express = require('express');
const router = express.Router();

const {
  createDepartment,
  getDepartments,
  getDepartmentById,
  updateDepartment,
  deleteDepartment,
  assignEmployees,
  removeEmployee,
  deactivateDepartment,
  reactivateDepartment
} = require('../controllers/departmentController');

const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware = require('../middleware/adminScope.middleware');

// Static routes first
router.get('/',    protect, adminOnly, adminScopeMiddleware, getDepartments);
router.post('/',   protect, adminOnly, adminScopeMiddleware, createDepartment);

// Dynamic routes
router.get('/:id',    protect, adminOnly, adminScopeMiddleware, getDepartmentById);
router.put('/:id',    protect, adminOnly, adminScopeMiddleware, updateDepartment);
router.delete('/:id', protect, adminOnly, adminScopeMiddleware, deleteDepartment);

// Employee assignment
router.post('/:id/employees', protect, adminOnly, adminScopeMiddleware, assignEmployees);
router.patch('/:id/deactivate', protect, adminOnly, adminScopeMiddleware, deactivateDepartment);
router.patch('/:id/reactivate', protect, adminOnly, reactivateDepartment);
router.delete('/:id/employees/:userId', protect, adminOnly, adminScopeMiddleware, removeEmployee);

module.exports = router;