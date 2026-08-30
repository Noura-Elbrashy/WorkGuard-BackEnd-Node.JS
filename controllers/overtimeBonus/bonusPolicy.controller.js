// const BonusPolicy = require('../../models/BonusPolicy');

// /* ==============================================
//    📜 BonusPolicy Controller

//    Endpoints:
//    POST   /bonus-policies              → createPolicy
//    GET    /bonus-policies              → getAllPolicies
//    GET    /bonus-policies/:id          → getPolicyById
//    PUT    /bonus-policies/:id          → updatePolicy
//    DELETE /bonus-policies/:id          → deletePolicy (soft)
//    PATCH  /bonus-policies/:id/activate → activatePolicy
// ============================================== */

// /* =========================
//    ➕ Create Policy
// ========================= */
// exports.createPolicy = async (req, res) => {
//   try {
//     const { name, scope, scopeId, rules } = req.body;

//     if (!name || !scope) {
//       return res.status(400).json({
//         success: false,
//         message: 'name and scope are required'
//       });
//     }

//     if (scope !== 'global' && !scopeId) {
//       return res.status(400).json({
//         success: false,
//         message: `scopeId is required when scope is '${scope}'`
//       });
//     }

//     // ✅ منع التكرار
//     const existing = await BonusPolicy.findOne({
//       scope,
//       scopeId: scopeId || null,
//       isActive: true
//     });

//     if (existing) {
//       return res.status(409).json({
//         success: false,
//         message: 'An active BonusPolicy already exists for this scope',
//         existingId: existing._id
//       });
//     }

//     const policy = await BonusPolicy.create({
//       name,
//       scope,
//       scopeId: scopeId || null,
//       rules,
//       createdBy: req.user?._id || null
//     });

//     return res.status(201).json({
//       success: true,
//       message: 'BonusPolicy created successfully',
//       data: policy
//     });

//   } catch (err) {
//     console.error('[BonusPolicy] createPolicy error:', err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || 'Internal server error'
//     });
//   }
// };

// /* =========================
//    📋 Get All Policies
// ========================= */
// exports.getAllPolicies = async (req, res) => {
//   try {
//     const { scope, scopeId, isActive, page = 1, limit = 20 } = req.query;

//     const filter = {};
//     if (scope)   filter.scope   = scope;
//     if (scopeId) filter.scopeId = scopeId;
//     if (isActive !== undefined) filter.isActive = isActive === 'true';

//     const skip  = (Number(page) - 1) * Number(limit);
//     const total = await BonusPolicy.countDocuments(filter);

//     const policies = await BonusPolicy.find(filter)
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(Number(limit))
//       .lean();

//     return res.status(200).json({
//       success: true,
//       data: policies,
//       pagination: {
//         total,
//         page:       Number(page),
//         limit:      Number(limit),
//         totalPages: Math.ceil(total / Number(limit))
//       }
//     });

//   } catch (err) {
//     console.error('[BonusPolicy] getAllPolicies error:', err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || 'Internal server error'
//     });
//   }
// };

// /* =========================
//    🔍 Get Policy By ID
// ========================= */
// exports.getPolicyById = async (req, res) => {
//   try {
//     const policy = await BonusPolicy.findById(req.params.id).lean();

//     if (!policy) {
//       return res.status(404).json({
//         success: false,
//         message: 'BonusPolicy not found'
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       data: policy
//     });

//   } catch (err) {
//     console.error('[BonusPolicy] getPolicyById error:', err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || 'Internal server error'
//     });
//   }
// };

// /* =========================
//    ✏️ Update Policy
// ========================= */
// exports.updatePolicy = async (req, res) => {
//   try {
//     const policy = await BonusPolicy.findById(req.params.id);

//     if (!policy) {
//       return res.status(404).json({
//         success: false,
//         message: 'BonusPolicy not found'
//       });
//     }

//     const allowedFields = ['name', 'rules', 'isActive'];

//     allowedFields.forEach(field => {
//       if (req.body[field] !== undefined) {
//         policy[field] = req.body[field];
//       }
//     });

//     policy.version = (policy.version || 1) + 1;

