// routes/tenantEmail.routes.js

const express = require('express');
const router = express.Router();

const {
  setEmailSettings,
  getEmailSettings,
  deleteEmailSettings,
  testEmailSettings
} = require('../controllers/tenantEmail.controller');
const superAdminOnly = require('../middleware/superAdminOnly.middleware');

const {  adminOnly } = require('../middleware/auth');

router.use( adminOnly,superAdminOnly);


router.post('/test', testEmailSettings);
router.get('/', getEmailSettings);
router.post('/', setEmailSettings);
router.delete('/', deleteEmailSettings);


module.exports = router;