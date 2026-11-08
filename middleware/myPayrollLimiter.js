// middleware/myPayrollLimiter.js



const rateLimit = require('express-rate-limit');

module.exports = rateLimit({
  windowMs: 60 * 1000,   // دقيقة
  max: 30,               // 30 طلب/دقيقة لكل موظف
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || 'anonymous'),
  validate: { keyGeneratorIpFallback: false },
  message: { message: 'Too many requests, please try again later' },
});