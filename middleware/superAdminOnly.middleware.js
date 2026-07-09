// module.exports = function superAdminOnly(req, res, next) {
//   if (
//     req.user?.role === 'admin' &&
//     req.user?.adminScope?.type === 'GLOBAL'
//   ) {
//     return next();
//   }

//   return res.status(403).json({
//     message: 'Super admin access required'
//   });
// };

//superAdminOnly.middleware.js
module.exports = function superAdminOnly(req, res, next) {
  // ✅ تأكد إن req.user موجود الأول
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  if (
    req.user.role === 'admin' &&
    req.user.adminScope?.type === 'GLOBAL'
  ) {
    return next();
  }

  return res.status(403).json({
    message: 'Super admin access required'
  });
};