//middleware/ratelimiter.js
const rateLimit = require('express-rate-limit');

// ✅ حط دا على /api/auth/login و /api/auth/forgot-password
exports.authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقيقة
  max: 10,                   // 10 محاولات بس
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many attempts, please try again after 15 minutes'
  }
});

// ✅ حط دا على باقي الـ API routes
exports.apiLimiter = rateLimit({
  windowMs: 60 * 1000, // دقيقة
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many requests'
  }
});



exports.biometricLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many biometric attempts. Please try again in one minute.'
    }
});



exports.myAdvanceWriteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.tenantId || 'x'}:${req.user?._id || 'anon'}`,
  message: { message: 'Too many advance requests, please try again later' },
});


exports.sensitiveReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.tenantId || 'x'}:${req.user?._id || 'anon'}`,
  message: { message: 'Too many sensitive requests, please try again later' },
});

exports.payrollExportLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.tenantId || 'x'}:${req.user?._id || 'anon'}`,
  message: { message: 'Too many export requests, please try again later' },
});


exports.attachmentLimiter = rateLimit({
  windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => `${req.tenantId || 'x'}:${req.user?._id || 'anon'}`,
  message: { message: 'Too many file requests, please try again later' },
});