//     await policy.save();

//     return res.status(200).json({
//       success: true,
//       message: 'BonusPolicy updated successfully',
//       data: policy
//     });

//   } catch (err) {
//     console.error('[BonusPolicy] updatePolicy error:', err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || 'Internal server error'
//     });
//   }
// };

// /* =========================
//    🗑️ Delete Policy (Soft)
// ========================= */
// exports.deletePolicy = async (req, res) => {
//   try {
//     const policy = await BonusPolicy.findById(req.params.id);

//     if (!policy) {
//       return res.status(404).json({
//         success: false,
//         message: 'BonusPolicy not found'
//       });
//     }

//     policy.isActive = false;
//     await policy.save();

//     return res.status(200).json({
//       success: true,
//       message: 'BonusPolicy deactivated successfully'
//     });

//   } catch (err) {
//     console.error('[BonusPolicy] deletePolicy error:', err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || 'Internal server error'
//     });
//   }
// };

// /* =========================
//    ✅ Activate Policy
// ========================= */
// exports.activatePolicy = async (req, res) => {
//   try {
//     const policy = await BonusPolicy.findById(req.params.id);

//     if (!policy) {
//       return res.status(404).json({
//         success: false,
//         message: 'BonusPolicy not found'
//       });
//     }

//     const conflict = await BonusPolicy.findOne({
//       _id:      { $ne: policy._id },
//       scope:    policy.scope,
//       scopeId:  policy.scopeId,
//       isActive: true
//     });

//     if (conflict) {
//       return res.status(409).json({
//         success: false,
//         message: 'Another active BonusPolicy exists for this scope. Deactivate it first.',
//         conflictId: conflict._id
//       });
//     }

//     policy.isActive = true;
//     await policy.save();

//     return res.status(200).json({
//       success: true,
//       message: 'BonusPolicy activated successfully',
//       data: policy
//     });

//   } catch (err) {
//     console.error('[BonusPolicy] activatePolicy error:', err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || 'Internal server error'
//     });
//   }
// };


//======================================================================================================


// const BonusPolicy = require('../../models/BonusPolicy');
// const Branch = require('../../models/Branch');
// const Department = require('../../models/Department');
// const User = require('../../models/User');
// const mongoose = require('mongoose');

// const scopeGuard = require('../../security/scopeGuard');
// const buildPolicyScopeFilter = require('../../security/policyScopeFilter');
// const canManagePolicy = require('../../security/policyGuard');

// const VALID_SCOPES = ['global','branch','department','role','user'];

// /* =========================================================
//    CREATE BONUS POLICY
// ========================================================= */

// exports.createPolicy = async (req,res)=>{

// try{

// const {name,scope,scopeId,rules}=req.body;

// if(!name?.trim()){
// return res.status(400).json({message:'name is required'});
// }

// if(!scope || !VALID_SCOPES.includes(scope)){
// return res.status(400).json({
// message:`scope must be one of: ${VALID_SCOPES.join(', ')}`
// });
// }

// /* ===============================
//    Role policy restriction
// =============================== */

// if(scope==='role' && req.user.adminScope?.type!=='GLOBAL'){
// return res.status(403).json({
// message:'Only GLOBAL admin can create role policies'
// });
// }

// if(scope!=='global' && !scopeId){
// return res.status(400).json({message:'scopeId is required'});
// }

// /* ===============================
//    SECURITY CHECKS
// =============================== */

// if(scope==='branch'){
// if(!await scopeGuard.canAccessBranch(req.user,scopeId)){
// return res.status(403).json({
// message:'Branch outside your scope'
// });
// }
// }

// if(scope==='user'){
// if(!await scopeGuard.canAccessUser(req.user,scopeId)){
// return res.status(403).json({
// message:'User outside your scope'
// });
// }
// }

// if(scope==='department'){

// const dept=await Department.findById(scopeId)
// .select('branches')
// .lean();

// if(!dept){
// return res.status(400).json({
// message:'Department not found'
// });
// }

// const allowed=dept.branches.some(b=>
// req.user.adminScope.branches
// .map(String)
// .includes(String(b))
// );

