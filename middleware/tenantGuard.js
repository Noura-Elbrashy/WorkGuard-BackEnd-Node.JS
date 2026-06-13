// middleware/tenant.middleware.js

/*✔ يضمن إن فيه user
✔ يضمن إن فيه tenantId
✔ يضيف tenantId في req
✔ يمنع أي request مش مرتبط بشركة
✔ يكون scalable بعدين (subscription / status / permissions)*/


// module.exports = (req, res, next) => {
//   try {
//     // 1️⃣ لازم يكون المستخدم authenticated
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         message: 'Unauthorized: user not authenticated'
//       });
//     }

//     // 2️⃣ لازم يكون فيه tenantId
//     if (!req.user.tenantId) {
//       return res.status(403).json({
//         success: false,
//         message: 'Access denied: tenant not found'
//       });
//     }

//     // 3️⃣ inject tenantId في request
//     // req.tenantId = req.user.tenantId;
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);

// req.tenantId = decoded.tenantId; // 🔥

//     // 4️⃣ optional: attach tenant context (future ready)
//     req.tenantContext = {
//       tenantId: req.user.tenantId,
//       role: req.user.role,
//       userId: req.user._id
//     };

//     next();
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: 'Tenant middleware error',
//       error: error.message
//     });
//   }
// };




/*

✔ بعد login
✔ request authenticated
✔ user معروف

✔ يتأكد إن المستخدم تابع لشركة
✔ يحدد الشركة (tenantId)
✔ يحطه في req*/


// module.exports = (req, res, next) => {
//   try {
//     // 1️⃣ لازم user يكون موجود
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         message: 'Unauthorized: user not authenticated'
//       });
//     }

//     // 2️⃣ لازم tenant موجود في user
//     if (!req.user.tenantId) {
//       return res.status(403).json({
//         success: false,
//         message: 'Access denied: tenant not found'
//       });
//     }

//     // ✅ الصح: خد tenant من req.user مباشرة
//     req.tenantId = req.user.tenantId;

//     // optional (كويس جدًا 👌)
//     req.tenantContext = {
//       tenantId: req.user.tenantId,
//       role: req.user.role,
//       userId: req.user._id
//     };

//     next();
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: 'Tenant middleware error',
//       error: error.message
//     });
//   }
// };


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