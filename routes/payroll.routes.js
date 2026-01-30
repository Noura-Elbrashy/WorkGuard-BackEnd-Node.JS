const express = require('express');
const router = express.Router();
const { previewPayroll , generatePayroll,approvePayroll, listPayrollRuns,getPayrollRunById} = require('../controllers/payroll.controller');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/preview', protect, adminOnly, previewPayroll);
router.post('/generate', protect, adminOnly, generatePayroll);
router.post('/:id/approve', protect, adminOnly, approvePayroll);


router.get('/', protect, adminOnly, listPayrollRuns);
router.get('/:id',protect, adminOnly, getPayrollRunById);
module.exports = router;