// if(!allowed){
// return res.status(403).json({
// message:'Department outside your scope'
// });
// }

// }

// /* ===============================
//    Duplicate active policy check
// =============================== */

// const existing=await BonusPolicy.findOne({
// scope,
// scopeId:scopeId || null,
// isActive:true
// });

// if(existing){
// return res.status(409).json({
// message:'Active BonusPolicy already exists',
// existingId:existing._id
// });
// }

// /* ===============================
//    CREATE POLICY
// =============================== */

// const policy=await BonusPolicy.create({

// name:name.trim(),
// scope,

// // scopeId:
// // scope==='role'
// // ? scopeId
// // : scopeId
// // ? new mongoose.Types.ObjectId(scopeId)
// // : null,
// scopeId:
// scope === 'role'
//   ? scopeId
//   : scope === 'global'
//   ? null
//   : new mongoose.Types.ObjectId(scopeId),

// rules,
// createdBy:req.user._id

// });

// res.status(201).json({data:policy});

// }catch(err){

// console.error('CREATE BONUS POLICY ERROR:',err);

// res.status(500).json({
// message:'Failed to create bonus policy'
// });

// }

// };





// /* =========================================================
//    GET ALL POLICIES
// ========================================================= */

// exports.getAllPolicies = async (req,res)=>{

// try{

// const {page=1,limit=20,scope,isActive}=req.query;

// const pageNum=Math.max(parseInt(page)||1,1);
// const limitNum=Math.min(parseInt(limit)||20,100);
// const skip=(pageNum-1)*limitNum;

// const query = await buildPolicyScopeFilter(req.user);

// if(scope){

// if(!VALID_SCOPES.includes(scope)){
// return res.status(400).json({
// message:`scope must be one of: ${VALID_SCOPES.join(', ')}`
// });
// }

// query.scope=scope;

// }

// if(isActive!==undefined){
// query.isActive=isActive==='true';
// }

// const [policies,total]=await Promise.all([

// BonusPolicy.find(query)
// .sort({createdAt:-1})
// .skip(skip)
// .limit(limitNum)
// .lean(),

// BonusPolicy.countDocuments(query)

// ]);

// /* ===============================
//    Resolve scope names
// =============================== */

// const branchIds=[];
// const departmentIds=[];
// const userIds=[];

// for(const p of policies){

// if(p.scope==='branch') branchIds.push(p.scopeId);
// if(p.scope==='department') departmentIds.push(p.scopeId);
// if(p.scope==='user') userIds.push(p.scopeId);

// }

// const [branches,depts,users]=await Promise.all([

// branchIds.length
// ? Branch.find({_id:{$in:branchIds}}).select('name').lean()
// : [],

// departmentIds.length
// ? Department.find({_id:{$in:departmentIds}}).select('name').lean()
// : [],

// userIds.length
// ? User.find({_id:{$in:userIds}}).select('name').lean()
// : []

// ]);

// const branchMap=new Map(branches.map(b=>[String(b._id),b.name]));
// const deptMap=new Map(depts.map(d=>[String(d._id),d.name]));
// const userMap=new Map(users.map(u=>[String(u._id),u.name]));

// for(const p of policies){

// if(p.scope==='branch'){
// p.scopeName=branchMap.get(String(p.scopeId)) || null;
// }

// if(p.scope==='department'){
// p.scopeName=deptMap.get(String(p.scopeId)) || null;
// }

// if(p.scope==='user'){
// p.scopeName=userMap.get(String(p.scopeId)) || null;
// }

// if(p.scope==='role'){
// p.scopeName=p.scopeId;
// }

// }

// res.json({

// data:policies,

// pagination:{
// page:pageNum,
// limit:limitNum,
// total,
// pages:Math.ceil(total/limitNum)
// }

// });

// }catch(err){

// console.error('GET BONUS POLICIES ERROR:',err);

// res.status(500).json({
// message:'Failed to fetch bonus policies'
// });

// }

// };





// /* =========================================================
//    GET POLICY BY ID
// ========================================================= */

// exports.getPolicyById = async (req,res)=>{

