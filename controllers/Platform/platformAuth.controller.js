// const jwt = require('jsonwebtoken');
// const PlatformUser = require('../../models/Platform/PlatformUser');

// const MAX_LOGIN_ATTEMPTS = 5;
// const LOCK_TIME = 15 * 60 * 1000; // 15 دقيقة

// exports.loginPlatformUser = async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     console.log('[Platform Login]:', email);

//     const user = await PlatformUser.findOne({
//          email,
//         deletedAt: null,
//      })
//       .select('+password');

//     if (!user) {
//       return res.status(400).json({ message: 'Invalid email or password' });
//     }

//     // 🚫 لو الحساب مقفول
//     if (user.lockUntil && user.lockUntil > Date.now()) {
//       return res.status(403).json({
//         message: 'Account temporarily locked. Try again later.',
//       });
//     }

//     const isMatch = await user.comparePassword(password);

//     if (!isMatch) {
//       user.loginAttempts += 1;

//       if (user.loginAttempts >= MAX_LOGIN_ATTEMPTS) {
//         user.lockUntil = Date.now() + LOCK_TIME;
//         user.loginAttempts = 0;
//       }

//       await user.save();

//       return res.status(400).json({ message: 'Invalid email or password' });
//     }

//     // ✅ reset attempts
//     user.loginAttempts = 0;
//     user.lockUntil = null;
//     user.lastLoginAt = new Date();

//     await user.save();

//     // 🔐 JWT
//     const token = jwt.sign(
//       {
//         userId: user._id,
//         role: user.role,
//         tokenVersion: user.tokenVersion,
//         type: 'platform',
//       },
//       process.env.JWT_SECRET,
//       { expiresIn: '1d' }
//     );

//     res.json({
//       success: true,
//       token,
//       user: {
//         id: user._id,
//         name: user.name,
//         email: user.email,
//         role: user.role,
//       },
//     });

//   } catch (err) {
//     console.error('Platform login error:', err);
//     res.status(500).json({ message: 'Login failed' });
//   }
// };


// controllers/Platform/platformAuth.controller.js


//Security features موجودة:

// Brute force protection — 5 محاولات ثم lock 15 دقيقة
// Token revocation بـ tokenVersion — logout بيبطل كل الـ sessions
// User enumeration prevention — نفس الرد سواء الإيميل موجود أو لأ
// deletedAt check في كل endpoint
// Rate limiting على login (10/15min) وreset (5/hour)
// type: 'platform' في JWT يمنع tenant tokens من الدخول

// User management:

// owner_admin فقط يعمل/يعدل/يحذف platform users
// مش ينفع يعمل owner_admin تاني
// Soft delete مع token revocation فوري
// Temp password بيتبعت بالإيميل

const mongoose = require('mongoose');
const jwt          = require('jsonwebtoken');
const crypto       = require('crypto');
const PlatformUser = require('../../models/Platform/PlatformUser');
const { sendAlert } = require('../../config/nodemailer');
const PlatformLog = require('../../models/Platform/PlatformLog');

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME          = 15 * 60 * 1000; // 15 دقيقة





//helper
function normalizeEmail(email) {
  return email.toLowerCase().trim();
}
//log

