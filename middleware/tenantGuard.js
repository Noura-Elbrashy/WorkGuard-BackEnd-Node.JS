

// middleware/tanentGuard.js

module.exports = (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    // ✅ هنا التعديل المهم
    if (req.user.tenantId.toString() !== req.tenantId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Tenant mismatch'
      });
    }

    req.tenantContext = {
      tenantId: req.tenantId,
      role: req.user.role,
      userId: req.user._id
    };

    next();

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Tenant middleware error',
      error: error.message
    });
  }
};