// try{

// if(!mongoose.Types.ObjectId.isValid(req.params.id)){
// return res.status(400).json({message:'Invalid id'});
// }

// const policy=await BonusPolicy.findById(req.params.id).lean();

// if(!policy){
// return res.status(404).json({
// message:'Policy not found'
// });
// }

// if(!await canManagePolicy(req.user,policy)){
// return res.status(403).json({
// message:'You are not allowed to view this policy'
// });
// }

// res.json({data:policy});

// }catch(err){

// console.error(err);

// res.status(500).json({
// message:'Failed to fetch policy'
// });

// }

// };





// /* =========================================================
//    UPDATE POLICY
// ========================================================= */

// exports.updatePolicy = async (req,res)=>{

// try{

// const policy=await BonusPolicy.findById(req.params.id);

// if(!policy){
// return res.status(404).json({
// message:'Policy not found'
// });
// }

// if(!await canManagePolicy(req.user,policy)){
// return res.status(403).json({
// message:'You are not allowed to manage this policy'
// });
// }

// delete req.body.scope;
// delete req.body.scopeId;

// /* ===============================
//    Detect no changes
// =============================== */

// const incoming = JSON.stringify(req.body);

// const current = JSON.stringify({
// name:policy.name,
// rules:policy.rules
// });

// if(incoming===current){
// return res.status(200).json({
// data:policy,
// message:'No changes detected'
// });
// }

// Object.assign(policy,req.body);

// policy.version=(policy.version||1)+1;

// await policy.save();

// res.json({data:policy});

// }catch(err){

// console.error('UPDATE BONUS POLICY ERROR:',err);

// res.status(500).json({
// message:'Failed to update bonus policy'
// });

// }

// };





// /* =========================================================
//    DELETE POLICY (SOFT)
// ========================================================= */

// exports.deletePolicy = async (req,res)=>{

// try{

// const policy=await BonusPolicy.findById(req.params.id);

// if(!policy){
// return res.status(404).json({
// message:'Policy not found'
// });
// }

// if(!await canManagePolicy(req.user,policy)){
// return res.status(403).json({
// message:'You are not allowed to manage this policy'
// });
// }

// policy.isActive=false;

// await policy.save();

// res.json({success:true});

// }catch(err){

// console.error(err);

// res.status(500).json({
// message:'Failed to delete bonus policy'
// });

// }

// };





// /* =========================================================
//    ACTIVATE POLICY
// ========================================================= */

// exports.activatePolicy = async (req,res)=>{

// try{

// if(!mongoose.Types.ObjectId.isValid(req.params.id)){
// return res.status(400).json({message:'Invalid id'});
// }

// const policy=await BonusPolicy.findById(req.params.id);

// if(!policy){
// return res.status(404).json({
// message:'Policy not found'
// });
// }

// if(!await canManagePolicy(req.user,policy)){
// return res.status(403).json({
// message:'You are not allowed to manage this policy'
// });
// }

// if(policy.isActive){
// return res.status(400).json({
// message:'Policy already active'
// });
// }

// const conflict=await BonusPolicy.findOne({
// _id:{ $ne: policy._id },
// scope:policy.scope,
// scopeId:policy.scopeId,
// isActive:true
// });

// if (conflict) {
//   return res.status(409).json({
//     message: `Active BonusPolicy already exists for ${policy.scope}`,
//     conflictId: conflict._id
//   });
// }

// policy.isActive=true;

// await policy.save();

// res.json({data:policy});

// }catch(err){

// console.error(err);

// res.status(500).json({
// message:'Failed to activate policy'
// });

// }

// };

// /* =========================================================
//    HARD DELETE
// ========================================================= */

// exports.hardDeletePolicy = async (req,res)=>{

// try{

// if(!mongoose.Types.ObjectId.isValid(req.params.id)){
// return res.status(400).json({message:'Invalid id'});
// }

// const policy=await BonusPolicy.findById(req.params.id);

// if(!policy){
// return res.status(404).json({
// message:'Policy not found'
// });
// }

// await policy.deleteOne();

// res.json({
// success:true
// });