async function logAction({ userId, action, status = 'success', reason = null, req, metadata = null }) {
  try {
    await PlatformLog.create({
      userId,
      action,
      status,
      reason,
      ip: req.ip,
      metadata,
    });
  } catch (e) {
    console.error('[PlatformLog]', e.message);
  }
}
/* ─────────────────────────────────────────────
   Helper — sign JWT
───────────────────────────────────────────── */
function signToken(user) {
  return jwt.sign(
    {
      userId:       user._id,
      role:         user.role,
      tokenVersion: user.tokenVersion,
      permissions:  user.permissions,
      type:         'platform',
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
}

/* ─────────────────────────────────────────────
   Helper — safe user response (no password)
───────────────────────────────────────────── */
function safeUser(user) {
  return {
    id:          user._id,
    name:        user.name,
    email:       user.email,
    role:        user.role,
    permissions: user.permissions,
    lastLoginAt: user.lastLoginAt,
  };
}

/* ============================================================
   LOGIN
============================================================ */



exports.loginPlatformUser = async (req, res) => {
  const start = Date.now();

  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required' });

    const user = await PlatformUser.findOne({
      email: normalizeEmail(email),
      deletedAt: null,
    }).select('+password role permissions tokenVersion loginAttempts lockUntil isActive');

    if (!user || !user.isActive) {
    await logAction({
  action: 'loginPlatformUser',
  status: 'error',
  reason: 'invalid_credentials',
  req,
metadata: { email: normalizeEmail(email) }});
      return res.status(401).json({ message: 'Invalid credentials' });
    }



   if (user.lockUntil && user.lockUntil > Date.now()) {
  await logAction({
    userId: user._id,
    action: 'loginPlatformUser',
    status: 'warning',
    reason: 'account_locked',
    req
  });

  return res.status(403).json({
    message: 'Account locked. Try again later.',
  });
}

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      const update = { $inc: { loginAttempts: 1 } };

      if (user.loginAttempts + 1 >= MAX_LOGIN_ATTEMPTS) {
        update.$set = {
          lockUntil: Date.now() + LOCK_TIME,
          loginAttempts: 0,
        };
      }

      await PlatformUser.updateOne({ _id: user._id }, update);

      await logAction({ userId: user._id, action: 'loginPlatformUser', status: 'error', reason: 'wrong_password', req });

      return res.status(401).json({ message: 'Invalid credentials' });
    }

    await PlatformUser.updateOne(
      { _id: user._id },
      {
        $set: {
          loginAttempts: 0,
          lockUntil: null,
          lastLoginAt: new Date(),
        },
      }
    );

const token = signToken({
  _id: user._id,
  role: user.role,
  tokenVersion: user.tokenVersion,
  permissions: user.permissions
});


    await logAction({ userId: user._id, action: 'loginPlatformUser',
       req ,
        metadata: { duration: Date.now() - start }
    });

//     if (user.lockUntil && user.lockUntil > Date.now()) {
//   await logAction({
//     userId: user._id,
//     action: 'loginPlatformUser',
//     status: 'warning',
//     reason: 'account_locked',
//     req
//   });

//   return res.status(403).json({
//     message: 'Account locked. Try again later.',
//   });
// }

    return res.json({
      success: true,
      token,
      user: safeUser(user),
    });

  } catch (err) {
    console.error('[Platform Login]', err);
    return res.status(500).json({ message: 'Login failed' });
  }
};

/* ============================================================
   ME — get current platform user
============================================================ */
exports.getMe = async (req, res) => {
  return res.json({ user: safeUser(req.platformUser) });
};

/* ============================================================
   LOGOUT — revoke all tokens
============================================================ */
exports.logoutPlatformUser = async (req, res) => {
  try {
    await req.platformUser.revokeAllTokens();
    await logAction({
  userId: req.platformUser._id,
  action: 'logoutPlatformUser',
  req
});

    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    console.error('[Platform Logout]', err);



    return res.status(500).json({ message: 'Logout failed' });
  }
};

/* ============================================================
   FORGOT PASSWORD
============================================================ */
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ message: 'Email is required' });

    // ✅ نفس الرد سواء الإيميل موجود أو لأ — منع enumeration
    const user = await PlatformUser.findOne({
      email:     normalizeEmail(email),
      deletedAt: null,
      isActive:  true,
    });

    if (user) {
      const resetToken  = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

      // user.resetPasswordToken   = hashedToken;
      // user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // ساعة
      // await user.save();
await PlatformUser.updateOne(
  { _id: user._id },
  {
    $set: {
      resetPasswordToken: hashedToken,
      resetPasswordExpires: Date.now() + 60 * 60 * 1000
    }
  }
);
      const resetUrl = `${process.env.PLATFORM_FRONTEND_URL || 'http://admin.localhost:5173'}/platform/reset-password/${resetToken}`;

       sendAlert(
        user.email,
        'WorkGuard Platform — Password Reset',
        `
          <p>Dear ${user.name},</p>
          <p>A password reset was requested for your platform account.</p>
          <p><a href="${resetUrl}" style="background:#3b82f6;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">Reset Password</a></p>
          <p>This link expires in 1 hour.</p>
          <p>If you didn't request this, ignore this email.</p>
        `,
        true
      ).catch(e => console.error('[Platform Reset Email]', e.message));
    }

    await logAction({
  userId: user._id,
  action: 'forgotPasswordPlatform',
  req,
});
    // ✅ دايماً نفس الرد
    return res.json({ message: 'If this email exists, a reset link has been sent.' });

  } catch (err) {
    console.error('[Platform Forgot Password]', err);
    return res.status(500).json({ message: 'Failed to process request' });
  }
};

