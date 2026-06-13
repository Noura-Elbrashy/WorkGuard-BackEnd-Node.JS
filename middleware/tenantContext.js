// middleware/tenantContext.js

/*كل السيستم بقى عنده:

req.tenantTimezone*/


const Tenant = require('../models/Tenant');
const { resolveTimezone } = require('../helpers/normalizeDay');


module.exports = async function tenantContext(req, res, next) {
  try {
    if (!req.tenantId) {
      return res.status(400).json({ message: 'Tenant ID missing' });
    }

    const tenant = await Tenant
      .findById(req.tenantId)
      .select('timezone')
      .lean();

    if (!tenant) {
      return res.status(404).json({ message: 'Tenant not found' });
    }

    req.tenant = tenant;

    // ✅ بدل tenantTimezone
    //req.tenantTimezone  = resolveTimezone(null, tenant);
    req.tenantTimezone = tenant.timezone || 'UTC';
    next();
  } catch (err) {
    next(err);
  }
};



// //middleware/tenantContext.js

// const Tenant = require('../models/Tenant');
// const { resolveTimezone } = require('../helpers/normalizeDay');

// module.exports = async function tenantContext(req, res, next) {
//   try {
//     if (!req.tenantId) {
//       return res.status(400).json({ message: 'Tenant ID missing' });
//     }

//     const tenant = await Tenant
//       .findById(req.tenantId)
//       .select('timezone')
//       .lean();

//     req.tenant = tenant;
//     req.tenantTimezone = tenant?.timezone || 'UTC';

//     next();
//   } catch (err) {
//     next(err);
//   }
// };