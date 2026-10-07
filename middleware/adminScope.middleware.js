

// middleware/adminScopeMiddleware.js
// ✅ tenantId في الـ User queries — موظف من شركة تانية مش بيتعرف عليه

const User = require('../models/User');

module.exports = async function adminScopeMiddleware(req, res, next) {
  const user = req.user;

  //console.log('ADMIN SCOPE MIDDLEWARE HIT');

  if (!user || user.role !== 'admin') return next();

  if (user.adminScope?.type === 'GLOBAL') return next();

  if (
    user.adminScope?.type === 'BRANCH' &&
    Array.isArray(user.adminScope.branches) &&
    user.adminScope.branches.length > 0
  ) {
    const allowedBranches = user.adminScope.branches.map(String);

    /* GET */
    if (req.method === 'GET') {
      req.scopeFilter = { branches: { $in: allowedBranches } };
      return next();
    }

    /* WRITE */
    const body  = req.body  || {};
    const query = req.query || {};

    const scope = body.scope ?? query.scope ?? null;

    const branch =
      body.branch  ?? body.scopeId  ?? query.branch  ?? query.scopeId  ?? null;

    const targetUser =
      body.user ?? body.userId ?? body.scopeId ??
      query.user ?? query.userId ?? query.scopeId ?? null;

    const POLICY_ROUTES = ['overtime-policies', 'bonus-policies', 'attendance-policies'];
    const isPolicyRoute = POLICY_ROUTES.some(route => req.baseUrl.includes(route));

    /* POLICY ROUTES */
    if (isPolicyRoute) {

      if (req.method === 'POST' && !scope)
        return res.status(400).json({ message: 'scope is required when creating a policy' });

      if (['PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

      if (!['global', 'branch', 'department', 'role', 'user'].includes(scope))
        return res.status(400).json({ message: `Invalid scope value: ${scope}` });

      if (scope === 'global')
        return res.status(403).json({ message: 'Branch admin cannot manage global policies' });

      if (scope === 'branch') {
        if (!branch || !allowedBranches.includes(String(branch)))
          return res.status(403).json({ message: 'You are not allowed to manage this branch' });
      }

      if (scope === 'user') {
        if (!targetUser) return res.status(400).json({ message: 'User is required' });

        // ✅ tenantId في الـ User.findOne
        const userDoc = await User.findOne({ _id: targetUser, tenantId: req.tenantId })
          .select('branches').lean();

        if (!userDoc) return res.status(404).json({ message: 'Target user not found' });

        const allowed = userDoc.branches?.some(b => allowedBranches.includes(String(b)));
        if (!allowed) return res.status(403).json({ message: 'You are not allowed to manage this user' });
      }

      return next();
    }

    /* USER-BASED RESOURCES */
    if (targetUser) {
      // ✅ tenantId في الـ User.findOne
      const userDoc = await User.findOne({ _id: targetUser, tenantId: req.tenantId })
        .select('branches').lean();

      if (!userDoc) return res.status(404).json({ message: 'Target user not found' });

      const allowed = userDoc.branches?.some(b => allowedBranches.includes(String(b)));
      if (!allowed) return res.status(403).json({ message: 'You are not allowed to manage this user' });
    }

    return next();
  }

  return res.status(403).json({ message: 'Admin scope not configured or invalid' });
};