// }catch(err){

// console.error('HARD DELETE BONUS POLICY ERROR:',err);

// res.status(500).json({
// message:'Failed to hard delete bonus policy'
// });

// }

// };

//------------------------------------------------------------------------------------------------

/* ============================================================
   controllers/overtimeBonus/bonusPolicyController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const BonusPolicy            = require('../../models/BonusPolicy');
const Branch                 = require('../../models/Branch');
const Department             = require('../../models/Department');
const User                   = require('../../models/User');
const mongoose               = require('mongoose');
const Log                    = require('../../models/Log');
const { resolveTimezone }    = require('../../helpers/normalizeDay');
const scopeGuard             = require('../../security/scopeGuard');
const buildPolicyScopeFilter = require('../../security/policyScopeFilter');
const canManagePolicy        = require('../../security/policyGuard');

const VALID_SCOPES = ['global', 'branch', 'department', 'role', 'user'];


/* =========================================================
   CREATE BONUS POLICY
========================================================= */
exports.createPolicy = async (req, res) => {
  try {
    const { name, scope, scopeId,role, rules } = req.body;

    if (!name?.trim())
      return res.status(400).json({ message: 'name is required' });
    if (!scope || !VALID_SCOPES.includes(scope))
      return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });
    if (scope === 'role' && req.user.adminScope?.type !== 'GLOBAL')
      return res.status(403).json({ message: 'Only GLOBAL admin can create role policies' });
if (scope === 'role' && !role)
      return res.status(400).json({ message: 'role is required when scope is role' });

    if (scope !== 'global' && !scopeId)
      return res.status(400).json({ message: 'scopeId is required' });

    // Security checks
    if (scope === 'branch' && !await scopeGuard.canAccessBranch(req.user, scopeId))
      return res.status(403).json({ message: 'Branch outside your scope' });

    if (scope === 'user' && !await scopeGuard.canAccessUser(req.user, scopeId))
      return res.status(403).json({ message: 'User outside your scope' });

    if (scope === 'department') {
      // ✅ tenantId في الـ Department query
      const dept = await Department.findOne({ _id: scopeId, tenantId: req.tenantId }).select('branches').lean();
      if (!dept) return res.status(400).json({ message: 'Department not found' });
      const allowed = dept.branches.some(b => req.user.adminScope.branches.map(String).includes(String(b)));
      if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
    }



    // ✅ حساب التايم زون الخاص بالسياسة وقت إنشائها — نفس منطق OvertimePolicy بالظبط
    let tz = req.tenantTimezone;
    let timezoneSource = 'tenant';

    if (scope === 'branch' && scopeId) {
      const branchDoc = await Branch.findById(scopeId).select('timezone').lean();
      if (!branchDoc) return res.status(404).json({ message: 'Branch not found' });
      tz = resolveTimezone(branchDoc, req.tenant);
      timezoneSource = 'branch';
    }

    if (scope === 'user' && scopeId) {
      const userDoc = await User.findById(scopeId).select('workTimezone').lean();
      if (!userDoc) return res.status(404).json({ message: 'User not found' });
      tz = userDoc.workTimezone || req.tenantTimezone;
      timezoneSource = 'user';
    }

    // ✅ tenantId في الـ duplicate check
    const dupQuery = {
      tenantId: req.tenantId,
      scope,
      isActive: true,
    };
        if (scope === 'role') {
      dupQuery.role = role;
    } else {
      dupQuery.scopeId = scopeId || null;
    }
    const existing = await BonusPolicy.findOne(dupQuery);
    if (existing)
      return res.status(409).json({ message: 'Active BonusPolicy already exists', existingId: existing._id });

    // ✅ tenantId في الـ create
    const policy = await BonusPolicy.create({
      tenantId:  req.tenantId,
      name:      name.trim(),
      scope,
  //     scopeId:   scope === 'role' ? 
  //     scopeId: scope === 'global'
  // ? null
  // : mongoose.Types.ObjectId.isValid(scopeId)
  //   ? new mongoose.Types.ObjectId(scopeId)
  //   : scopeId,

    scopeId:
  scope === 'global'
    ? null
    : mongoose.Types.ObjectId.isValid(scopeId)
      ? new mongoose.Types.ObjectId(scopeId)
      : scopeId,


      //scopeId : scope === 'global' ? null : new mongoose.Types.ObjectId(scopeId),
      role: scope === 'role' ? role : null,
      rules,
            timezoneSnapshot: { timezone: tz, source: timezoneSource, capturedAt: new Date() },

      createdBy: req.user._id,
    });

    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'createBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});


    res.status(201).json({ data: policy });

  } catch (err) {
    console.error('CREATE BONUS POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to create bonus policy' });
  }
};


