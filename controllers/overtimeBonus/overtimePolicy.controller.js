// const OvertimePolicy = require('../../models/OvertimePolicy');
// const Branch = require('../../models/Branch');
// const Department = require('../../models/Department');
// const User = require('../../models/User');
// const mongoose = require('mongoose');
// const scopeGuard = require('../../security/scopeGuard');

// /* ==============================================
//    📜 OvertimePolicy Controller

//    Endpoints:
//    POST   /api/overtime-policies              → createPolicy
//    GET    /api/overtime-policies              → getAllPolicies
//    GET    /api/overtime-policies/:id          → getPolicyById
//    PUT    /api/overtime-policies/:id          → updatePolicy
//    DELETE /api/overtime-policies/:id          → deletePolicy (soft)
//    PATCH  /api/overtime-policies/:id/activate → activatePolicy
// ============================================== */

// const VALID_SCOPES = ['global', 'branch', 'department', 'role', 'user'];

// /* ==============================================
//    🛡️ Helper: Scope Access Check
//    - user   → scopeGuard.canAccessUser
//    - branch → scopeGuard.getScopedBranchIds
//    - department / role → superAdmin فقط
//    - global → كل الـ admins
// ============================================== */
// async function validateScopeAccess(reqUser, scope, scopeId) {

//   const isGlobal =
//     reqUser.role === 'admin' &&
//     reqUser.adminScope?.type === 'GLOBAL';

//   const isBranchAdmin =
//     reqUser.role === 'admin' &&
//     reqUser.adminScope?.type === 'BRANCH';

//   /* ───────── Global Admin ───────── */

//   if (isGlobal) return true;

//   /* ───────── Branch Admin ───────── */

//   if (isBranchAdmin) {

//     // لا يسمح بإنشاء global
//     if (scope === 'global') return false;

//     // لا يسمح بإنشاء role policy
//     if (scope === 'role') return false;

//     // branch policy
//     if (scope === 'branch') {
//       return await scopeGuard.canAccessBranch(reqUser, scopeId);
//     }

//     // user policy
//     if (scope === 'user') {
//       return await scopeGuard.canAccessUser(reqUser, scopeId);
//     }

//     // department policy
//     if (scope === 'department') {

      

//       const dept = await Department.findById(scopeId)
//         .select('branch')
//         .lean();

//       if (!dept) return false;

//       return await scopeGuard.canAccessBranch(reqUser, dept.branch);
//     }

//     return false;
//   }

//   return false;
// }

// /* ==============================================
//    🛡️ Helper: Validate OT Rule
// ============================================== */
// function validateOTRule(rule, fieldName) {
//   if (!rule || typeof rule !== 'object') return null;

//   if (rule.enabled) {
//     if (!['multiplier', 'fixed'].includes(rule.rateType)) {
//       return `${fieldName}.rateType must be 'multiplier' or 'fixed'`;
//     }

//     if (rule.rateType === 'multiplier') {
//       if (typeof rule.multiplier !== 'number' || rule.multiplier < 1) {
//         return `${fieldName}.multiplier must be a number >= 1`;
//       }
//     }

//     if (rule.rateType === 'fixed') {
//       if (typeof rule.fixedRatePerHour !== 'number' || rule.fixedRatePerHour <= 0) {
//         return `${fieldName}.fixedRatePerHour must be > 0 when rateType is 'fixed'`;
//       }
//     }

//     if (
//       rule.minMinutes != null &&
//       rule.maxMinutes != null &&
//       rule.maxMinutes < rule.minMinutes
//     ) {
//       return `${fieldName}.maxMinutes must be >= minMinutes`;
//     }
//   }

//   return null;
// }

// /* ==============================================
//    🛡️ Helper: Validate HH:mm format
// ============================================== */
// function validateTimeFormat(time, fieldName) {
//   if (!time) return null;
//   const regex = /^([01]\d|2[0-3]):([0-5]\d)$/;
//   if (!regex.test(time)) {
//     return `${fieldName} must be in HH:mm format (e.g. "22:00")`;
//   }
//   return null;
// }

// /* ==============================================
//    🛡️ Helper: Validate full rules object
// ============================================== */
// function validateRules(rules) {
//   if (!rules) return null;

//   // beforeShift / afterShiftDay / afterShiftNight → لهم minMinutes/maxMinutes
//   for (const field of ['beforeShift', 'afterShiftDay', 'afterShiftNight']) {
//     if (rules[field]) {
//       const err = validateOTRule(rules[field], `rules.${field}`);
//       if (err) return err;
//     }
//   }

//   // weeklyOff / holiday → لهم maxHours بدل maxMinutes
//   for (const field of ['weeklyOff', 'holiday']) {
//     const rule = rules[field];
//     if (rule?.enabled) {
//       if (!['multiplier', 'fixed'].includes(rule.rateType)) {
//         return `rules.${field}.rateType must be 'multiplier' or 'fixed'`;
//       }
//       if (rule.rateType === 'multiplier' && (typeof rule.multiplier !== 'number' || rule.multiplier < 1)) {
//         return `rules.${field}.multiplier must be >= 1`;
//       }
//       if (rule.rateType === 'fixed' && (!rule.fixedRatePerHour || rule.fixedRatePerHour <= 0)) {
//         return `rules.${field}.fixedRatePerHour must be > 0 when rateType is 'fixed'`;
//       }
//       if (rule.maxHours != null && (typeof rule.maxHours !== 'number' || rule.maxHours <= 0)) {
//         return `rules.${field}.maxHours must be > 0`;
//       }
//     }
//   }

//   return null;
// }

// /* ==============================================
//    ➕ Create Policy
// ============================================== */
// exports.createPolicy = async (req, res) => {
//   try {
//     const { name, scope, scopeId, nightShift, rules, monthlyCap } = req.body;

//     // ── Required ──
//     if (!name?.trim()) {
//       return res.status(400).json({ message: 'name is required' });
//     }

//     if (!scope || !VALID_SCOPES.includes(scope)) {
//       return res.status(400).json({
//         message: `scope is required and must be one of: ${VALID_SCOPES.join(', ')}`
//       });
//     }

//     if (scope !== 'global' && !scopeId?.toString().trim()) {
//       return res.status(400).json({
//         message: `scopeId is required when scope is '${scope}'`
//       });
//     }