/* ============================================================
   RESET PASSWORD
============================================================ */
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password)
      return res.status(400).json({ message: 'Token and password are required' });
   if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password))

     return res.status(400).json({
  message: 'Password must contain uppercase, lowercase, and number'
});

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await PlatformUser.findOne({
      resetPasswordToken:   hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
      deletedAt:            null,
    });

    if (!user)
      return res.status(400).json({ message: 'Invalid or expired reset token' });

    user.password             = password; // pre-save hook بيعمل hash
    user.resetPasswordToken   = undefined;
    user.resetPasswordExpires = undefined;
    user.tokenVersion        += 1;
    // ✅ revoke all existing sessions
    user.loginAttempts = 0;
     user.lockUntil = null;
    await user.save();

    await logAction({
  userId: user._id,
  action: 'resetPasswordPlatform',
  req,
});

    return res.json({ success: true, message: 'Password reset successfully. Please login.' });

  } catch (err) {
    console.error('[Platform Reset Password]', err);
    return res.status(500).json({ message: 'Failed to reset password' });
  }
};

/* ============================================================
   CREATE PLATFORM USER — owner_admin only
============================================================ */
exports.createPlatformUser = async (req, res) => {
  try {
    const { name, email, role, permissions } = req.body;

    if (!name || !email)
      return res.status(400).json({ message: 'Name and email are required' });

    // ✅ فقط owner_admin يقدر يعمل users
    if (req.platformUser.role !== 'owner_admin')
      return res.status(403).json({ message: 'Only owner admin can create platform users' });

    // ✅ مش ينفع يعمل owner_admin تاني
    if (role === 'owner_admin')
      return res.status(403).json({ message: 'Cannot create another owner admin' });

    // const existing = await PlatformUser.findOne({
    //   email: normalizeEmail(email),
    // });
    // if (existing)
    //   return res.status(409).json({ message: 'Email already in use' });

    // ✅ Generate temp password وابعت إيميل
    const tempPassword = crypto.randomBytes(8).toString('hex');
let newUser;

try {
  newUser = await PlatformUser.create({
    name,
    email: normalizeEmail(email),
    password: tempPassword,
    role: role || 'support_agent',
    permissions: permissions || undefined,
    createdBy: req.platformUser._id,
  });
} catch (err) {
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Email already in use' });
  }
  throw err;
}

     sendAlert(
      newUser.email,
      'WorkGuard Platform — Account Created',
      `
        <p>Dear ${newUser.name},</p>
        <p>Your platform account has been created.</p>
        <p><strong>Email:</strong> ${newUser.email}</p>
        <p><strong>Temporary Password:</strong> ${tempPassword}</p>
        <p>Please login and change your password immediately.</p>
        <p><a href="${process.env.PLATFORM_FRONTEND_URL || 'http://admin.localhost:5173'}/platform/login">Login to Platform</a></p>
      `,
      true
    ).catch(e => console.error('[Platform User Creation Email]', e.message));

//     const session = await mongoose.startSession();
// session.startTransaction();

// try {
//   const newUser = await PlatformUser.create([{
//     name,
//     email: normalizeEmail(email),
//     password: tempPassword,
//     role: role || 'support_agent',
//     createdBy: req.platformUser._id,
//   }], { session });

//   await session.commitTransaction();

//   sendAlert(...).catch(...);

//   return res.status(201).json(...);

// } catch (err) {
//   await session.abortTransaction();
//   throw err;
// }


await logAction({
  userId: req.platformUser._id,
  action: 'createPlatformUser',
  req,
  metadata: { createdUserId: newUser._id }
});

    return res.status(201).json({
      success: true,
      message: 'Platform user created and credentials sent via email',
      user:    safeUser(newUser),
    });

  } catch (err) {
    console.error('[Create Platform User]', err);
    return res.status(500).json({ message: 'Failed to create platform user' });
  }

  
};

