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


   
   // Docs SSO exchange does not require tenant resolution.
// The one-time SSO token identifies the authenticated user/tenant.
if (req.originalUrl.split('?')[0] === '/api/docs/exchange') {
  return next();
}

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
    // company.localhost:5173  (frontend)
    // company.localhost:5000  (backend — نفس الـ hostname، بورت مختلف بس)
    //

    if (
      process.env.NODE_ENV !== 'production' &&
      hostname.endsWith('localhost')
    ) {
      const parts = hostname.split('.');

      if (parts.length >= 2) {
        const subdomain = parts[0];

        if (subdomain === 'localhost') {
          return next();
        }

        const tenant = await Tenant.findOne({
          subdomain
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
    //
    // كل الشركات بتستخدم نفس الـ API domain:
    //
    //   https://api.mokamu.com
    //
    // مفيش api-workguard-<tenant> منفصل لكل شركة — الـ tenant
    // بيتحدد من هيدر X-Tenant-Host اللي الفرونت بيبعته
    // (وهو نفس window.location.hostname بتاعه).
    //

    const rootDomain =
      process.env.WORKGUARD_ROOT_DOMAIN || 'mokamu.com';

    const systemSlug =
      process.env.WORKGUARD_SLUG || 'workguard';

    const apiHost =
      process.env.WORKGUARD_API_HOST || `api.${rootDomain}`;

    // أي hostname تاني غير api.mokamu.com يوصل للباك مباشرة
    // ده وضع غير متوقع في الـ architecture الحالي.
    if (hostname !== apiHost) {
      return res.status(404).json({
        message: 'Invalid application domain'
      });
    }

    const tenantHost = req.headers['x-tenant-host'];

    if (!tenantHost) {
      return res.status(400).json({
        message: 'X-Tenant-Host header missing'
      });
    }

    const expectedSuffix = `.${rootDomain}`;

    if (!tenantHost.endsWith(expectedSuffix)) {
      return res.status(404).json({
        message: 'Invalid tenant host'
      });
    }

    // workguard-company  (from workguard-company.mokamu.com)
    const subdomainPart = tenantHost.slice(
      0,
      -expectedSuffix.length
    );

    // =========================
    // PLATFORM FRONTEND
    // =========================
    //
    // workguard.mokamu.com بيبعت طلبات لـ /api/* برضه أحيانًا
    // (مثلاً لو فيه صفحات عامة). لا تحتاج tenant.
    //

    if (
      subdomainPart === systemSlug ||
      subdomainPart === 'www'
    ) {
      return next();
    }

    // =========================
    // TENANT FRONTEND
    // =========================
    //
    // workguard-company.mokamu.com
    //

    const frontendPrefix = `${systemSlug}-`;

    if (!subdomainPart.startsWith(frontendPrefix)) {
      return res.status(404).json({
        message: 'Invalid tenant host'
      });
    }

    const tenantSubdomain =
      subdomainPart.slice(frontendPrefix.length);

    if (!tenantSubdomain) {
      return res.status(404).json({
        message: 'Company subdomain missing'
      });
    }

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