//     // scopeId ObjectId check (مش للـ role لأنه string)
//     if (scopeId && scope !== 'role' && !mongoose.Types.ObjectId.isValid(scopeId)) {
//       return res.status(400).json({ message: 'Invalid scopeId' });
//     }

//     // ── Security: scope access ──
//     const canAccess = await validateScopeAccess(req.user, scope, scopeId);
//     if (!canAccess) {
//       return res.status(403).json({ message: 'Scope outside your access' });
//     }

//     // ── nightShift ──
//     if (nightShift) {
//       const startErr = validateTimeFormat(nightShift.startTime, 'nightShift.startTime');
//       const endErr   = validateTimeFormat(nightShift.endTime,   'nightShift.endTime');
//       if (startErr) return res.status(400).json({ message: startErr });
//       if (endErr)   return res.status(400).json({ message: endErr });
//     }

//     // ── Rules ──
//     if (rules) {
//       const rulesErr = validateRules(rules);
//       if (rulesErr) return res.status(400).json({ message: rulesErr });
//     }

//     // ── monthlyCap ──
//     if (monthlyCap?.enabled && monthlyCap?.maxHours != null) {
//       if (typeof monthlyCap.maxHours !== 'number' || monthlyCap.maxHours <= 0) {
//         return res.status(400).json({ message: 'monthlyCap.maxHours must be > 0' });
//       }
//     }

//     // ── Duplicate check ──
//     const existing = await OvertimePolicy.findOne({
//       scope,
//       scopeId: scopeId || null,
//       isActive: true
//     });

//     if (existing) {
//       return res.status(409).json({
//         message: 'An active OvertimePolicy already exists for this scope',
//         existingId: existing._id
//       });
//     }

//     const policy = await OvertimePolicy.create({
//       name:      name.trim(),
//       scope,
//       scopeId:   scopeId || null,
//       nightShift,
//       rules,
//       monthlyCap,
//       createdBy: req.user._id
//     });

//     return res.status(201).json({
//       success: true,
//       message: 'OvertimePolicy created successfully',
//       data:    policy
//     });

//   } catch (err) {
//     console.error('[OvertimePolicy] createPolicy error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };

// /* ==============================================
//    📋 Get All Policies
// ============================================== */
// exports.getAllPolicies = async (req, res) => {
//   try {
//     const { scope, scopeId, isActive, page = 1, limit = 20 } = req.query;

//     // ── Pagination ──
//     // const pageNum  = Math.max(Number(page), 1);
//     const pageNum = Math.max(parseInt(page) || 1, 1);
//     const limitNum = Math.min(Number(limit) || 20, 100);
//     const skip     = (pageNum - 1) * limitNum;

//     // ── Filter ──
//     const filter = {};

//     if (scope) {
//       if (!VALID_SCOPES.includes(scope)) {
//         return res.status(400).json({
//           message: `scope must be one of: ${VALID_SCOPES.join(', ')}`
//         });
//       }
//       filter.scope = scope;
//     }

//     // if (scopeId) {
//     //   if (!mongoose.Types.ObjectId.isValid(scopeId))

//         if (scopeId && scope !== 'role' && !mongoose.Types.ObjectId.isValid(scopeId)) {
//         return res.status(400).json({ message: 'Invalid scopeId' });
//         }
//       filter.scopeId = scopeId;
    

//     if (isActive !== undefined) {
//       filter.isActive = isActive === 'true';
//     }

//     // ── Scope guard: branch admin يشوف policies الفروع بتاعته بس ──
//     const scopedBranchIds = await scopeGuard.getScopedBranchIds?.(req.user);
//     // if (scopedBranchIds && !scopeId) 
//       if (Array.isArray(scopedBranchIds) && scopedBranchIds.length && !scopeId){
//       filter.$or = [
//         { scope: 'global' },
//         { scope: 'branch', scopeId: { $in: scopedBranchIds } }
//       ];
//     }

//     const [policies, total] = await Promise.all([
//       OvertimePolicy.find(filter)
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limitNum)
//         .lean(),
//       OvertimePolicy.countDocuments(filter)
//     ]);

// const branchIds = [];
// const departmentIds = [];
// const userIds = [];

// for (const p of policies) {
//   if (p.scope === 'branch' && p.scopeId) branchIds.push(p.scopeId);
//   if (p.scope === 'department' && p.scopeId) departmentIds.push(p.scopeId);
//   if (p.scope === 'user' && p.scopeId) userIds.push(p.scopeId);
// }

// // Query واحد لكل نوع

// // const [branches, departments, users] = await Promise.all([
// //   Branch.find({ _id: { $in: branchIds } }).select('name').lean(),
// //   Department.find({ _id: { $in: departmentIds } }).select('name').lean(),
// //   User.find({ _id: { $in: userIds } }).select('name').lean()
// // ]);
// const [branches, departments, users] = await Promise.all([
//   branchIds.length ? Branch.find({ _id: { $in: branchIds } }).select('name').lean() : [],
//   departmentIds.length ? Department.find({ _id: { $in: departmentIds } }).select('name').lean() : [],
//   userIds.length ? User.find({ _id: { $in: userIds } }).select('name').lean() : []
// ]);
//     // تحويلهم Map
// const branchMap = new Map(branches.map(b => [String(b._id), b.name]));
// const departmentMap = new Map(departments.map(d => [String(d._id), d.name]));
// const userMap = new Map(users.map(u => [String(u._id), u.name]));


// for (const p of policies) {

//   if (p.scope === 'branch') {
//     p.scopeName = branchMap.get(String(p.scopeId)) || null;
//   }

//   if (p.scope === 'department') {
//     p.scopeName = departmentMap.get(String(p.scopeId)) || null;
//   }

//   if (p.scope === 'user') {
//     p.scopeName = userMap.get(String(p.scopeId)) || null;
//   }

//   if (p.scope === 'role') {
//     p.scopeName = p.scopeId;
//   }

// }
//     return res.status(200).json({
//       success: true,
//       data:    policies,
//       pagination: {
//         total,
//         page:       pageNum,
//         limit:      limitNum,
//         totalPages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('[OvertimePolicy] getAllPolicies error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };

