//مؤقت للدومين 
// middleware/defaultTenantResolver.js

const Tenant = require('../models/Tenant');

module.exports = async (req, res, next) => {
  try {
    // لو الـ tenant اتحدد بالفعل
    if (req.tenantId) {
      return next();
    }

    // الفيتشر مقفولة
    if (process.env.USE_DEFAULT_TENANT !== 'true') {
      return res.status(404).json({
        message: 'Company not found'
      });
    }

    const tenant = await Tenant.findOne({
      subdomain: process.env.DEFAULT_TENANT_SUBDOMAIN
    }).select('_id');

    if (!tenant) {
      return res.status(404).json({
        message: 'Default company not found'
      });
    }

    req.tenantId = tenant._id;

    next();

  } catch (err) {
    console.error('defaultTenantResolver:', err);
    res.status(500).json({
      message: 'Default tenant resolve failed'
    });
  }
};