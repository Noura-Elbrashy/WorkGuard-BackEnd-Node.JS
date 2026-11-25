// routes/allowance.routes.js  →  app.use('/api/allowances', ...)
// ⚠️ الـ static routes قبل '/:id'
const express = require('express');
const router  = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware   = require('../middleware/adminScope.middleware');
const protectAdminActions    = require('../middleware/protectAdminActions');
const c = require('../controllers/allowance.controller');

const read  = [protect, adminOnly, adminScopeMiddleware];
const write = [protect, adminOnly, protectAdminActions, adminScopeMiddleware];

router.get('/effective',      ...read,  c.effective);
router.post('/bulk/preview',  ...write, c.bulkPreview);
router.post('/bulk',          ...write, c.bulkCreate);

router.get('/',               ...read,  c.listAssignments);
router.post('/',              ...write, c.createAssignment);

router.get('/:id/history',    ...read,  c.history);
router.post('/:id/revise',    ...write, c.reviseAssignment);   // نسخة جديدة من شهر معيّن
router.post('/:id/end',       ...write, c.endAssignment);      // إنهاء أو إلغاء

module.exports = router;