// /* ==============================================
//    🔍 Get Policy By ID
// ============================================== */
// exports.getPolicyById = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const policy = await OvertimePolicy.findById(req.params.id).lean();

//     if (!policy) {
//       return res.status(404).json({ message: 'OvertimePolicy not found' });
//     }

//     // ── Scope check ──
//     const canAccess = await validateScopeAccess(req.user, policy.scope, policy.scopeId);
//     if (!canAccess) {
//       return res.status(403).json({ message: 'Scope outside your access' });
//     }

//     return res.status(200).json({ success: true, data: policy });

//   } catch (err) {
//     console.error('[OvertimePolicy] getPolicyById error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };

// /* ==============================================
//    ✏️ Update Policy
// ============================================== */
// exports.updatePolicy = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ── scope و scopeId readonly ──
//     if (req.body.scope !== undefined || req.body.scopeId !== undefined) {
//       return res.status(400).json({
//         message: 'scope and scopeId cannot be changed after creation'
//       });
//     }

//     const policy = await OvertimePolicy.findById(req.params.id);

//     if (!policy) {
//       return res.status(404).json({ message: 'OvertimePolicy not found' });
//     }

//     // ── Scope check ──
//     const canAccess = await validateScopeAccess(req.user, policy.scope, policy.scopeId);
//     if (!canAccess) {
//       return res.status(403).json({ message: 'Scope outside your access' });
//     }

//     // ── nightShift validation ──
//     if (req.body.nightShift) {
//       const startErr = validateTimeFormat(req.body.nightShift.startTime, 'nightShift.startTime');
//       const endErr   = validateTimeFormat(req.body.nightShift.endTime,   'nightShift.endTime');
//       if (startErr) return res.status(400).json({ message: startErr });
//       if (endErr)   return res.status(400).json({ message: endErr });
//     }

//     // ── Rules validation ──
//     if (req.body.rules) {
//       const rulesErr = validateRules(req.body.rules);
//       if (rulesErr) return res.status(400).json({ message: rulesErr });
//     }

//     // ── monthlyCap validation ──
//     if (req.body.monthlyCap?.enabled && req.body.monthlyCap?.maxHours != null) {
//       if (typeof req.body.monthlyCap.maxHours !== 'number' || req.body.monthlyCap.maxHours <= 0) {
//         return res.status(400).json({ message: 'monthlyCap.maxHours must be > 0' });
//       }
//     }

//     const allowedFields = ['name', 'nightShift', 'rules', 'monthlyCap', 'isActive'];
//     allowedFields.forEach(field => {
//       if (req.body[field] !== undefined) {
//         policy[field] = req.body[field];
//       }
//     });

//     // ✅ bump version للـ audit trail
//     policy.version = (policy.version || 1) + 1;

//     await policy.save();

//     return res.status(200).json({
//       success: true,
//       message: 'OvertimePolicy updated successfully',
//       data:    policy
//     });

//   } catch (err) {
//     console.error('[OvertimePolicy] updatePolicy error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };

// /* ==============================================
//    🗑️ Delete Policy (Soft)
//    isActive = false — الـ policySnapshot في OvertimeEntry تفضل صالحة
// ============================================== */
// exports.deletePolicy = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const policy = await OvertimePolicy.findById(req.params.id);

//     if (!policy) {
//       return res.status(404).json({ message: 'OvertimePolicy not found' });
//     }

//     // ── Scope check ──
//     const canAccess = await validateScopeAccess(req.user, policy.scope, policy.scopeId);
//     if (!canAccess) {
//       return res.status(403).json({ message: 'Scope outside your access' });
//     }

//     if (!policy.isActive) {
//       return res.status(400).json({ message: 'OvertimePolicy is already deactivated' });
//     }

//     policy.isActive = false;
//     await policy.save();

//     return res.status(200).json({
//       success: true,
//       message: 'OvertimePolicy deactivated successfully'
//     });

//   } catch (err) {
//     console.error('[OvertimePolicy] deletePolicy error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };

// /* ==============================================
//    ✅ Activate Policy
// ============================================== */
// exports.activatePolicy = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const policy = await OvertimePolicy.findById(req.params.id);

//     if (!policy) {
//       return res.status(404).json({ message: 'OvertimePolicy not found' });
//     }

//     // ── Scope check ──
//     const canAccess = await validateScopeAccess(req.user, policy.scope, policy.scopeId);
//     if (!canAccess) {
//       return res.status(403).json({ message: 'Scope outside your access' });
//     }

//     if (policy.isActive) {
//       return res.status(400).json({ message: 'OvertimePolicy is already active' });
//     }

//     // ── Conflict check ──
//     const conflict = await OvertimePolicy.findOne({
//       _id:      { $ne: policy._id },
//       scope:    policy.scope,
//       scopeId:  policy.scopeId,
//       isActive: true
//     });

//     if (conflict) {
//       return res.status(409).json({
//         message: 'Another active OvertimePolicy exists for this scope. Deactivate it first.',
//         conflictId: conflict._id
//       });
//     }

//     policy.isActive = true;
//     await policy.save();

//     return res.status(200).json({
//       success: true,
//       message: 'OvertimePolicy activated successfully',
//       data:    policy
//     });

//   } catch (err) {
//     console.error('[OvertimePolicy] activatePolicy error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };

// /* ==============================================
//    💣 Hard Delete
//    ⚠️ SuperAdmin (GLOBAL) فقط
//    بيمسح من الـ DB نهائياً
// ============================================== */
// exports.hardDeletePolicy = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id))
//       return res.status(400).json({ message: 'Invalid id' });

//     const policy = await OvertimePolicy.findById(req.params.id);

//     if (!policy)
//       return res.status(404).json({ message: 'OvertimePolicy not found' });

//     await policy.deleteOne();

//     return res.status(200).json({
//       success: true,
//       message: 'OvertimePolicy permanently deleted'
//     });

//   } catch (err) {
//     console.error('[OvertimePolicy] hardDeletePolicy error:', err);
//     return res.status(500).json({ message: err.message || 'Internal server error' });
//   }
// };



//==================================================================================================


// const OvertimePolicy = require('../../models/OvertimePolicy');
// const Branch = require('../../models/Branch');
// const Department = require('../../models/Department');
// const User = require('../../models/User');
// const mongoose = require('mongoose');

