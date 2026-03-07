// const express = require('express');
// const router = express.Router();
// const { protect, adminOnly } = require('../middleware/auth');
// const holidayController = require('../controllers/holidayController');


// //  Single / Range Holiday
// router.post('/', protect, adminOnly, holidayController.createHoliday);
// router.get('/', protect, adminOnly, holidayController.getHolidays);
// router.put('/:id', protect, adminOnly, holidayController.updateHoliday);
// router.delete('/:id', protect, adminOnly, holidayController.deleteHoliday);
// router.post('/:id/activate',protect, adminOnly, holidayController.activateHoliday);
// router.post('/:id/cancel',protect, adminOnly, holidayController.cancelHoliday);

// ////  Bulk (manual multiple days)

// router.post('/bulk', protect, adminOnly, holidayController.bulkCreateHolidays);
// // 🗓️ Holiday Plan (year / Ramadan / exams / etc.)

// // Holiday Plans
// router.post('/plans', protect, adminOnly, holidayController.createHolidayPlan);
// router.get('/plans', protect, adminOnly, holidayController.getHolidayPlans);
// router.get('/plans/:planId/holidays', protect, adminOnly, holidayController.getPlanHolidays);

// router.put('/plans/:id', protect, adminOnly, holidayController.updateHolidayPlan);
// router.delete('/plans/:id', protect, adminOnly, holidayController.deleteHolidayPlan);

// router.post('/plans/:id/activate', protect, adminOnly, holidayController.activateHolidayPlan);
// router.post('/plans/:id/cancel', protect, adminOnly, holidayController.cancelHolidayPlan);

// router.post('/plans/:planId/holidays', protect, adminOnly, holidayController.addHolidayToPlan);


// module.exports = router;

const express = require('express');
const router = express.Router();

const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware = require('../middleware/adminScope.middleware');
const superAdminOnly = require('../middleware/superAdminOnly.middleware');
const holidayController = require('../controllers/holidayController');
const  enforceScopedAccess =require('../middleware/enforceScopedAccess')
/* ======================================================
   🎯 Single / Range Holidays
   - Admin: create / edit / cancel
   - View filtered by admin scope
====================================================== */

// Create single / range holiday
router.post(
  '/',
  protect,
  adminOnly,
   adminScopeMiddleware, 
    // enforceScopedAccess,
  holidayController.createHoliday
);

// Get holidays (Global + Admin Branches)
router.get(
  '/',
  protect,
  adminOnly,
  adminScopeMiddleware,
  holidayController.getHolidays
);

// Update holiday (no scope change allowed in controller)
router.put(
  '/:id',
  protect,
  adminOnly,
  // adminScopeMiddleware, 
  holidayController.updateHoliday
);

// Delete draft holiday only
router.delete(
  '/:id',
  protect,
  adminOnly,
  //adminScopeMiddleware, 
  holidayController.deleteHoliday
);

// Activate draft holiday
router.post(
  '/:id/activate',
  protect,
  adminOnly,
   //adminScopeMiddleware, 
  holidayController.activateHoliday
);

// Cancel active holiday
router.post(
  '/:id/cancel',
  protect,
  adminOnly,
 //  adminScopeMiddleware, 
  holidayController.cancelHoliday
);

/* ======================================================
   📦 Bulk Holidays
   - Super Admin ONLY
====================================================== */

router.post(
  '/bulk',
  protect,
  superAdminOnly,
   enforceScopedAccess,
  holidayController.bulkCreateHolidays
);

/* ======================================================
   🗓️ Holiday Plans
   - System-level (Super Admin ONLY)
====================================================== */

// Create holiday plan
router.post(
  '/plans',
  protect,
  adminOnly,
  // superAdminOnly,
     adminScopeMiddleware,
  holidayController.createHolidayPlan
);

// List holiday plans
router.get(
  '/plans',
  protect,
  adminOnly,
   adminScopeMiddleware, 
  holidayController.getHolidayPlans
);

// Get holidays inside a plan
router.get(
  '/plans/:planId/holidays',
  protect,
  adminOnly,
  // superAdminOnly,
   adminScopeMiddleware, 
  holidayController.getPlanHolidays
);

// Update draft plan
router.put(
  '/plans/:id',
  protect,
  superAdminOnly,
  holidayController.updateHolidayPlan
);

// Delete draft plan
router.delete(
  '/plans/:id',
  protect,
  superAdminOnly,
  holidayController.deleteHolidayPlan
);

// Activate plan
router.post(
  '/plans/:id/activate',
  protect,
  superAdminOnly,
  //  enforceScopedAccess,
   adminScopeMiddleware,
  holidayController.activateHolidayPlan
);

// Cancel active plan
router.post(
  '/plans/:id/cancel',
  protect,
  superAdminOnly,

  //  enforceScopedAccess,
  holidayController.cancelHolidayPlan
);

// Add holiday to draft plan
router.post(
  '/plans/:planId/holidays',
  protect,
  superAdminOnly,
  //  enforceScopedAccess,
  holidayController.addHolidayToPlan
);

module.exports = router;

