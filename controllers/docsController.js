const crypto = require('crypto');
const cache = require('../services/cacheService');
const keys = require('../services/cacheKeys');
const jwt = require('jsonwebtoken');

// exports.createSSOToken = async (req, res) => {
//   try {
//     const ssoToken = crypto.randomBytes(32).toString('hex');

//     await cache.set(
//       keys.docsSSO(ssoToken),
//       {
//         user: req.user
//       },
//       60 // دقيقة واحدة
//     );

//     res.json({ ssoToken });

//   } catch (err) {
//     res.status(500).json({
//       message: 'Failed to create SSO token'
//     });
//   }
// };

exports.createSSOToken = async (req, res) => {
  try {
    const ssoToken = crypto.randomBytes(32).toString('hex');

    await cache.set(
      keys.docsSSO(ssoToken),
      {
        user: req.user
      },
      60
    );

    const redirectPath =
      req.user?.role === 'admin'
        ? '/admin/employee-management'
        : '/employee/welcome';

    res.json({
      ssoToken,
      redirectPath
    });

  } catch (err) {
    console.error('[createSSOToken]', err);

    res.status(500).json({
      message: 'Failed to create SSO token'
    });
  }
};

exports.exchangeSSOToken = async (req, res) => {
  try {

    const { ssoToken } = req.body;

    const data = await cache.get(
      keys.docsSSO(ssoToken)
    );

    if (!data)
      return res.status(401).json({
        message: 'Invalid or expired token'
      });

    await cache.del(
      keys.docsSSO(ssoToken)
    );

    const token = jwt.sign(
      {
        id: data.user.id,
        role: data.user.role,
        adminScope: data.user.adminScope,
         workforceParticipation: data.user.workforceParticipation
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d'
      }
    );

    res.json({ token });

  } catch (err) {

    res.status(500).json({
      message: 'SSO exchange failed'
    });

  }
};