// const scopeGuard = require('../../security/scopeGuard');
// const buildPolicyScopeFilter = require('../../security/policyScopeFilter');
// const canManagePolicy = require('../../security/policyGuard');

// const VALID_SCOPES = ['global','branch','department','role','user'];

// /* =========================================================
//    Helpers
// ========================================================= */

// function validateTimeFormat(time, field){

//   if(!time) return null;

//   const regex=/^([01]\d|2[0-3]):([0-5]\d)$/;

//   if(!regex.test(time)){
//     return `${field} must be in HH:mm format (example: 22:00)`;
//   }

//   return null;
// }

// function validateOTRule(rule, field){

//   if(!rule || typeof rule !== 'object') return null;

//   if(rule.enabled){

//     if(!['multiplier','fixed'].includes(rule.rateType)){
//       return `${field}.rateType must be multiplier or fixed`;
//     }

//     if(rule.rateType==='multiplier'){
//       if(typeof rule.multiplier!=='number' || rule.multiplier<1){
//         return `${field}.multiplier must be >= 1`;
//       }
//     }

//     if(rule.rateType==='fixed'){
//       if(!rule.fixedRatePerHour || rule.fixedRatePerHour<=0){
//         return `${field}.fixedRatePerHour must be > 0`;
//       }
//     }

//     if(rule.minMinutes!=null && rule.maxMinutes!=null){
//       if(rule.maxMinutes < rule.minMinutes){
//         return `${field}.maxMinutes must be >= minMinutes`;
//       }
//     }

//   }

//   return null;
// }

// function validateRules(rules){

//   if(!rules) return null;

//   const minuteRules=['beforeShift','afterShiftDay','afterShiftNight'];

//   for(const r of minuteRules){

//     const err=validateOTRule(rules[r],`rules.${r}`);

//     if(err) return err;

//   }

//   const hourRules=['weeklyOff','holiday'];

//   for(const r of hourRules){

//     const rule=rules[r];

//     if(rule?.enabled){

//       if(!['multiplier','fixed'].includes(rule.rateType)){
//         return `rules.${r}.rateType must be multiplier or fixed`;
//       }

//       if(rule.rateType==='multiplier'){
//         if(typeof rule.multiplier!=='number' || rule.multiplier<1){
//           return `rules.${r}.multiplier must be >= 1`;
//         }
//       }

//       if(rule.rateType==='fixed'){
//         if(!rule.fixedRatePerHour || rule.fixedRatePerHour<=0){
//           return `rules.${r}.fixedRatePerHour must be > 0`;
//         }
//       }

//       if(rule.maxHours!=null && rule.maxHours<=0){
//         return `rules.${r}.maxHours must be > 0`;
//       }

//     }

//   }

//   return null;
// }

// /* =========================================================
//    GET policies
// ========================================================= */

// exports.getAllPolicies = async (req,res)=>{

//   try{

//     const {page=1,limit=20,scope,isActive}=req.query;

//     const pageNum=Math.max(parseInt(page)||1,1);
//     const limitNum=Math.min(parseInt(limit)||20,100);
//     const skip=(pageNum-1)*limitNum;

//     // const query={
//     //   ...buildPolicyScopeFilter(req.user)
//     // };
// const query = await buildPolicyScopeFilter(req.user);
// console.log("QUERY USED:", JSON.stringify(query,null,2));
//     if(scope){

//       if(!VALID_SCOPES.includes(scope)){
//         return res.status(400).json({
//           message:`scope must be one of: ${VALID_SCOPES.join(', ')}`
//         });
//       }

//       query.scope=scope;

//     }

//     if(isActive!==undefined){
//       query.isActive=isActive==='true';
//     }

//     const [policies,total]=await Promise.all([

//       OvertimePolicy.find(query)
//       .sort({createdAt:-1})
//       .skip(skip)
//       .limit(limitNum)
//       .lean(),

//       OvertimePolicy.countDocuments(query)

//     ]);

//     const branchIds=[];
//     const departmentIds=[];
//     const userIds=[];

//     for(const p of policies){

//       if(p.scope==='branch') branchIds.push(p.scopeId);
//       if(p.scope==='department') departmentIds.push(p.scopeId);
//       if(p.scope==='user') userIds.push(p.scopeId);

//     }

//     const [branches,depts,users]=await Promise.all([

//       branchIds.length
//         ? Branch.find({_id:{$in:branchIds}}).select('name').lean()
//         : [],

//       departmentIds.length
//         ? Department.find({_id:{$in:departmentIds}}).select('name').lean()
//         : [],

//       userIds.length
//         ? User.find({_id:{$in:userIds}}).select('name').lean()
//         : []

//     ]);

//     const branchMap=new Map(branches.map(b=>[String(b._id),b.name]));
//     const deptMap=new Map(depts.map(d=>[String(d._id),d.name]));
//     const userMap=new Map(users.map(u=>[String(u._id),u.name]));

//     for(const p of policies){

//       if(p.scope==='branch'){
//         p.scopeName=branchMap.get(String(p.scopeId)) || null;
//       }

//       if(p.scope==='department'){
//         p.scopeName=deptMap.get(String(p.scopeId)) || null;
//       }

//       if(p.scope==='user'){
//         p.scopeName=userMap.get(String(p.scopeId)) || null;
//       }

//       if(p.scope==='role'){
//         p.scopeName=p.scopeId;
//       }

//     }

//     res.json({

//       data:policies,

//       pagination:{
//         page:pageNum,
//         limit:limitNum,
//         total,
//         pages:Math.ceil(total/limitNum)
//       }

//     });

//   }catch(err){

//     console.error('GET OVERTIME POLICIES ERROR:',err);

//     res.status(500).json({
//       message:'Failed to fetch overtime policies'
//     });

//   }

// };

// /* =========================================================
//    GET policy by ID
// ========================================================= */

// exports.getPolicyById = async (req,res)=>{

//   try{

//     if(!mongoose.Types.ObjectId.isValid(req.params.id)){
//       return res.status(400).json({message:'Invalid id'});
//     }

//     const policy=await OvertimePolicy.findById(req.params.id).lean();

//     if(!policy){
//       return res.status(404).json({message:'Policy not found'});
//     }

//     if(!await canManagePolicy(req.user,policy)){
//       return res.status(403).json({
//         message:'You are not allowed to view this policy'
//       });
//     }

