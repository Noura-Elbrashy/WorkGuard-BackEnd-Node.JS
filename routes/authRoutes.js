
// routes/authRoutes.js
const express = require("express");
const router = express.Router();
const {
  loginUser,
  registerUser,
  // getProfile,
//   activateAccount,
  resendActivation,
  forgotPassword,
  resetPassword,
   verifyResetToken,
  activateAccount,
  validateToken
} = require("../controllers/authController");
const { protect, adminOnly } = require("../middleware/auth");
const { authLimiter } = require('../middleware/ratelimiter');



router.post("/login", authLimiter, loginUser);
router.post("/register", protect, adminOnly, registerUser);
// router.get("/profile", protect, getProfile);


router.post('/activate', activateAccount);
router.post('/validate-token', validateToken);

// router.post("/activate", activateAccount);
router.post("/resend-activation/:userId", protect, adminOnly, resendActivation);
router.post('/forgot-password',authLimiter, forgotPassword);
router.post('/reset-password',authLimiter, resetPassword);
router.get('/verify-reset-token/:token', authLimiter,verifyResetToken); // إضافة route جديدة

module.exports = router;
