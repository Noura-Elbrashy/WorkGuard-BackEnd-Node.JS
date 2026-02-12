module.exports = function superAdminOnly(req, res, next) {
  if (
    req.user?.role === 'admin' &&
    req.user?.adminScope?.type === 'GLOBAL'
  ) {
    return next();
  }

  return res.status(403).json({
    message: 'Super admin access required'
  });
};