//     res.json({data:policy});

//   }catch(err){

//     console.error(err);

//     res.status(500).json({
//       message:'Failed to fetch policy'
//     });

//   }

// };

// /* =========================================================
//    CREATE
// ========================================================= */

// exports.createPolicy = async (req,res)=>{

//   try{

//     const {name,scope,scopeId,nightShift,rules,monthlyCap}=req.body;
// console.log('ADMIN BRANCHES', req.user.adminScope?.branches);
// console.log('REQUEST BRANCH', scopeId);

//     if(!name?.trim()){
//       return res.status(400).json({message:'name is required'});
//     }

//     if(!scope || !VALID_SCOPES.includes(scope)){
//       return res.status(400).json({
//         message:`scope must be one of: ${VALID_SCOPES.join(', ')}`
//       });
//     }
// // منع branch admin من إنشاء role policy
// if (scope === 'role') {
//   if (req.user.adminScope?.type !== 'GLOBAL') {
//     return res.status(403).json({
//       message: 'Only GLOBAL admin can create role policies'
//     });
//   }
// }


//     if(scope!=='global' && !scopeId){
//       return res.status(400).json({message:'scopeId is required'});
//     }

//     /* SECURITY */

//     if(scope==='branch'){
//       if(!await scopeGuard.canAccessBranch(req.user,scopeId)){
//         return res.status(403).json({
//           message:'Branch outside your scope'
//         });
//       }
//     }

//     if(scope==='user'){
//       if(!await scopeGuard.canAccessUser(req.user,scopeId)){
//         return res.status(403).json({
//           message:'User outside your scope'
//         });
//       }
//     }

//     if(scope==='department'){

//       const dept=await Department.findById(scopeId)
//         .select('branch')
//         .lean();


        
//       if(!dept){
//         return res.status(400).json({
//           message:'Department not found'
//         });
//       }

//       if(!await scopeGuard.canAccessBranch(req.user,dept.branch)){
//         return res.status(403).json({
//           message:'Department outside your scope'
//         });
//       }

//     }

//     /* VALIDATION */

//     if(nightShift){

//       const startErr=validateTimeFormat(
//         nightShift.startTime,
//         'nightShift.startTime'
//       );

//       const endErr=validateTimeFormat(
//         nightShift.endTime,
//         'nightShift.endTime'
//       );

//       if(startErr) return res.status(400).json({message:startErr});
//       if(endErr) return res.status(400).json({message:endErr});

//     }

//     const rulesErr=validateRules(rules);

//     if(rulesErr){
//       return res.status(400).json({message:rulesErr});
//     }

//     if(monthlyCap?.enabled){

//       if(!monthlyCap.maxHours || monthlyCap.maxHours<=0){
//         return res.status(400).json({
//           message:'monthlyCap.maxHours must be > 0'
//         });
//       }

//     }

//     const existing=await OvertimePolicy.findOne({
//       scope,
//       scopeId:scopeId || null,
//       isActive:true
//     });

//     if(existing){
//       return res.status(409).json({
//         message:'Active policy already exists',
//         existingId:existing._id
//       });
//     }

//     const policy=await OvertimePolicy.create({

//       name:name.trim(),
//       scope,
//   //     scopeId: scopeId
//   // ? new mongoose.Types.ObjectId(scopeId)
//   // : null,

// scopeId:
//   scope === 'role'
//     ? scopeId
//     : scopeId
//       ? new mongoose.Types.ObjectId(scopeId)
//       : null,

//       nightShift,
//       rules,
//       monthlyCap,
//       createdBy:req.user._id

//     });

//     res.status(201).json({data:policy});

//   }catch(err){

//     console.error('CREATE OVERTIME POLICY ERROR:',err);

//     res.status(500).json({
//       message:'Failed to create overtime policy'
//     });

//   }

// };

// /* =========================================================
//    UPDATE
// ========================================================= */

// // exports.updatePolicy = async (req,res)=>{

// //   try{

// //     const policy=await OvertimePolicy.findById(req.params.id);

// //     if(!policy){
// //       return res.status(404).json({
// //         message:'Policy not found'
// //       });
// //     }

// //     if(!await canManagePolicy(req.user,policy)){
// //       return res.status(403).json({
// //         message:'You are not allowed to manage this policy'
// //       });
// //     }

// //     delete req.body.scope;
// //     delete req.body.scopeId;

// //     const rulesErr=validateRules(req.body.rules);

// //     if(rulesErr){
// //       return res.status(400).json({message:rulesErr});
// //     }

// // نتحقق هل هناك تغيير فعلي
// // const incoming = JSON.stringify(req.body);
// // const current = JSON.stringify({
// //   name: policy.name,
// //   nightShift: policy.nightShift,
// //   rules: policy.rules,
// //   monthlyCap: policy.monthlyCap
// // });

// // if (incoming === current) {
// //   return res.status(200).json({
// //     data: policy,
// //     message: "No changes detected"
// //   });
// // }

// // Object.assign(policy, req.body);

// // policy.version = (policy.version || 1) + 1;

// // await policy.save();

// //     res.json({data:policy});

// //   }catch(err){

// //     console.error('UPDATE OVERTIME POLICY ERROR:',err);

// //     res.status(500).json({
// //       message:'Failed to update overtime policy'
// //     });

// //   }

// // };
// exports.updatePolicy = async (req,res)=>{

//   try{

//     console.log("==== UPDATE POLICY START ====");
//     console.log("USER:", req.user?._id);
//     console.log("ADMIN TYPE:", req.user?.adminScope?.type);
//     console.log("BODY:", req.body);

//     const policy = await OvertimePolicy.findById(req.params.id);

//     console.log("POLICY FOUND:", policy);

//     if(!policy){
//       console.log("POLICY NOT FOUND");
//       return res.status(404).json({
//         message:'Policy not found'
//       });
//     }

//     const allowed = await canManagePolicy(req.user,policy);

//     console.log("CAN MANAGE POLICY:", allowed);

//     if(!allowed){
//       console.log("ACCESS DENIED");
//       return res.status(403).json({
//         message:'You are not allowed to manage this policy'
//       });
//     }

//     delete req.body.scope;
//     delete req.body.scopeId;