/* ============================================================
   UPDATE PLATFORM USER — owner_admin only
============================================================ */
exports.updatePlatformUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, role, permissions, isActive } = req.body;

    if (req.platformUser.role !== 'owner_admin')
      return res.status(403).json({ message: 'Only owner admin can update platform users' });

    // ✅ مش ينفع يعدل على نفسه هنا
    if (String(req.platformUser._id) === String(id))
      return res.status(400).json({ message: 'Use profile settings to update your own account' });

    const user = await PlatformUser.findOne({ _id: id, deletedAt: null });
    if (!user)
      return res.status(404).json({ message: 'Platform user not found' });

    if (role === 'owner_admin')
      return res.status(403).json({ message: 'Cannot assign owner_admin role' });

    if (name)        user.name        = name;
    if (role)        user.role        = role;
   if (permissions) {
  user.permissions = { ...user.permissions.toObject(), ...permissions };
}
    if (typeof isActive === 'boolean') {
      user.isActive = isActive;
      if (!isActive) user.tokenVersion += 1; // ✅ revoke sessions if deactivated
    }

    await user.save();
await logAction({
  userId: req.platformUser._id,
  action: 'updatePlatformUser',
  req,
  metadata: { updatedUserId: user._id }
});

    return res.json({ success: true, user: safeUser(user) });

  } catch (err) {
    console.error('[Update Platform User]', err);
    return res.status(500).json({ message: 'Failed to update platform user' });
  }
};

/* ============================================================
   LIST PLATFORM USERS — owner_admin only
============================================================ */
exports.listPlatformUsers = async (req, res) => {
  try {
    if (req.platformUser.role !== 'owner_admin')
      return res.status(403).json({ message: 'Access denied' });


const page  = parseInt(req.query.page)  || 1;

const limit = parseInt(req.query.limit) || 10;
const total = await PlatformUser.countDocuments({ deletedAt: null });

const pages = Math.ceil(total / limit);

    const users = await PlatformUser.find({ deletedAt: null })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-password -resetPasswordToken -resetPasswordExpires')
      .sort({ createdAt: -1 })
      .lean();

   return res.json({ users, total, page, limit ,pages});

  } catch (err) {
    console.error('[List Platform Users]', err);
    return res.status(500).json({ message: 'Failed to fetch users' });
  }
};

/* ============================================================
   SOFT DELETE — owner_admin only
============================================================ */
exports.deletePlatformUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (req.platformUser.role !== 'owner_admin')
      return res.status(403).json({ message: 'Only owner admin can delete platform users' });

    if (String(req.platformUser._id) === String(id))
      return res.status(400).json({ message: 'Cannot delete yourself' });

    const user = await PlatformUser.findOne({ _id: id, deletedAt: null });
    if (!user)
      return res.status(404).json({ message: 'Platform user not found' });

    user.deletedAt     = new Date();
    user.isActive      = false;
    user.tokenVersion += 1; // ✅ revoke all sessions
    await user.save();

    await logAction({
  userId: req.platformUser._id,
  action: 'deletePlatformUser',
  req,
  metadata: { deletedUserId: user._id }
});


    return res.json({ success: true, message: 'Platform user deactivated' });

  } catch (err) {
    console.error('[Delete Platform User]', err);
    return res.status(500).json({ message: 'Failed to delete platform user' });
  }
};