//no need
const scopeGuard =require('../security/scopeGuard');
module.exports = async function(req,res,next){

 const userId =
    req.params.userId ||
    req.params.id ||
    req.body.userId ||
    req.query.userId;

 if (!userId) return next();

 if (!await scopeGuard.canAccessUser(req.user, userId)){
    return res.status(403).json({
      message:'User outside your scope'
    });
 }

 next();
}
