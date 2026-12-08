// يمنع أي user من شركة مش active
// reusable في كل APIs
// performant (مش كل مرة query تقيل)
// clean architecture

const Tenant = require('../../models/Tenant');

/**
 * Middleware — Ensure tenant is active
 * - blocks suspended / inactive companies
 * - attaches tenant to req for later use
 */
module.exports = async function checkTenantActive(req, res, next) {
  try {
    const user = req.user;

    // 🔒 safety check
    if (!user || !user.tenantId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    // ⚡ performance: select minimal fields
    const tenant = await Tenant.findById(user.tenantId)
      .select('status')
      .lean();

    if (!tenant) {
      return res.status(404).json({ message: 'Company not found' });
    }

    if (tenant.status !== 'active') {
      return res.status(403).json({
         code: 'TENANT_SUSPENDED',
        message:
          tenant.status === 'suspended'
            ? 'Company suspended. Please contact support.'
            : 'Company is inactive.',
      });
    }

    // 🔥 attach for later usage
    req.tenant = tenant;

    return next();
  } catch (err) {
    console.error('[checkTenantActive]', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
};