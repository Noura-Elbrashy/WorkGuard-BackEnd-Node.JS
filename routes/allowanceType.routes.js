// routes/allowanceType.routes.js  →  app.use('/api/allowance-types', ...)
const express = require('express');
const router  = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware   = require('../middleware/adminScope.middleware');
const protectAdminActions    = require('../middleware/protectAdminActions');
const c = require('../controllers/allowance.controller');

router.get('/',      protect, adminOnly, adminScopeMiddleware, c.listTypes);
router.post('/',     protect, adminOnly, protectAdminActions, adminScopeMiddleware, c.createType);
router.patch('/:id', protect, adminOnly, protectAdminActions, adminScopeMiddleware, c.updateType);

module.exports = router;