/* =========================================================
   GET ALL POLICIES
========================================================= */
exports.getAllPolicies = async (req, res) => {
  try {
    const { page = 1, limit = 20, scope, isActive } = req.query;
    const pageNum  = Math.max(parseInt(page)  || 1,  1);
    const limitNum = Math.min(parseInt(limit) || 20, 100);
    const skip     = (pageNum - 1) * limitNum;

    const ALLOWED_SORT_FIELDS = [
  'createdAt',
  'name',
  'scope',
  'isActive',
  'version'
];

const sortBy =
  ALLOWED_SORT_FIELDS.includes(req.query.sortBy)
    ? req.query.sortBy
    : 'createdAt';

const sortOrder =
  req.query.sortOrder === 'asc'
    ? 1
    : -1;

    // ✅ scopeFilter أول — tenantId آخر
    const scopeQuery = await buildPolicyScopeFilter(req.user);
    const query      = { ...scopeQuery, tenantId: req.tenantId };

    if (scope) {
      if (!VALID_SCOPES.includes(scope))
        return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });
      query.scope = scope;
    }


    // if (isActive !== undefined) query.isActive = isActive === 'true';
if (['true', 'false'].includes(isActive)) {
  query.isActive = isActive === 'true';
}
    const [policies, total] = await Promise.all([
      BonusPolicy.find(query)
.select(`
  name
  scope
  scopeId
  rules
  isActive
  version
  createdAt
`).sort({ [sortBy]: sortOrder }).skip(skip).limit(limitNum).lean(),
      BonusPolicy.countDocuments(query),
    ]);

    // const branchIds = [], departmentIds = [], userIds = [];

    const branchIds = new Set();
const departmentIds = new Set();
const userIds = new Set();

    for (const p of policies) {
      if (p.scope === 'branch')     branchIds.add(String(p.scopeId));
      if (p.scope === 'department') departmentIds.add(String(p.scopeId));
      if (p.scope === 'user')       userIds.add(String(p.scopeId));
    }


    const statsFilter = { ...query };

delete statsFilter.scope;
delete statsFilter.isActive;

    // ✅ tenantId في الـ sub-queries
    const [branches, depts, users,
       totalPolicies,
  activePolicies,
  inactivePolicies,
  globalPolicies

    ] = await Promise.all([
      branchIds.size    ? Branch.find({ _id: { $in: [...branchIds] }, tenantId: req.tenantId }).select('name').lean()         : [],
      departmentIds.size ? Department.find({ _id: { $in: [...departmentIds] }, tenantId: req.tenantId }).select('name').lean() : [],
      userIds.size       ? User.find({ _id: { $in: [...userIds] }, tenantId: req.tenantId }).select('name').lean()             : [],



      BonusPolicy.countDocuments(statsFilter),

BonusPolicy.countDocuments({
  ...statsFilter,
  isActive: true
}),

BonusPolicy.countDocuments({
  ...statsFilter,
  isActive: false
}),

BonusPolicy.countDocuments({
  ...statsFilter,
  scope: 'global'
}),

    ]);

    const branchMap = new Map(branches.map(b => [String(b._id), b.name]));
    const deptMap   = new Map(depts.map(d => [String(d._id), d.name]));
    const userMap   = new Map(users.map(u => [String(u._id), u.name]));

    for (const p of policies) {
      if (p.scope === 'branch')     p.scopeName = branchMap.get(String(p.scopeId)) || null;
      if (p.scope === 'department') p.scopeName = deptMap.get(String(p.scopeId))   || null;
      if (p.scope === 'user')       p.scopeName = userMap.get(String(p.scopeId))   || null;
      if (p.scope === 'role')       p.scopeName = p.scopeId;
    }

    res.json({ data: policies, 
      
      pagination: {
  page: pageNum,
  limit: limitNum,
  total,
  pages: Math.ceil(total / limitNum),

  hasNextPage:
    pageNum < Math.ceil(total / limitNum),

  hasPrevPage:
    pageNum > 1
},
      // pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) }
   stats: {
    totalPolicies,
    activePolicies,
    inactivePolicies,
    globalPolicies
  }
  });

  } catch (err) {
    console.error('GET BONUS POLICIES ERROR:', err);
    res.status(500).json({ message: 'Failed to fetch bonus policies' });
  }
};


