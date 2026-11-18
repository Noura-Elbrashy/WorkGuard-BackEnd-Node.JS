const rateLimit = require('express-rate-limit');

// 10 تغييرات/ساعة لكل مستخدم — لازم يتحط بعد protect
module.exports = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { message: 'Too many profile picture updates. Please try again later.' },
});