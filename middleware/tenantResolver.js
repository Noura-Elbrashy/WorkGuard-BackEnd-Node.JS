 /*✔ قبل login
 ✔ public routes
 ✔ تحديد الشركة من URL*/

// const Tenant = require('../models/Tenant');

// module.exports = async (req, res, next) => {
//   try {
//     const host = req.headers.host;

//     let subdomain;

//     if (host.includes('localhost')) {
//       const parts = host.split('.');
//       subdomain = parts.length > 1 ? parts[0] : null;
//     } else {
//       subdomain = host.split('.')[0];
//     }

//     if (!subdomain) {
//       return res.status(400).json({
//         message: 'Subdomain required'
//       });
//     }

//     const tenant = await Tenant.findOne({ subdomain });

//     if (!tenant) {
//       return res.status(404).json({
//         message: 'Company not found'
//       });
//     }

//     req.tenantId = tenant._id;
//     req.tenant = tenant; // optional مهم 🔥

//     next();

//   } catch (err) {
//     next(err);
//   }
// };



//middleware/tenantResolver.js

const Tenant = require('../models/Tenant');

module.exports = async (req, res, next) => {
  try {
    if (req.path.startsWith('/platform')) return next()
      
    const host = req.headers.host; 

    // console.log("HOST:", host);

    // 🔥 شيل البورت
    const hostname = host.split(':')[0]; 
    // default-company.localhost

    const parts = hostname.split('.');

    // console.log("HOSTNAME:", hostname);
    // console.log("PARTS:", parts);

    // لو مفيش subdomain
    if (parts.length < 2) {
      return next();
    }

    const subdomain = parts[0];

    // console.log("SUBDOMAIN:", subdomain);

    // ignore localhost itself
    if (subdomain === 'localhost') {
      return next();
    }


    const reserved = [
    "api",
    "platform",
    "www"
];

if (reserved.includes(subdomain)) {
    return next();
}

    const tenant = await Tenant.findOne({ subdomain });

    // console.log("TENANT FOUND:", tenant);

    // مؤقت للدومين 
// if (!tenant) {
//   if (process.env.USE_DEFAULT_TENANT === 'true') {
//     return next();
//   }

//   return res.status(404).json({
//     message: 'Company not found'
//   });
// }
// دا الصح الاصلي -->
    if (!tenant) {
      return res.status(404).json({ message: 'Company not found' });
    }

    req.tenantId = tenant._id;

    next();

  } catch (err) {
    console.error('tenantResolver error:', err);
    res.status(500).json({ message: 'Tenant resolve failed' });
  }
};

// const Tenant = require('../models/Tenant');
// module.exports = async (req, res, next) => {
//   try {
//     const host = req.headers.host; // default-company.localhost:5173

//     const subdomain = host.split('.')[0];

//     if (!subdomain || subdomain === 'localhost') {
//       return next(); // public access
//     }

//     const tenant = await Tenant.findOne({ subdomain });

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