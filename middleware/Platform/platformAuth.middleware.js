// //middleware/Platform/platformAuth.middleware.js
// const jwt = require('jsonwebtoken');
// const PlatformUser = require('../../models/Platform/PlatformUser');

// exports.protectPlatform = async (req, res, next) => {
//   try {
//     let token;

//     if (req.headers.authorization?.startsWith('Bearer')) {
//       token = req.headers.authorization.split(' ')[1];
//     }

//     if (!token) {
//       return res.status(401).json({ message: 'Not authorized' });
//     }

//     const decoded = jwt.verify(token, process.env.JWT_SECRET);

//     // ❌ لو مش platform
//     if (decoded.type !== 'platform') {
//       return res.status(403).json({ message: 'Invalid token type' });
//     }

//     const user = await PlatformUser.findById(decoded.userId);

//     if (!user || !user.isActive || user.deletedAt) {
//       return res.status(401).json({ message: 'User not found or inactive' });
//     }

//     // 🔥 token revocation check
//     if (user.tokenVersion !== decoded.tokenVersion) {
//       return res.status(401).json({ message: 'Session expired' });
//     }

//     req.platformUser = user;

//     next();

//   } catch (err) {
//     console.error('Platform auth error:', err);
//     res.status(401).json({ message: 'Invalid token' });
//   }
// };

// // guard middleware
// exports.requirePermission = (permission) => (req, res, next) => {
//   if (!req.platformUser?.permissions?.[permission]) {
//     return res.status(403).json({ message: 'Insufficient permissions' });
//   }
//   next();
// };



// middleware/Platform/platformAuth.middleware.js
const jwt          = require('jsonwebtoken');
const PlatformUser = require('../../models/Platform/PlatformUser');

/* ============================================================
   protectPlatform — verify JWT + tokenVersion + isActive
============================================================ */
exports.protectPlatform = async (req, res, next) => {
  try {
    // ── Extract token ──────────────────────────────────────
    let token;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token)
      return res.status(401).json({ message: 'Not authorized — no token' });

    // ── Verify signature & expiry ──────────────────────────
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError')
        return res.status(401).json({ message: 'Session expired — please login again' });
      return res.status(401).json({ message: 'Invalid token' });
    }

    // ── Must be platform type ──────────────────────────────
    if (decoded.type !== 'platform')
      return res.status(403).json({ message: 'Invalid token type' });

    // ── Load user from DB ──────────────────────────────────
    const user = await PlatformUser.findOne({
      _id:       decoded.userId,
      deletedAt: null,
    });

    if (!user)
      return res.status(401).json({ message: 'User not found' });

    if (!user.isActive)
      return res.status(403).json({ message: 'Account is inactive' });

    // ── Token revocation check ─────────────────────────────
    if (user.tokenVersion !== decoded.tokenVersion)
      return res.status(401).json({ message: 'Session expired — please login again' });

    req.platformUser = user;
    next();

  } catch (err) {
    console.error('[Platform Auth Middleware]', err);
    return res.status(500).json({ message: 'Authentication error' });
  }
};

/* ============================================================
   requirePermission — check specific permission
   Usage: requirePermission('canCreateTenant')
============================================================ */
exports.requirePermission = (permission) => (req, res, next) => {
  // ✅ owner_admin له كل الصلاحيات دايماً
  if (req.platformUser?.role === 'owner_admin') return next();

  if (!req.platformUser?.permissions?.[permission])
    return res.status(403).json({
      message: `Access denied — missing permission: ${permission}`,
    });

  next();
};

/* ============================================================
   ownerOnly — owner_admin فقط
============================================================ */
exports.ownerOnly = (req, res, next) => {
  if (req.platformUser?.role !== 'owner_admin')
    return res.status(403).json({ message: 'Owner admin only' });
  next();
};