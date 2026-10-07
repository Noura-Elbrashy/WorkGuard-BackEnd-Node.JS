
// middleware/auth.js
// ✅ tenantId بيتجاب من الـ JWT ويتحط على req.tenantId
// ✅ User.findOne بـ tenantId بدل findById

const jwt  = require('jsonwebtoken');
const User = require('../models/User');

// token blacklist — في production استخدمي Redis
const tokenBlacklist = new Set();

exports.blacklistToken = (token) => tokenBlacklist.add(token);

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization?.startsWith('Bearer'))
      token = req.headers.authorization.split(' ')[1];

    if (!token)
      return res.status(401).json({ message: 'Not authorized, no token' });

    if (tokenBlacklist.has(token))
      return res.status(401).json({ message: 'Token has been invalidated' });

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }

    const userId   = decoded.userId || decoded.id;
    const tenantId = decoded.tenantId;

    if (!userId)
      return res.status(401).json({ message: 'Invalid token payload' });

    // ✅ tenantId في الـ query — موظف يقدر يوصل لشركته بس
    const query = { _id: userId };
    if (tenantId) query.tenantId = tenantId;

    const user = await User.findOne(query).select('-password').lean();

    if (!user)
      return res.status(401).json({ message: 'User no longer exists' });

    if (user.isActive === false)
      return res.status(401).json({ message: 'Account is deactivated' });

    const lastEmployment = user.employmentHistory?.at(-1);
    if (!lastEmployment || lastEmployment.status !== 'active')
      return res.status(403).json({ message: 'Your employment is no longer active' });

    // ✅ req.user من الـ DB + req.tenantId من الـ JWT
    req.user     = user;
    req.tenantId = tenantId || user.tenantId;

    next();

  } catch (err) {
    console.error('Auth middleware error:', err.message);
    res.status(401).json({ message: 'Not authorized' });
  }
};

exports.adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin')
    return res.status(403).json({ message: 'Admin access required' });
  next();
};