// const express = require('express');
// const router = express.Router();

// const {
//   loginPlatformUser
// } = require('../../controllers/Platform/platformAuth.controller.js');

// const {
//   protectPlatform, requirePermission
// } = require('../../middleware/Platform/platformAuth.middleware.js');

// // 🔓 public
// router.post('/login', loginPlatformUser);

// // 🔒 test protected
// router.get('/me', protectPlatform, (req, res) => {
//   res.json({
//     user: req.platformUser,
//   });
// });

// module.exports = router;


// routes/Platform/platform.routes.js
const express = require('express');
const router  = express.Router();
const rateLimit = require('express-rate-limit');

const {
  loginPlatformUser,
  getMe,
  logoutPlatformUser,
  forgotPassword,
  resetPassword,
  createPlatformUser,
  updatePlatformUser,
  listPlatformUsers,
  deletePlatformUser,
} = require('../../controllers/Platform/platformAuth.controller');

const {
  protectPlatform,
  requirePermission,
  ownerOnly,
} = require('../../middleware/Platform/platformAuth.middleware');

/* ─────────────────────────────────────────────
   Rate Limiters
───────────────────────────────────────────── */
const loginLimiter = rateLimit({
  windowMs:       15 * 60 * 1000, // 15 دقيقة
  max:            10,
  standardHeaders:true,
  legacyHeaders:  false,
  message:        { message: 'Too many login attempts. Try again in 15 minutes.' },
});

const forgotLimiter = rateLimit({
  windowMs:       60 * 60 * 1000, // ساعة
  max:            5,
  standardHeaders:true,
  legacyHeaders:  false,
  message:        { message: 'Too many reset requests. Try again in 1 hour.' },
});

/* ─────────────────────────────────────────────
   Public routes (no auth)
───────────────────────────────────────────── */
router.post('/login',         loginLimiter,   loginPlatformUser);
router.post('/forgot-password', forgotLimiter, forgotPassword);
router.post('/reset-password',               resetPassword);

/* ─────────────────────────────────────────────
   Protected routes (require platform token)
───────────────────────────────────────────── */
router.use(protectPlatform);

// ── Session ──────────────────────────────────
router.get('/me',     getMe);
router.post('/logout', logoutPlatformUser);

// ── Platform User Management (owner_admin only) ──
router.get   ('/users',     ownerOnly, listPlatformUsers);
router.post  ('/users',     ownerOnly, createPlatformUser);
router.put   ('/users/:id', ownerOnly, updatePlatformUser);
router.delete('/users/:id', ownerOnly, deletePlatformUser);

module.exports = router;