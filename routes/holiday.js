const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const holidayController = require('../controllers/holidayController');


//  Single / Range Holiday
router.post('/', protect, adminOnly, holidayController.createHoliday);
router.get('/', protect, adminOnly, holidayController.getHolidays);
router.put('/:id', protect, adminOnly, holidayController.updateHoliday);
router.delete('/:id', protect, adminOnly, holidayController.deleteHoliday);
router.post('/:id/activate',protect, adminOnly, holidayController.activateHoliday);
router.post('/:id/cancel',protect, adminOnly, holidayController.cancelHoliday);

////  Bulk (manual multiple days)

router.post('/bulk', protect, adminOnly, holidayController.bulkCreateHolidays);
// 🗓️ Holiday Plan (year / Ramadan / exams / etc.)

// Holiday Plans
router.post('/plans', protect, adminOnly, holidayController.createHolidayPlan);
router.get('/plans', protect, adminOnly, holidayController.getHolidayPlans);
router.get('/plans/:planId/holidays', protect, adminOnly, holidayController.getPlanHolidays);

router.put('/plans/:id', protect, adminOnly, holidayController.updateHolidayPlan);
router.delete('/plans/:id', protect, adminOnly, holidayController.deleteHolidayPlan);

router.post('/plans/:id/activate', protect, adminOnly, holidayController.activateHolidayPlan);
router.post('/plans/:id/cancel', protect, adminOnly, holidayController.cancelHolidayPlan);

router.post('/plans/:planId/holidays', protect, adminOnly, holidayController.addHolidayToPlan);


module.exports = router;