//     const rulesErr = validateRules(req.body.rules);

//     console.log("RULE VALIDATION:", rulesErr);

//     if(rulesErr){
//       return res.status(400).json({message:rulesErr});
//     }

//     // نتحقق هل هناك تغيير فعلي
// const incoming = JSON.stringify(req.body);
// const current = JSON.stringify({
//   name: policy.name,
//   nightShift: policy.nightShift,
//   rules: policy.rules,
//   monthlyCap: policy.monthlyCap
// });

// if (incoming === current) {
//   return res.status(200).json({
//     data: policy,
//     message: "No changes detected"
//   });
// }

// Object.assign(policy, req.body);

// policy.version = (policy.version || 1) + 1;

// await policy.save();

//     console.log("POLICY UPDATED SUCCESS");

//     res.json({data:policy});

//   }catch(err){

//     console.error('UPDATE OVERTIME POLICY ERROR:',err);

//     res.status(500).json({
//       message:'Failed to update overtime policy'
//     });

//   }

// };
// /* =========================================================
//    DELETE (soft)
// ========================================================= */

// exports.deletePolicy = async (req,res)=>{

//   try{

//     const policy=await OvertimePolicy.findById(req.params.id);

//     if(!policy){
//       return res.status(404).json({
//         message:'Policy not found'
//       });
//     }

//     if(!await canManagePolicy(req.user,policy)){
//       return res.status(403).json({
//         message:'You are not allowed to manage this policy'
//       });
//     }

//     policy.isActive=false;

//     await policy.save();

//     res.json({success:true});

//   }catch(err){

//     console.error(err);

//     res.status(500).json({
//       message:'Failed to delete overtime policy'
//     });

//   }

// };

// /* =========================================================
//    ACTIVATE
// ========================================================= */

// exports.activatePolicy = async (req,res)=>{

//   try{

//     if(!mongoose.Types.ObjectId.isValid(req.params.id)){
//       return res.status(400).json({message:'Invalid id'});
//     }

//     const policy = await OvertimePolicy.findById(req.params.id);

//     if(!policy){
//       return res.status(404).json({
//         message:'Policy not found'
//       });
//     }

//     if(!await canManagePolicy(req.user,policy)){
//       return res.status(403).json({
//         message:'You are not allowed to manage this policy'
//       });
//     }

//     if(policy.isActive){
//       return res.status(400).json({
//         message:'Policy already active'
//       });
//     }

//     const conflict = await OvertimePolicy.findOne({
//       _id: { $ne: policy._id },
//       scope: policy.scope,
//       scopeId: policy.scopeId,
//       isActive: true
//     });

//     if(conflict){
//       return res.status(409).json({
//         message:'Another active policy exists',
//         conflictId: conflict._id
//       });
//     }

//     policy.isActive = true;

//     await policy.save();

//     res.json({data:policy});

//   }catch(err){

//     console.error(err);

//     res.status(500).json({
//       message:'Failed to activate policy'
//     });

//   }

// };

// /* =========================================================
//    HARD DELETE
// ========================================================= */

// exports.hardDeletePolicy = async (req,res)=>{

//   try{

//     if(!mongoose.Types.ObjectId.isValid(req.params.id)){
//       return res.status(400).json({message:'Invalid id'});
//     }

//     const policy = await OvertimePolicy.findById(req.params.id);

//     if(!policy){
//       return res.status(404).json({
//         message:'Policy not found'
//       });
//     }

//     await policy.deleteOne();

//     res.json({
//       success:true
//     });

//   }catch(err){

//     console.error(err);

//     res.status(500).json({
//       message:'Failed to hard delete policy'
//     });

//   }

// };

//-----------------------------------------------------------------------------------------------------

/* ============================================================
   controllers/overtimeBonus/overtimePolicyController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
  
overtime/night shift -> attendance record timezone |
/**
 * 
 * -The overtime time zone depends on the scope according to the time zone policy and is calculated per record for each attendance record for the entire day.
 * 
 *  -In the case of an employee attending more than one branch on the same day, the overtime for the branch scope and department scope is ignored. 
   ============================================================ */

const OvertimePolicy = require('../../models/OvertimePolicy');
const Branch         = require('../../models/Branch');
const Department     = require('../../models/Department');
const User           = require('../../models/User');
const mongoose       = require('mongoose');
const Log                    = require('../../models/Log');
const scopeGuard             = require('../../security/scopeGuard');
const buildPolicyScopeFilter = require('../../security/policyScopeFilter');
const canManagePolicy        = require('../../security/policyGuard');
const {
  resolveTimezone
} = require('../../helpers/normalizeDay');




const VALID_SCOPES = ['global', 'branch', 'department', 'role', 'user'];

/* =========================================================
   Helpers — pure functions, مش محتاجين تغيير
========================================================= */
function validateTimeFormat(time, field) {
  if (!time) return null;
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(time))
    return `${field} must be in HH:mm format (example: 22:00)`;
  return null;
}

function validateOTRule(rule, field) {
  if (!rule || typeof rule !== 'object') return null;
  if (rule.enabled) {
    if (!['multiplier', 'fixed'].includes(rule.rateType))
      return `${field}.rateType must be multiplier or fixed`;
    if (rule.rateType === 'multiplier' && (typeof rule.multiplier !== 'number' || rule.multiplier < 1))
      return `${field}.multiplier must be >= 1`;
    if (rule.rateType === 'fixed' && (!rule.fixedRatePerHour || rule.fixedRatePerHour <= 0))
      return `${field}.fixedRatePerHour must be > 0`;
    if (rule.minMinutes != null && rule.maxMinutes != null && rule.maxMinutes < rule.minMinutes)
      return `${field}.maxMinutes must be >= minMinutes`;
  }
  return null;
}

function validateRules(rules) {
  if (!rules) return null;
  for (const r of ['beforeShift', 'afterShiftDay', 'afterShiftNight']) {
    const err = validateOTRule(rules[r], `rules.${r}`);
    if (err) return err;
  }
  for (const r of ['weeklyOff', 'holiday']) {
    const rule = rules[r];
    if (rule?.enabled) {
      if (!['multiplier', 'fixed'].includes(rule.rateType)) return `rules.${r}.rateType must be multiplier or fixed`;
      if (rule.rateType === 'multiplier' && (typeof rule.multiplier !== 'number' || rule.multiplier < 1)) return `rules.${r}.multiplier must be >= 1`;
      if (rule.rateType === 'fixed' && (!rule.fixedRatePerHour || rule.fixedRatePerHour <= 0)) return `rules.${r}.fixedRatePerHour must be > 0`;
      if (rule.maxHours != null && rule.maxHours <= 0) return `rules.${r}.maxHours must be > 0`;
    }
  }
  return null;
}


