//no need
const enforceAdminScopeForCreation =
  require('../security/enforceAdminScopeForCreation');

module.exports = async function enforceCreationScope(req, res, next) {

  try {

    // bulk
    if (Array.isArray(req.body.holidays)) {

      for (const h of req.body.holidays) {
        await enforceAdminScopeForCreation(req.user, h);
      }

    } else {

      await enforceAdminScopeForCreation(req.user, req.body);

    }

    next();

  } catch (err) {

    return res.status(403).json({
      message: err.message
    });

  }
};
