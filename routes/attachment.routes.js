const express = require('express');
const router = express.Router();
const c = require('../controllers/attachment.controller');
const { attachmentLimiter } = require('../middleware/ratelimiter');

// (protect + tenantGuard مطبّقين على /api في server.js)
// الصلاحيات التفصيلية جوه الكنترولر (الموظف يرفع إثبات إجازته بنفسه)
router.get('/settings', c.getSettings);
router.put('/settings/retention', c.updateRetention);

router.get('/', c.list);
router.post('/upload-url', attachmentLimiter, c.requestUpload);
router.post('/:id/confirm', c.confirmUpload);
router.get('/:id/url', attachmentLimiter, c.getUrl);
router.patch('/:id/keep', c.keep);
router.patch('/:id/hold', c.hold);
router.delete('/:id', c.remove);

module.exports = router;