/* =========================================================
   GET ALL POLICIES
========================================================= */
exports.getAllPolicies = async (req, res) => {
  try {
    const { page = 1, limit = 20, scope, isActive } = req.query;
    const pageNum  = Math.max(parseInt(page) || 1, 1);
    const limitNum = Math.min(parseInt(limit) || 20, 100);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ scopeFilter أول — tenantId آخر
    const scopeQuery = await buildPolicyScopeFilter(req.user);
    const query      = { ...scopeQuery, tenantId: req.tenantId };

    // console.log('QUERY USED:', JSON.stringify(query, null, 2));

    if (scope) {
      if (!VALID_SCOPES.includes(scope))
        return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });
      query.scope = scope;
    }


    // if (isActive !== undefined) 
      
      if (['true', 'false'].includes(isActive))query.isActive = isActive === 'true';


      const sortBy = req.query.sortBy || 'createdAt';
const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const [policies, total] = await Promise.all([      
      OvertimePolicy.find(query)
.select(`
  name
  scope
  scopeId
  isActive
  version
  createdAt
  nightShift
  monthlyCap
  timezoneSnapshot
`)
//.sort({ createdAt: -1 })
.sort({ [sortBy]: sortOrder }).skip(skip).limit(limitNum).lean(),
      OvertimePolicy.countDocuments(query),
    ]);

    const [
  totalPolicies,
  activePolicies,
  inactivePolicies,
  globalPolicies
] = await Promise.all([

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery
  }),

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery,
    isActive: true
  }),

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery,
    isActive: false
  }),

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery,
    scope: 'global'
  })
]);
    // const branchIds = [], departmentIds = [], userIds = [];

const branchIds = new Set();
const departmentIds = new Set();
const userIds = new Set();


    for (const p of policies) {
      if (p.scope === 'branch')     
        //branchIds.push(p.scopeId);
      branchIds.add(String(p.scopeId));
      if (p.scope === 'department') 
        
        //departmentIds.push(p.scopeId);
      departmentIds.add(String(p.scopeId))
      if (p.scope === 'user')   
        //    userIds.push(p.scopeId);
      userIds.add(String(p.scopeId))
    }

    // ✅ tenantId في الـ sub-queries
    const [branches, depts, users] = await Promise.all([
      branchIds.size     ? Branch.find({
        // _id: { $in: branchIds }
        _id: { $in: [...branchIds] }
        , tenantId: req.tenantId }).select('name').lean()         : [],
      departmentIds.size ? Department.find({
        // _id: { $in: departmentIds }, 
         _id: { $in: [...departmentIds] },
         tenantId: req.tenantId }).select('name').lean() : [],
      userIds.size       ? User.find({ 
        //_id: { $in: userIds }, 
        _id: { $in: [...userIds] },
        tenantId: req.tenantId }).select('name').lean()             : [],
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

    res.json({ data: policies, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum),
      hasNextPage: pageNum < Math.ceil(total / limitNum),
  hasPrevPage: pageNum > 1 },

  stats: {
    totalPolicies,
    activePolicies,
    inactivePolicies,
    globalPolicies
  }
});

  } catch (err) {
    console.error('GET OVERTIME POLICIES ERROR:', err);
    res.status(500).json({ message: 'Failed to fetch overtime policies' });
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
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId }).select(`
  name
  scope
  scopeId
  rules
  nightShift
  monthlyCap
  timezoneSnapshot
  isActive
  version
  createdAt
`).lean();
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to view this policy' });


    if (policy.scope === 'branch') {

  const branch =
    await Branch.findOne({
      _id: policy.scopeId,
      tenantId: req.tenantId
    })
    .select('name timezone')
    .lean();

    policy.scopeTimezone =
  branch?.timezone || null;

  policy.scopeName =
    branch?.name || null;
}

if (policy.scope === 'department') {

  const dept =
    await Department.findOne({
      _id: policy.scopeId,
      tenantId: req.tenantId
    })
    .select('name')
    .lean();

  policy.scopeName =
    dept?.name || null;
}

if (policy.scope === 'user') {

  const user =
    await User.findOne({
      _id: policy.scopeId,
      tenantId: req.tenantId
    })
    .select('name workTimezone')
    .lean();

  policy.scopeName =
    user?.name || null;
}

if (policy.scope === 'role') {
  policy.scopeName =
    policy.scopeId;
}


    res.json({ data: policy });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch policy' });
  }
};


/* =========================================================
   CREATE
========================================================= */
exports.createPolicy = async (req, res) => {
  try {
    const { name, scope, scopeId, nightShift, rules, monthlyCap } = req.body;


    let tz =
  req.tenantTimezone;

let timezoneSource =
  'tenant';


    // console.log('ADMIN BRANCHES', req.user.adminScope?.branches);
    // console.log('REQUEST BRANCH', scopeId);

    if (!name?.trim())
      return res.status(400).json({ message: 'name is required' });
    if (!scope || !VALID_SCOPES.includes(scope))
      return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });

    if (scope === 'role' && req.user.adminScope?.type !== 'GLOBAL')
      return res.status(403).json({ message: 'Only GLOBAL admin can create role policies' });

    if (scope !== 'global' && !scopeId)
      return res.status(400).json({ message: 'scopeId is required' });

    // Security checks
    if (scope === 'branch' && !await scopeGuard.canAccessBranch(req.user, scopeId))
      return res.status(403).json({ message: 'Branch outside your scope' });

    if (scope === 'user' && !await scopeGuard.canAccessUser(req.user, scopeId))
      return res.status(403).json({ message: 'User outside your scope' });

    if (scope === 'department') {
      // ✅ tenantId في الـ Department query
      const dept = await Department.findOne({ _id: scopeId, tenantId: req.tenantId }).select('branch').lean();
      if (!dept) return res.status(400).json({ message: 'Department not found' });
      if (!await scopeGuard.canAccessBranch(req.user, dept.branch))
        return res.status(403).json({ message: 'Department outside your scope' });
    }


