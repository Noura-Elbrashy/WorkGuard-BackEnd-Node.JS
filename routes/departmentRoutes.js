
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

const { getDepartmentHistory } = require('../controllers/historyController');
const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware = require('../middleware/adminScope.middleware');

// Static routes first
router.get('/',    protect, adminOnly, adminScopeMiddleware, getDepartments);
router.post('/',   protect, adminOnly, adminScopeMiddleware, createDepartment);

// Dynamic routes
router.get('/:id',    protect, adminOnly, adminScopeMiddleware, getDepartmentById);
router.get('/:id/history', protect, adminOnly, adminScopeMiddleware, getDepartmentHistory);

router.put('/:id',    protect, adminOnly, adminScopeMiddleware, updateDepartment);
router.delete('/:id', protect, adminOnly, adminScopeMiddleware, deleteDepartment);

// Employee assignment
router.post('/:id/employees', protect, adminOnly, adminScopeMiddleware, assignEmployees);
router.patch('/:id/deactivate', protect, adminOnly, adminScopeMiddleware, deactivateDepartment);
router.patch('/:id/reactivate', protect, adminOnly,adminScopeMiddleware, reactivateDepartment);
router.delete('/:id/employees/:userId', protect, adminOnly, adminScopeMiddleware, removeEmployee);

module.exports = router;