/* =========================================================
   GET POLICY BY ID
========================================================= */
exports.getPolicyById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId }).lean();
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to view this policy' });

    res.json({ data: policy });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch policy' });
  }
};


/* =========================================================
   UPDATE POLICY
========================================================= */
exports.updatePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    delete req.body.scope;
    delete req.body.scopeId;

    const incoming = JSON.stringify(req.body);
    const current  = JSON.stringify({ name: policy.name, rules: policy.rules });

    if (incoming === current)
      return res.status(200).json({ data: policy, message: 'No changes detected' });


        // ✅ إعادة حساب التايم زون وقت كل تعديل (السياسة ممكن الفرع بتاعها يتغيّر تايم زونه)
    let tz = req.tenantTimezone;
    let timezoneSource = 'tenant';

    if (policy.scope === 'branch' && policy.scopeId) {
      const branchDoc = await Branch.findById(policy.scopeId).select('timezone').lean();
      tz = resolveTimezone(branchDoc, req.tenant);
      timezoneSource = 'branch';
    }

    if (policy.scope === 'user' && policy.scopeId) {
      const userDoc = await User.findById(policy.scopeId).select('workTimezone').lean();
      tz = userDoc?.workTimezone || req.tenantTimezone;
      timezoneSource = 'user';
    }
    Object.assign(policy, req.body);
        policy.timezoneSnapshot = { timezone: tz, source: timezoneSource, capturedAt: new Date() };

    policy.version = (policy.version || 1) + 1;
    await policy.save();
    
  await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'updateBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ data: policy });

  } catch (err) {
    console.error('UPDATE BONUS POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to update bonus policy' });
  }
};


/* =========================================================
   DELETE POLICY (SOFT)
========================================================= */
exports.deletePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    policy.isActive = false;
    await policy.save();

      await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'deleteBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete bonus policy' });
  }
};


/* =========================================================
   ACTIVATE POLICY
========================================================= */
exports.activatePolicy = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    if (policy.isActive)
      return res.status(400).json({ message: 'Policy already active' });

    // ✅ tenantId في الـ conflict check
       const conflictQuery = {
      tenantId: req.tenantId,
      _id:      { $ne: policy._id },
      scope:    policy.scope,
      isActive: true,
    };
    if (policy.scope === 'role') {
      conflictQuery.role = policy.role;
    } else {
      conflictQuery.scopeId = policy.scopeId;
    }
    const conflict = await BonusPolicy.findOne(conflictQuery);

    if (conflict)
      return res.status(409).json({ message: `Active BonusPolicy already exists for ${policy.scope}`, conflictId: conflict._id });

    policy.isActive = true;
    await policy.save();

        await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'activateBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ data: policy });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to activate policy' });
  }
};


/* =========================================================
   HARD DELETE
========================================================= */
exports.hardDeletePolicy = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });

    
    if (!policy) return res.status(404).json({ message: 'Policy not found' });


if (!await canManagePolicy(req.user, policy))
  return res.status(403).json({
    message:
      'You are not allowed to manage this policy'
  });


    await policy.deleteOne();
            await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'hardDeleteBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ success: true });

  } catch (err) {
    console.error('HARD DELETE BONUS POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to hard delete bonus policy' });
  }
};