//
if (
  scope === 'branch' &&
  scopeId
) {

  const branchDoc =
    await Branch.findById(scopeId)
      .select('timezone')
      .lean();

  if (!branchDoc) {
    return res.status(404).json({
      message: 'Branch not found'
    });
  }

  tz = resolveTimezone(
    branchDoc,
    req.tenant
  );

  timezoneSource =
    'branch';
}

if (
  scope === 'user' &&
  scopeId
) {

  const userDoc =
    await User.findById(scopeId)
      .select('workTimezone')
      .lean();

  if (!userDoc) {
    return res.status(404).json({
      message: 'User not found'
    });
  }

  tz =
    userDoc.workTimezone ||
    req.tenantTimezone;

  timezoneSource =
    'user';
}

    // Validation
    if (nightShift) {
      const startErr = validateTimeFormat(nightShift.startTime, 'nightShift.startTime');
      const endErr   = validateTimeFormat(nightShift.endTime,   'nightShift.endTime');
      if (startErr) return res.status(400).json({ message: startErr });
      if (endErr)   return res.status(400).json({ message: endErr });
    }

    const rulesErr = validateRules(rules);
    if (rulesErr) return res.status(400).json({ message: rulesErr });

    if (monthlyCap?.enabled && (!monthlyCap.maxHours || monthlyCap.maxHours <= 0))
      return res.status(400).json({ message: 'monthlyCap.maxHours must be > 0' });

    // ✅ tenantId في الـ duplicate check
    const existing = await OvertimePolicy.findOne({
      tenantId: req.tenantId,
      scope,
      scopeId:  scopeId || null,
      isActive: true,
    });
    if (existing)
      return res.status(409).json({ message: 'Active policy already exists', existingId: existing._id });

    // ✅ tenantId في الـ create
    const policy = await OvertimePolicy.create({
      tenantId:  req.tenantId,
      name:      name.trim(),
      scope,
      scopeId: scope === 'role'
  ? scopeId
  : scopeId
    ? mongoose.Types.ObjectId.isValid(scopeId)
      ? new mongoose.Types.ObjectId(scopeId)
      : scopeId
    : null,
      nightShift, rules, monthlyCap,

      timezoneSnapshot: {
  timezone: tz,
  source: timezoneSource,
  capturedAt: new Date()
},

      createdBy: req.user._id,
    });


    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'createOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.status(201).json({ data: policy });

  } catch (err) {
    console.error('CREATE OVERTIME POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to create overtime policy' });
  }
};


/* =========================================================
   UPDATE
========================================================= */
exports.updatePolicy = async (req, res) => {
  try {


    // console.log('==== UPDATE POLICY START ====');
    // console.log('USER:', req.user?._id);
    // console.log('ADMIN TYPE:', req.user?.adminScope?.type);
    // console.log('BODY:', req.body);

    // ✅ tenantId في الـ findOne
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });

    // console.log('POLICY FOUND:', policy);

    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    const allowed = await canManagePolicy(req.user, policy);

    // console.log('CAN MANAGE POLICY:', allowed);

    if (!allowed) return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    // delete req.body.scope;
    // delete req.body.scopeId;

    const rulesErr = validateRules(req.body.rules);

    // console.log('RULE VALIDATION:', rulesErr);

    if (rulesErr) return res.status(400).json({ message: rulesErr });

    const incoming = JSON.stringify(req.body);
    const current  = JSON.stringify({ name: policy.name, nightShift: policy.nightShift, rules: policy.rules, monthlyCap: policy.monthlyCap });

    if (incoming === current)
      return res.status(200).json({ data: policy, message: 'No changes detected' });
//

let tz =
  req.tenantTimezone;

let timezoneSource =
  'tenant';

if (
  policy.scope === 'branch' &&
  policy.scopeId
) {

  const branchDoc =
    await Branch.findById(policy.scopeId)
      .select('timezone')
      .lean();

  tz = resolveTimezone(
    branchDoc,
    req.tenant
  );

  timezoneSource =
    'branch';
}

if (
  policy.scope === 'user' &&
  policy.scopeId
) {

  const userDoc =
    await User.findById(policy.scopeId)
      .select('workTimezone')
      .lean();

  tz =
    userDoc?.workTimezone ||
    req.tenantTimezone;

  timezoneSource =
    'user';
}

    Object.assign(policy, req.body);

//


policy.timezoneSnapshot = {
  timezone: tz,
  source: timezoneSource,
  capturedAt: new Date()
};


    // policy.version = (policy.version || 1) + 1;
    await policy.save();

    // console.log('POLICY UPDATED SUCCESS');

    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'updateOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});
    res.json({ data: policy });

  } catch (err) {
    console.error('UPDATE OVERTIME POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to update overtime policy' });
  }
};


/* =========================================================
   DELETE (soft)
========================================================= */
exports.deletePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    policy.isActive = false;
    await policy.save();
    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'softDeleteOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});
    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete overtime policy' });
  }
};


/* =========================================================
   ACTIVATE
========================================================= */
exports.activatePolicy = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    if (policy.isActive)
      return res.status(400).json({ message: 'Policy already active' });

    // ✅ tenantId في الـ conflict check
    // const conflict = await OvertimePolicy.findOne({
    //   tenantId: req.tenantId,
    //   _id:      { $ne: policy._id },
    //   scope:    policy.scope,
    //   scopeId:  policy.scopeId,
    //   isActive: true,
    // });

    
    const conflictQuery = {
  tenantId: req.tenantId,
  _id: { $ne: policy._id },
  scope: policy.scope,
  isActive: true,
};

if (policy.scope !== 'global') {
  conflictQuery.scopeId = policy.scopeId;
}

const conflict = await OvertimePolicy.findOne(conflictQuery);

    if (conflict)
      return res.status(409).json({ message: 'Another active policy exists', conflictId: conflict._id });

    policy.isActive = true;
    await policy.save();

    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'activateOvertimePolicy',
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
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    await policy.deleteOne();
    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action:'hardDeleteOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});
    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to hard delete policy' });
  }
};