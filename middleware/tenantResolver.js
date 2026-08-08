//  /*✔ قبل login
//  ✔ public routes
//  ✔ تحديد الشركة من URL*/



// //middleware/tenantResolver.js

// const Tenant = require('../models/Tenant');

// module.exports = async (req, res, next) => {
//   try {
//     if (req.path.startsWith('/platform')) return next()
      
//     const host = req.headers.host; 

//     // console.log("HOST:", host);

//     // 🔥 شيل البورت
//     const hostname = host.split(':')[0]; 
//     // default-company.localhost

//     const parts = hostname.split('.');

//     // console.log("HOSTNAME:", hostname);
//     // console.log("PARTS:", parts);

//     // لو مفيش subdomain
//     if (parts.length < 2) {
//       return next();
//     }

//     const subdomain = parts[0];

//     // console.log("SUBDOMAIN:", subdomain);

//     // ignore localhost itself
//     if (subdomain === 'localhost') {
//       return next();
//     }


//     const reserved = [
//     "api",
//     "platform",
//     "www"
// ];

// if (reserved.includes(subdomain)) {
//     return next();
// }

//     const tenant = await Tenant.findOne({ subdomain });

//     // console.log("TENANT FOUND:", tenant);

//     // مؤقت للدومين 
// // if (!tenant) {
// //   if (process.env.USE_DEFAULT_TENANT === 'true') {
// //     return next();
// //   }

// //   return res.status(404).json({
// //     message: 'Company not found'
// //   });
// // }
// // دا الصح الاصلي -->
//     if (!tenant) {
//       return res.status(404).json({ message: 'Company not found' });
//     }

//     req.tenantId = tenant._id;

//     next();

//   } catch (err) {
//     console.error('tenantResolver error:', err);
//     res.status(500).json({ message: 'Tenant resolve failed' });
//   }
// };


// middleware/tenantResolver.js

const Tenant = require('../models/Tenant');

module.exports = async (req, res, next) => {
  try {
    // Platform routes لا تحتاج Tenant
    if (req.path.startsWith('/platform')) {
      return next();
    }

    const host = req.headers.host;

    if (!host) {
      return res.status(400).json({
        message: 'Host header missing'
      });
    }

    // شيل البورت
    const hostname = host.split(':')[0];

    // =========================
    // LOCAL DEVELOPMENT
    // =========================
    //
    // company.localhost:5173
    // api-company.localhost:5000
    //

    if (
      process.env.NODE_ENV !== 'production' &&
      hostname.endsWith('localhost')
    ) {
      const parts = hostname.split('.');

      if (parts.length >= 2) {
        const subdomain = parts[0];

        if (
          subdomain === 'localhost' ||
          subdomain === 'api'
        ) {
          return next();
        }

        // api-company.localhost
        const tenantSubdomain =
          subdomain.startsWith('api-')
            ? subdomain.slice(4)
            : subdomain;

        const tenant = await Tenant.findOne({
          subdomain: tenantSubdomain
        });

        if (!tenant) {
          return res.status(404).json({
            message: 'Company not found'
          });
        }

        req.tenantId = tenant._id;

        return next();
      }

      return next();
    }

    // =========================
    // PRODUCTION
    // =========================

    const rootDomain =
      process.env.WORKGUARD_ROOT_DOMAIN || 'mokamu.com';

    const systemSlug =
      process.env.WORKGUARD_SLUG || 'workguard';

    const expectedSuffix = `.${rootDomain}`;

    if (!hostname.endsWith(expectedSuffix)) {
      return res.status(404).json({
        message: 'Invalid application domain'
      });
    }

    // Remove .mokamu.com
    //
    // workguard-company
    // api-workguard-company
    const subdomainPart = hostname.slice(
      0,
      -expectedSuffix.length
    );

    // Root domain
    if (!subdomainPart) {
      return next();
    }

    // =========================
    // PLATFORM HOSTS
    // =========================

    const platformFrontendHost = systemSlug;

    const platformApiHost = `api-${systemSlug}`;

    if (
      subdomainPart === platformFrontendHost ||
      subdomainPart === platformApiHost ||
      subdomainPart === 'www'
    ) {
      return next();
    }

    // =========================
    // TENANT HOSTS
    // =========================

    const frontendPrefix = `${systemSlug}-`;
    const apiPrefix = `api-${systemSlug}-`;

    let tenantSubdomain = null;

    // --------------------------------
    // Tenant Frontend
    //
    // workguard-company.mokamu.com
    // --------------------------------

    if (subdomainPart.startsWith(frontendPrefix)) {
      tenantSubdomain =
        subdomainPart.slice(frontendPrefix.length);
    }

    // --------------------------------
    // Tenant API
    //
    // api-workguard-company.mokamu.com
    // --------------------------------

    else if (subdomainPart.startsWith(apiPrefix)) {
      tenantSubdomain =
        subdomainPart.slice(apiPrefix.length);
    }

    // Not a recognized WorkGuard hostname
    else {
      return res.status(404).json({
        message: 'Invalid application hostname'
      });
    }

    if (!tenantSubdomain) {
      return res.status(404).json({
        message: 'Company subdomain missing'
      });
    }

    // =========================
    // FIND TENANT
    // =========================

    const tenant = await Tenant.findOne({
      subdomain: tenantSubdomain
    });

    if (!tenant) {
      return res.status(404).json({
        message: 'Company not found'
      });
    }

    req.tenantId = tenant._id;

    next();

  } catch (err) {
    console.error('tenantResolver error:', err);

    res.status(500).json({
      message: 'Tenant resolve failed'
    });
  }
};