// //Add Holiday (Admin)
// const mongoose = require('mongoose');

// const Holiday = require('../models/Holiday');
// const Branch = require('../models/Branch');  
// const User = require('../models/User');
// const { checkHolidayOverlap } = require('../helpers/holidayOverlap');
// const HolidayPlan = require('../models/HolidayPlan');
// const normalizeDay = require('../helpers/normalizeDay');
// const isPastHoliday = require('../helpers/isPastHoliday');

// const authorizeScopedResource = require('../security/authorizeScopedResource')
// const enforceAdminScopeForCreation = require('../security/enforceAdminScopeForCreation');
// const buildAdminScopeQuery = require('../security/buildAdminScopeQuery');


// exports.createHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { planName, year, holidays } = req.body;

//     if (!planName || !Array.isArray(holidays) || !holidays.length) {
//       throw new Error('Plan name and holidays are required');
//     }

//     // 1️⃣ Create plan
//     const [plan] = await HolidayPlan.create([{
//       name: planName,
//       year,
//       createdBy: req.user._id
//       // req.user.id
//     }], { session });

//     // 2️⃣ Validate & prepare holidays
//     const docs = [];

//     for (const h of holidays) {
//         await enforceAdminScopeForCreation(req.user, h);

//     const start = normalizeDay(h.startDate);
// const end = normalizeDay(h.endDate || h.startDate);


//       if (end < start) {
//         throw new Error(`Invalid date range: ${h.name}`);
//       }

//       const overlap = await checkHolidayOverlap({
//         startDate: start,
//         endDate: end,
//         scope: h.scope,
//         branch: h.branch,
//         user: h.user,
//           context: 'plan',
//   mode: 'create'
//       });

//       if (overlap) {
//         throw new Error(`Overlap detected: ${h.name}`);
  

//       }
// let branchToSave = null;

// if (h.scope === 'user') {

//   const userDoc = await User.findById(h.user)
//     .select('branches')
//     .lean();

//   if (!userDoc || !userDoc.branches?.length) {
//     throw new Error(`User has no branch: ${h.name}`);
//   }

//   // branchToSave = userDoc.branches[0];
//   const adminBranches = req.user.adminScope.branches.map(String);

// branchToSave = userDoc.branches.find(b =>
//   adminBranches.includes(String(b))
// );

// if (!branchToSave) {
//   throw new Error("User is outside your branch scope");
// }

// }

//     docs.push({
//   name: h.name,
//   startDate: start,
//   endDate: end,
//   totalDays: calcDays(start, end),
//   scope: h.scope || 'global',

//   branch:
//     h.scope === 'branch'
//       ? h.branch
//       : h.scope === 'user'
//         ? branchToSave
//         : null,

//   user: h.scope === 'user' ? h.user : null,

//   status: 'draft',
//   plan: plan._id,
//   createdBy:req.user._id
//   //  req.user.id
// });

//     }

//     // 3️⃣ Insert all holidays
//     await Holiday.insertMany(docs, { session });

//     await session.commitTransaction();
//     session.endSession();

//     res.json({
//       success: true,
//       planId: plan._id,
//       count: docs.length
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     res.status(400).json({
//       message: err.message
//     });
//   }
// };

// exports.updateHolidayPlan = async (req, res) => {
//   const { id } = req.params;
//   const { name, year } = req.body;

//   const plan = await HolidayPlan.findById(id);
//   if (!plan) {
//     return res.status(404).json({ message: 'Plan not found' });
//   }

// if (!await authorizeScopedResource(req.user, plan)) {
//   return res.status(403).json({
//     message: 'Not allowed to manage this plan'
//   });
// }

//   if (plan.status !== 'draft') {
//     return res.status(400).json({
//       message: 'Only draft plans can be edited'
//     });
//   }

//   if (name) plan.name = name;
//   if (year) plan.year = year;

//   await plan.save();

//   res.json({ message: 'Plan updated', plan });
// };

// exports.addHolidayToPlan = async (req, res) => {
//   const { planId } = req.params;
//   const { name, startDate, endDate, scope, branch, user } = req.body;

//   const plan = await HolidayPlan.findById(planId);
//   if (!plan) return res.status(404).json({ message: 'Plan not found' });

//   if (plan.status !== 'draft') {
//     return res.status(400).json({
//       message: 'Cannot add holidays to active plan'
//     });
//   }
// if (scope === 'branch' && !branch) {
//   return res.status(400).json({ message: 'Branch is required' });
// }

// if (scope === 'user' && !user) {
//   return res.status(400).json({ message: 'User is required' });
// }

 
// const start = normalizeDay(startDate);
// const end   = normalizeDay(endDate || startDate);

//   if (end < start) {
//     return res.status(400).json({ message: 'Invalid date range' });
//   }

//   const overlap = await checkHolidayOverlap({
//     startDate: start,
//     endDate: end,
//     scope,
//     branch,
//     user,
//       context: 'plan',
//   mode: 'create'
//   });

//   if (overlap) {
//     return res.status(409).json({
//        code: 'HOLIDAY_OVERLAP',
//       message: 'Holiday overlaps with existing ones'
//     });
//   }

//   const holiday = await Holiday.create({
//     name,
//     startDate: start,
//     endDate: end,
//     totalDays: calcDays(start, end),
//     scope,
//     branch: scope !== 'global' ? branch : null,
//     user: scope === 'user' ? user : null,
//     plan: plan._id,
//     status: 'draft',
//     createdBy:req.user._id
//     // req.user.id
//   });

//   res.status(201).json({ holiday });
// };

// exports.activateHolidayPlan = async (req, res) => {
//   const plan = await HolidayPlan.findById(req.params.id);
//   if (!plan) return res.status(404).json({ message: 'Plan not found' });

//   if (plan.status !== 'draft') {
//     return res.status(400).json({ message: 'Plan already active or archived' });
//   }
// const count = await Holiday.countDocuments({
//   plan: plan._id,
//   status: 'draft',
//   endDate: { $gte: new Date() }
// });


// if (count === 0) {
//   return res.status(400).json({
//     message: 'Cannot activate empty plan'
//   });
// }

//   plan.status = 'active';


//   await plan.save();

//   await Holiday.updateMany(
//     { plan: plan._id, status: 'draft' },
//     {
//       status: 'active',
//       activatedBy: req.user._id,
//       // req.user.id,
//       activatedAt: new Date()
//     }
//   );

//   require('../helpers/holidaysCache').clear();

//   res.json({ message: 'Plan activated', plan });
// };

// exports.deleteHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { id } = req.params;

//     const plan = await HolidayPlan.findById(id).session(session);
//     if (!plan) {
//       return res.status(404).json({ message: 'Plan not found' });
//     }

//     if (plan.status !== 'draft') {
//       return res.status(400).json({
//         message: 'Only draft plans can be deleted'
//       });
//     }

//     // 🔎 تأكد إن كل الإجازات Draft
//     const nonDraftCount = await Holiday.countDocuments({
//       plan: id,
//       status: { $ne: 'draft' }
//     }).session(session);

//     if (nonDraftCount > 0) {
//       return res.status(400).json({
//         message: 'Plan contains active or archived holidays'
//       });
//     }

//     // 🗑️ Delete holidays first
//     await Holiday.deleteMany({ plan: id }).session(session);

//     // 🗑️ Delete plan
//     await plan.deleteOne({ session });

//     await session.commitTransaction();
//     session.endSession();

//     res.json({
//       message: 'Holiday plan deleted successfully',
//       planId: id
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     res.status(500).json({
//       message: 'Failed to delete holiday plan',
//       error: err.message
//     });
//   }
// };


// const syncHolidayPlanStatus = async (planId, session = null) => {
//   const baseQuery = { plan: planId };

//   const [activeCount, futureCount] = await Promise.all([
//     Holiday.countDocuments({ ...baseQuery, status: 'active' }).session(session),
//     Holiday.countDocuments({
//       ...baseQuery,
//       endDate: { $gte: new Date() }
//     }).session(session)
//   ]);

//   let status = 'archived';

//   if (activeCount > 0) {
//     status = 'active';
//   }

//   await HolidayPlan.findByIdAndUpdate(
//     planId,
//     { status },
//     { session }
//   );
// };


// exports.cancelHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { id } = req.params;
//     const { cancelFrom } = req.body;

//     const plan = await HolidayPlan.findById(id).session(session);
//     if (!plan) {
//       return res.status(404).json({ message: 'Plan not found' });
//     }

//     if (plan.status !== 'active') {
//       return res.status(400).json({
//         message: 'Only active plans can be cancelled'
//       });
//     }

//    const from = normalizeDay(cancelFrom || new Date());

//     // كل الإجازات النشطة في الخطة
//     const holidays = await Holiday.find({
//       plan: plan._id,
//       status: 'active'
//     }).session(session);

//     for (const h of holidays) {
//       // قبل الإجازة → سيبها
//       if (from > h.endDate) continue;

//       // بعد الإجازة → archive
//       if (from <= h.startDate) {
//         h.status = 'archived';
//         await h.save({ session });
//         continue;
//       }

//       // في نص الإجازة
//       h.status = 'cancelled';
//       h.cancelFrom = from;
//       h.cancelledAt = new Date();
//       h.cancelledBy = req.user._id;
//       //req.user.id;
//       await h.save({ session });
//     }

//     await syncHolidayPlanStatus(plan._id, session);


//     await session.commitTransaction();
//     session.endSession();

//     require('../helpers/holidaysCache').clear();

//     res.json({
//       message: 'Holiday plan cancelled successfully',
//       planId: id
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     res.status(500).json({
//       message: 'Failed to cancel holiday plan',
//       error: err.message
//     });
//   }
// };

// exports.getHolidayPlans = async (req, res) => {
//   try {
//     const {
//       year,
//       status,
//       page = 1,
//       limit = 10
//     } = req.query;

//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     const query = {};

//     if (year) query.year = Number(year);
//     if (status) query.status = status;

//     const [plans, total] = await Promise.all([
//       HolidayPlan.find(query)
//         .populate('createdBy', 'name')
//         .sort({ year: -1, createdAt: -1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       HolidayPlan.countDocuments(query)
//     ]);

//     res.json({
//       plans,
//       pagination: {
//         page: pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });
//   } catch (err) {
//     res.status(500).json({
//       message: 'Failed to fetch holiday plans',
//       error: err.message
//     });
//   }
// };

// exports.getPlanHolidays = async (req, res) => {
//   try {
//     const { planId } = req.params;
//     const { page = 1, limit = 20 } = req.query;

//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     const [holidays, total] = await Promise.all([
//       // Holiday.find({ plan: planId })
//       Holiday.find({
//   plan: planId,
//   ...buildAdminScopeQuery(req.user)
// })

//         .populate('branch', 'name')
//         .populate('user', 'name email')
//         .sort({ startDate: 1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       Holiday.countDocuments({ plan: planId })
//     ]);

//     res.json({
//       holidays,
//       pagination: {
//         page: pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });
//   } catch (err) {
//     res.status(500).json({
//       message: 'Failed to fetch plan holidays',
//       error: err.message
//     });
//   }
// };



// exports.createHoliday = async (req, res) => {
//   try {

//     const { name, startDate, endDate, scope = 'global', branch, user } = req.body;

//     /* =========================
//    🔒 Admin Scope Validation
// ========================= */

// await enforceAdminScopeForCreation(req.user, {
//   scope,
//   branch,
//   user
// });

//     if (!name || !startDate) {
//       return res.status(400).json({ message: 'Name and startDate are required' });
//     }

//     const start = normalizeDay(startDate);
//     const end   = normalizeDay(endDate || startDate);
//     const today = normalizeDay(new Date());

//     // 🔒 منع إنشاء holiday في الماضي
//     if (end < today) {
//       return res.status(400).json({ message: 'Cannot create a holiday in the past' });
//     }

//     if (end < start) {
//       return res.status(400).json({ message: 'Invalid date range' });
//     }

//     const hasOverlap = await checkHolidayOverlap({
//       startDate: start,
//       endDate: end,
//       scope,
//       branch,
//       user,
//       context: 'single',
//       mode: 'create'
//     });

//     if (hasOverlap) {
//       return res.status(409).json({
//         code: 'HOLIDAY_OVERLAP',
//         message: 'Holiday overlaps with an existing one'
//       });
//     }

//     if (scope === 'branch' && !branch) {
//       return res.status(400).json({ message: 'Branch is required' });
//     }

//     if (scope === 'user' && !user) {
//       return res.status(400).json({ message: 'User is required' });
//     }

//     const totalDays = calcDays(start, end);

//     let branchToSave = null;

//     if (scope === 'user') {
//       const userDoc = await User.findById(user)
//         .select('branches')
//         .lean();

//       if (!userDoc || !userDoc.branches?.length) {
//         return res.status(400).json({
//           message: 'User has no branch assigned'
//         });
//       }

//       // branchToSave = userDoc.branches[0];
//       const adminBranches = req.user.adminScope.branches.map(String);

// branchToSave = userDoc.branches.find(b =>
//   adminBranches.includes(String(b))
// );

// if (!branchToSave) {
//   throw new Error("User is outside your branch scope");
// }
//     }

//     const holiday = await Holiday.create({
//       name,
//       startDate: start,
//       endDate: end,
//       totalDays,
//       scope,
//       branch:
//         scope === 'branch'
//           ? branch
//           : scope === 'user'
//             ? branchToSave
//             : null,
//       user: scope === 'user' ? user : null,
//       status: 'draft',
//       createdBy: req.user._id
//     });

//     res.status(201).json({ holiday });

//   } catch (err) {
//     console.error('Create holiday error:', err);
//     res.status(500).json({ message: 'Failed to create holiday' });
//   }
// };

// //Get Holidays (للإدارة + الفرونت)

// /* =========================
//    📋 Get Holidays with Pagination
// ========================= */

// exports.getHolidays = async (req, res) => {
//   try {

//     const { year, branch, user, scope, status, page = 1, limit = 20 } = req.query;

//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     // 🔥 SECURITY FIRST
//     const query = buildAdminScopeQuery(req.user);

//     // ===== Filters =====

//     if (year) {
//       const start = new Date(year, 0, 1);
//       const end = new Date(year, 11, 31, 23, 59, 59);

//       query.startDate = { $lte: end };
//       query.endDate = { $gte: start };
//     }

//     if (scope) query.scope = scope;
//     if (status) query.status = status;

//     // ⚠️ مهم جدا
//     // لازم نتاكد ان الفرع المطلوب أصلا مسموح للادمن

//     if (branch) {

//       // لو مش GLOBAL
//       if (req.user.adminScope?.type !== 'GLOBAL') {

//         const allowed = req.user.adminScope.branches.map(String);

//         if (!allowed.includes(branch)) {
//           return res.status(403).json({
//             message: 'Not allowed to access this branch'
//           });
//         }
//       }

//       query.branch = branch;
//     }

//     if (user) {
//       query.user = user;
//     }

//     const [holidays, total] = await Promise.all([
//       Holiday.find(query)
//         .populate('branch', 'name')
//         .populate('user', 'name email')
//         .populate('createdBy', 'name')
//         .sort({ startDate: 1, _id: 1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),

//       Holiday.countDocuments(query)
//     ]);

//     res.json({
//       holidays,
//       pagination: {
//         page: pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     res.status(500).json({
//       message: 'Failed to fetch holidays',
//       error: err.message
//     });
//   }
// };


// /* =========================
//    ✏️ Update Holiday
// ========================= */

// exports.updateHoliday = async (req, res) => {

//   // 🔒 منع تعديل الـ scope نهائيًا
//   if (
//     'scope' in req.body ||
//     'branch' in req.body ||
//     'user' in req.body
//   ) {
//     return res.status(400).json({
//       message: 'Scope / branch / user cannot be changed after creation'
//     });
//   }

//   const { id } = req.params;
//   const { name, startDate, endDate } = req.body;

//   const holiday = await Holiday.findById(id);


//   if (!holiday) {
//     return res.status(404).json({ message: 'Holiday not found' });
//   }
//  // 🔒 منع التعديل على holidays قديمة
//   if (isPastHoliday(holiday)) {
//     return res.status(400).json({ message: 'Cannot update a past holiday' });
//   }
  
//     if (!await authorizeScopedResource(req.user, holiday)) {
//   return res.status(403).json({
//     message: 'Not allowed to manage this holiday'
//   });
// }

//   const newStart = normalizeDay(startDate ?? holiday.startDate);
// const newEnd   = normalizeDay(endDate   ?? holiday.endDate);


//   if (newEnd < newStart) {
//     return res.status(400).json({
//       message: 'End date must be after or equal start date'
//     });
//   }

//   const hasOverlap = await checkHolidayOverlap({
//     startDate: newStart,
//     endDate: newEnd,
//     scope: holiday.scope,
//     branch: holiday.branch,
//     user: holiday.user,
//     excludeId: holiday._id,
//     context: holiday.plan ? 'plan' : 'single',
//     mode: 'update'
//   });

  
//   if (hasOverlap) {
//     return res.status(409).json({
//        code: 'HOLIDAY_OVERLAP',
//       message: 'Updated dates overlap with another holiday'
//     });
//   }

//   holiday.name = name ?? holiday.name;
//   holiday.startDate = newStart;
//   holiday.endDate = newEnd;
//   holiday.totalDays = calcDays(newStart, newEnd);

//   await holiday.save();

//   res.json({ message: 'Holiday updated', holiday });
// };



// /* =========================
//    🗑️ Delete Holiday (Improved)
// ========================= */



// exports.deleteHoliday = async (req, res) => {
//   const holiday = await Holiday.findById(req.params.id);

  
//   if (!holiday) return res.status(404).json({ message: 'Not found' });

//  // 🔒 منع الحذف على holidays قديمة
//   if (isPastHoliday(holiday)) {
//     return res.status(400).json({ message: 'Cannot delete a past holiday' });
//   }


//   if (!await authorizeScopedResource(req.user, holiday)) {
//   return res.status(403).json({
//     message: 'Not allowed to manage this holiday'
//   });
// }

//   if (holiday.status !== 'draft') {
//     return res.status(400).json({ message: 'Only draft can be deleted' });
//   }

//   await holiday.deleteOne();
//   res.json({ message: 'Draft deleted' });
// };

// exports.cancelHoliday = async (req, res) => {
//   const { cancelFrom } = req.body;
//   const holiday = await Holiday.findById(req.params.id);

//    if (!holiday) {
//     return res.status(404).json({ message: 'Not found' });
//   }
//   // 🔒 منع الكنسل على holidays خلصت
//   if (isPastHoliday(holiday)) {
//     return res.status(400).json({ message: 'Cannot cancel a past holiday' });
//   }

//   if (!await authorizeScopedResource(req.user, holiday)) {
//   return res.status(403).json({
//     message: 'Not allowed to manage this holiday'
//   });
// }
 

//   if (holiday.status !== 'active') {
//     return res.status(400).json({ message: 'Only active holidays can be cancelled' });
//   }

//  const from = normalizeDay(cancelFrom || new Date());


//   // ❌ مينفعش نلغي قبل بداية الإجازة
//   if (from < holiday.startDate) {
//     return res.status(400).json({ message: 'Cancel date before holiday start' });
//   }

//   // لو cancelFrom بعد النهاية → archive مباشر
//   if (from > holiday.endDate) {
//     holiday.status = 'archived';
//   } else {
//     holiday.cancelFrom = from;
//     holiday.status = 'cancelled';
//   }

//   holiday.cancelledBy = req.user._id;
//   // req.user.id;
//   holiday.cancelledAt = new Date();

//   await holiday.save();

  
//   if (holiday.plan) {
//   await syncHolidayPlanStatus(holiday.plan);
// }

//   require('../helpers/holidaysCache').clear();

//   res.json({ message: 'Holiday cancelled', holiday });
// };


// exports.activateHoliday = async (req, res) => {
//   const holiday = await Holiday.findById(req.params.id);

//     if (!holiday) return res.status(404).json({ message: 'Not found' });

//  // 🔒 منع التفعيل على holidays قديمة
//   if (isPastHoliday(holiday)) {
//     return res.status(400).json({ message: 'Cannot activate a past holiday' });
//   }
//   if (!await authorizeScopedResource(req.user, holiday)) {
//   return res.status(403).json({
//     message: 'Not allowed to manage this holiday'
//   });
// }  



//   if (holiday.status !== 'draft') {
//     return res.status(400).json({ message: 'Only draft can be activated' });
//   }

//   holiday.status = 'active';
//   holiday.activatedBy = req.user._id
//   // req.user.id;
//   holiday.activatedAt = new Date();

//   await holiday.save();
//   require('../helpers/holidaysCache').clear();

//   res.json({ message: 'Holiday activated', holiday });
// };


// exports.bulkCreateHolidays = async (req, res) => {
//   try {
//     const { holidays } = req.body;

//     if (!Array.isArray(holidays) || !holidays.length) {
//       return res.status(400).json({ message: 'Holidays array is required' });
//     }

//     // ✅ Whitelist الـ fields بس
//     const created = await Holiday.insertMany(
//       holidays.map(h => ({
//         name: h.name,
//         startDate: h.startDate,
//         endDate: h.endDate,
//         scope: h.scope || 'global',
//         branch: h.branch || null,
//         user: h.user || null,
//         status: 'draft',        // ✅ دايماً draft مش بياخدها من الـ body
//         createdBy: req.user._id // ✅ دايماً من الـ token
//       })),
//       { ordered: false }
//     );

//     res.status(201).json({
//       message: `${created.length} holidays created`,
//       holidays: created
//     });
//   } catch (err) {
//     res.status(500).json({ message: 'Failed to create holidays' }); // ✅ مش err.message
//   }
// };


// // exports.bulkCreateHolidays = async (req, res) => {


// //   try {
// //     const { holidays } = req.body; // array of holiday objects
    
// //      if (!Array.isArray(holidays) || !holidays.length) {
// //       return res.status(400).json({ message: 'Holidays array is required' });
// //     }


// //     const created = await Holiday.insertMany(
// //       holidays.map(h => ({
// //         ...h,
// //         createdBy:req.user._id
// //         //  req.user.id
// //       })),
// //       { ordered: false } // continue on duplicate errors
// //     );

// //     res.status(201).json({ 
// //       message: `${created.length} holidays created`,
// //       holidays: created 
// //     });
// //   } catch (err) {
// //     res.status(500).json({ message: err.message });
// //   }
// // };


// //======================================
// //helper to calculate total days of a holiday (inclusive)
// const calcDays = (start, end) => {
//   const s = new Date(start);
//   const e = new Date(end);
//   s.setHours(0,0,0,0);
//   e.setHours(0,0,0,0);

//   return Math.floor((e - s) / (1000 * 60 * 60 * 24)) + 1;
// };


//--------------------------------------------------------------------





































// /* ============================================================
//    controllers/holidayController.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const mongoose    = require('mongoose');
// const Holiday     = require('../models/Holiday');
// const Branch      = require('../models/Branch');
// const User        = require('../models/User');
// const HolidayPlan = require('../models/HolidayPlan');

// const { checkHolidayOverlap }          = require('../helpers/holidayOverlap');
// const { normalizeDay, resolveTimezone } = require('../helpers/normalizeDay');

// const isPastHoliday                    = require('../helpers/isPastHoliday');
// const authorizeScopedResource          = require('../security/authorizeScopedResource');
// const enforceAdminScopeForCreation     = require('../security/enforceAdminScopeForCreation');
// const buildAdminScopeQuery             = require('../security/buildAdminScopeQuery');

// // ─────────────────────────────────────────────────────────────
// // Helper
// // ─────────────────────────────────────────────────────────────
// const calcDays = (start, end) => {
//   const s = new Date(start); s.setHours(0, 0, 0, 0);
//   const e = new Date(end);   e.setHours(0, 0, 0, 0);
//   return Math.floor((e - s) / (1000 * 60 * 60 * 24)) + 1;
// };

// // ✅ syncHolidayPlanStatus — بـ tenantId
// const syncHolidayPlanStatus = async (planId, tenantId, session = null) => {
//   const baseQuery = { tenantId, plan: planId };

//   const [activeCount] = await Promise.all([
//     Holiday.countDocuments({ ...baseQuery, status: 'active' }).session(session),
//   ]);

//   const status = activeCount > 0 ? 'active' : 'archived';

//   await HolidayPlan.findOneAndUpdate(
//     { _id: planId, tenantId },
//     { status },
//     { session }
//   );
// };


// /* ============================================================
//    CREATE HOLIDAY PLAN
//    ============================================================ */
// exports.createHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { planName, year, holidays } = req.body;

//     if (!planName || !Array.isArray(holidays) || !holidays.length)
//       throw new Error('Plan name and holidays are required');

//     // ✅ tenantId في الـ HolidayPlan.create
//     const [plan] = await HolidayPlan.create([{
//       tenantId:  req.tenantId,
//       name:      planName,
//       year,
//       createdBy: req.user._id,
//     }], { session });

//     const docs = [];

//     for (const h of holidays) {
//       await enforceAdminScopeForCreation(req.user, h);

//       const start = normalizeDay(h.startDate);
//       const end   = normalizeDay(h.endDate || h.startDate);

//       if (end < start) throw new Error(`Invalid date range: ${h.name}`);

//       // ✅ tenantId في checkHolidayOverlap
//       const overlap = await checkHolidayOverlap({
//         tenantId: req.tenantId,
//         startDate: start, endDate: end,
//         scope: h.scope, branch: h.branch, user: h.user,
//         context: 'plan', mode: 'create',
//       });
//       if (overlap) throw new Error(`Overlap detected: ${h.name}`);

//       let branchToSave = null;
//       if (h.scope === 'user') {
//         // ✅ tenantId في User.findOne
//         const userDoc = await User.findOne({ _id: h.user, tenantId: req.tenantId })
//           .select('branches').lean();
//         if (!userDoc || !userDoc.branches?.length)
//           throw new Error(`User has no branch: ${h.name}`);

//         const adminBranches = req.user.adminScope.branches.map(String);
//         branchToSave = userDoc.branches.find(b => adminBranches.includes(String(b)));
//         if (!branchToSave) throw new Error('User is outside your branch scope');
//       }

//       // ✅ tenantId في كل document
//       docs.push({
//         tenantId:  req.tenantId,
//         name:      h.name,
//         startDate: start,
//         endDate:   end,
//         totalDays: calcDays(start, end),
//         scope:     h.scope || 'global',
//         branch:    h.scope === 'branch' ? h.branch : h.scope === 'user' ? branchToSave : null,
//         user:      h.scope === 'user' ? h.user : null,
//         status:    'draft',
//         plan:      plan._id,
//         createdBy: req.user._id,
//       });
//     }

//     await Holiday.insertMany(docs, { session });

//     await session.commitTransaction();
//     session.endSession();

//     res.json({ success: true, planId: plan._id, count: docs.length });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     res.status(400).json({ message: err.message });
//   }
// };


// /* ============================================================
//    UPDATE HOLIDAY PLAN
//    ============================================================ */
// exports.updateHolidayPlan = async (req, res) => {
//   try {
//     const { id }        = req.params;
//     const { name, year } = req.body;

//     // ✅ tenantId في الـ findOne
//     const plan = await HolidayPlan.findOne({ _id: id, tenantId: req.tenantId });
//     if (!plan) return res.status(404).json({ message: 'Plan not found' });

//     if (!await authorizeScopedResource(req.user, plan))
//       return res.status(403).json({ message: 'Not allowed to manage this plan' });

//     if (plan.status !== 'draft')
//       return res.status(400).json({ message: 'Only draft plans can be edited' });

//     if (name) plan.name = name;
//     if (year) plan.year = year;
//     await plan.save();

//     res.json({ message: 'Plan updated', plan });

//   } catch (err) {
//     console.error('updateHolidayPlan error:', err);
//     res.status(500).json({ message: 'Failed to update plan' });
//   }
// };


// /* ============================================================
//    ADD HOLIDAY TO PLAN
//    ============================================================ */
// exports.addHolidayToPlan = async (req, res) => {
//   try {
//     const { planId }                            = req.params;
//     const { name, startDate, endDate, scope, branch, user } = req.body;

//     // ✅ tenantId في الـ findOne
//     const plan = await HolidayPlan.findOne({ _id: planId, tenantId: req.tenantId });
//     if (!plan) return res.status(404).json({ message: 'Plan not found' });

//     if (plan.status !== 'draft')
//       return res.status(400).json({ message: 'Cannot add holidays to active plan' });

//     if (scope === 'branch' && !branch)
//       return res.status(400).json({ message: 'Branch is required' });
//     if (scope === 'user' && !user)
//       return res.status(400).json({ message: 'User is required' });

//     const start = normalizeDay(startDate);
//     const end   = normalizeDay(endDate || startDate);
//     if (end < start) return res.status(400).json({ message: 'Invalid date range' });

//     // ✅ tenantId في checkHolidayOverlap
//     const overlap = await checkHolidayOverlap({
//       tenantId: req.tenantId,
//       startDate: start, endDate: end,
//       scope, branch, user,
//       context: 'plan', mode: 'create',
//     });
//     if (overlap) return res.status(409).json({ code: 'HOLIDAY_OVERLAP', message: 'Holiday overlaps with existing ones' });

//     // ✅ tenantId في Holiday.create
//     const holiday = await Holiday.create({
//       tenantId:  req.tenantId,
//       name,
//       startDate: start,
//       endDate:   end,
//       totalDays: calcDays(start, end),
//       scope,
//       branch:    scope !== 'global' ? branch : null,
//       user:      scope === 'user' ? user : null,
//       plan:      plan._id,
//       status:    'draft',
//       createdBy: req.user._id,
//     });

//     res.status(201).json({ holiday });

//   } catch (err) {
//     console.error('addHolidayToPlan error:', err);
//     res.status(500).json({ message: 'Failed to add holiday to plan' });
//   }
// };


// /* ============================================================
//    ACTIVATE HOLIDAY PLAN
//    ============================================================ */
// exports.activateHolidayPlan = async (req, res) => {
//   try {
//     // ✅ tenantId في الـ findOne
//     const plan = await HolidayPlan.findOne({ _id: req.params.id, tenantId: req.tenantId });
//     if (!plan) return res.status(404).json({ message: 'Plan not found' });

//     if (plan.status !== 'draft')
//       return res.status(400).json({ message: 'Plan already active or archived' });

//     // ✅ tenantId في الـ countDocuments
//     const count = await Holiday.countDocuments({
//       tenantId: req.tenantId,
//       plan:     plan._id,
//       status:   'draft',
//       endDate:  { $gte: new Date() },
//     });
//     if (count === 0)
//       return res.status(400).json({ message: 'Cannot activate empty plan' });

//     plan.status = 'active';
//     await plan.save();

//     // ✅ tenantId في الـ updateMany
//     await Holiday.updateMany(
//       { tenantId: req.tenantId, plan: plan._id, status: 'draft' },
//       { status: 'active', activatedBy: req.user._id, activatedAt: new Date() }
//     );

//     require('../helpers/holidaysCache').clear();
//     res.json({ message: 'Plan activated', plan });

//   } catch (err) {
//     console.error('activateHolidayPlan error:', err);
//     res.status(500).json({ message: 'Failed to activate plan' });
//   }
// };


// /* ============================================================
//    DELETE HOLIDAY PLAN
//    ============================================================ */
// exports.deleteHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { id } = req.params;

//     // ✅ tenantId في الـ findOne
//     const plan = await HolidayPlan.findOne({ _id: id, tenantId: req.tenantId }).session(session);
//     if (!plan) return res.status(404).json({ message: 'Plan not found' });

//     if (plan.status !== 'draft')
//       return res.status(400).json({ message: 'Only draft plans can be deleted' });

//     // ✅ tenantId في الـ countDocuments
//     const nonDraftCount = await Holiday.countDocuments({
//       tenantId: req.tenantId,
//       plan:     id,
//       status:   { $ne: 'draft' },
//     }).session(session);

//     if (nonDraftCount > 0)
//       return res.status(400).json({ message: 'Plan contains active or archived holidays' });

//     // ✅ tenantId في الـ deleteMany + deleteOne
//     await Holiday.deleteMany({ tenantId: req.tenantId, plan: id }).session(session);
//     await plan.deleteOne({ session });

//     await session.commitTransaction();
//     session.endSession();

//     res.json({ message: 'Holiday plan deleted successfully', planId: id });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     res.status(500).json({ message: 'Failed to delete holiday plan', error: err.message });
//   }
// };


// /* ============================================================
//    CANCEL HOLIDAY PLAN
//    ============================================================ */
// exports.cancelHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { id }         = req.params;
//     const { cancelFrom } = req.body;

//     // ✅ tenantId في الـ findOne
//     const plan = await HolidayPlan.findOne({ _id: id, tenantId: req.tenantId }).session(session);
//     if (!plan) return res.status(404).json({ message: 'Plan not found' });

//     if (plan.status !== 'active')
//       return res.status(400).json({ message: 'Only active plans can be cancelled' });

//     const from = normalizeDay(cancelFrom || new Date());

//     // ✅ tenantId في الـ Holiday.find
//     const holidays = await Holiday.find({
//       tenantId: req.tenantId,
//       plan:     plan._id,
//       status:   'active',
//     }).session(session);

//     for (const h of holidays) {
//       if (from > h.endDate) continue;

//       if (from <= h.startDate) {
//         h.status = 'archived';
//         await h.save({ session });
//         continue;
//       }

//       h.status      = 'cancelled';
//       h.cancelFrom  = from;
//       h.cancelledAt = new Date();
//       h.cancelledBy = req.user._id;
//       await h.save({ session });
//     }

//     // ✅ tenantId في syncHolidayPlanStatus
//     await syncHolidayPlanStatus(plan._id, req.tenantId, session);

//     await session.commitTransaction();
//     session.endSession();

//     require('../helpers/holidaysCache').clear();
//     res.json({ message: 'Holiday plan cancelled successfully', planId: id });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     res.status(500).json({ message: 'Failed to cancel holiday plan', error: err.message });
//   }
// };


// /* ============================================================
//    GET HOLIDAY PLANS
//    ============================================================ */
// exports.getHolidayPlans = async (req, res) => {
//   try {
//     const { year, status, page = 1, limit = 10 } = req.query;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     // ✅ tenantId أول حاجة
//     const query = { tenantId: req.tenantId };
//     if (year)   query.year   = Number(year);
//     if (status) query.status = status;

//     const [plans, total] = await Promise.all([
//       HolidayPlan.find(query)
//         .populate('createdBy', 'name')
//         .sort({ year: -1, createdAt: -1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       HolidayPlan.countDocuments(query),
//     ]);

//     res.json({ plans, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to fetch holiday plans', error: err.message });
//   }
// };


// /* ============================================================
//    GET PLAN HOLIDAYS
//    ============================================================ */
// exports.getPlanHolidays = async (req, res) => {
//   try {
//     const { planId }          = req.params;
//     const { page = 1, limit = 20 } = req.query;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     // ✅ tenantId + buildAdminScopeQuery معاً — tenantId آخر
//     const scopeQuery = buildAdminScopeQuery(req.user);
//     const query  = { ...scopeQuery, plan: planId, tenantId: req.tenantId };

//     const [holidays, total] = await Promise.all([
//       Holiday.find(query)
//         .populate('branch', 'name')
//         .populate('user', 'name email')
//         .sort({ startDate: 1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       // ✅ count بدون scopeQuery عشان يرجع التوتال الصح للـ plan
//       Holiday.countDocuments({ tenantId: req.tenantId, plan: planId }),
//     ]);

//     res.json({ holidays, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to fetch plan holidays', error: err.message });
//   }
// };


// /* ============================================================
//    CREATE HOLIDAY (standalone)
//    ============================================================ */
// exports.createHoliday = async (req, res) => {
//   try {
//     const { name, startDate, endDate, scope = 'global', branch, user } = req.body;

//     await enforceAdminScopeForCreation(req.user, { scope, branch, user });

//     if (!name || !startDate)
//       return res.status(400).json({ message: 'Name and startDate are required' });

//     const start = normalizeDay(startDate);
//     const end   = normalizeDay(endDate || startDate);
//     const today = normalizeDay(new Date());

//     if (end < today)  return res.status(400).json({ message: 'Cannot create a holiday in the past' });
//     if (end < start)  return res.status(400).json({ message: 'Invalid date range' });

//     // ✅ tenantId في checkHolidayOverlap
//     const hasOverlap = await checkHolidayOverlap({
//       tenantId: req.tenantId,
//       startDate: start, endDate: end,
//       scope, branch, user,
//       context: 'single', mode: 'create',
//     });
//     if (hasOverlap)
//       return res.status(409).json({ code: 'HOLIDAY_OVERLAP', message: 'Holiday overlaps with an existing one' });

//     if (scope === 'branch' && !branch)
//       return res.status(400).json({ message: 'Branch is required' });
//     if (scope === 'user' && !user)
//       return res.status(400).json({ message: 'User is required' });

//     let branchToSave = null;
//     if (scope === 'user') {
//       // ✅ tenantId في User.findOne
//       const userDoc = await User.findOne({ _id: user, tenantId: req.tenantId })
//         .select('branches').lean();
//       if (!userDoc || !userDoc.branches?.length)
//         return res.status(400).json({ message: 'User has no branch assigned' });

//       const adminBranches = req.user.adminScope.branches.map(String);
//       branchToSave = userDoc.branches.find(b => adminBranches.includes(String(b)));
//       if (!branchToSave) throw new Error('User is outside your branch scope');
//     }

//     // ✅ tenantId في Holiday.create
//     const holiday = await Holiday.create({
//       tenantId:  req.tenantId,
//       name,
//       startDate: start,
//       endDate:   end,
//       totalDays: calcDays(start, end),
//       scope,
//       branch:    scope === 'branch' ? branch : scope === 'user' ? branchToSave : null,
//       user:      scope === 'user' ? user : null,
//       status:    'draft',
//       createdBy: req.user._id,
//     });

//     res.status(201).json({ holiday });

//   } catch (err) {
//     console.error('createHoliday error:', err);
//     res.status(500).json({ message: 'Failed to create holiday' });
//   }
// };


// /* ============================================================
//    GET HOLIDAYS
//    ============================================================ */
// exports.getHolidays = async (req, res) => {
//   try {
//     const { year, branch, user, scope, status, page = 1, limit = 20 } = req.query;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     // ✅ scopeQuery أول — tenantId آخر دايماً
//     const scopeQuery = buildAdminScopeQuery(req.user);
//     const query      = { ...scopeQuery, tenantId: req.tenantId };

//     if (year) {
//       query.startDate = { $lte: new Date(year, 11, 31, 23, 59, 59) };
//       query.endDate   = { $gte: new Date(year, 0, 1) };
//     }
//     if (scope)  query.scope  = scope;
//     if (status) query.status = status;

//     if (branch) {
//       if (req.user.adminScope?.type !== 'GLOBAL') {
//         const allowed = req.user.adminScope.branches.map(String);
//         if (!allowed.includes(branch))
//           return res.status(403).json({ message: 'Not allowed to access this branch' });
//       }
//       query.branch = branch;
//     }

//     if (user) query.user = user;

//     const [holidays, total] = await Promise.all([
//       Holiday.find(query)
//         .populate('branch', 'name')
//         .populate('user', 'name email')
//         .populate('createdBy', 'name')
//         .sort({ startDate: 1, _id: 1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       Holiday.countDocuments(query),
//     ]);

//     res.json({ holidays, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to fetch holidays', error: err.message });
//   }
// };


// /* ============================================================
//    UPDATE HOLIDAY
//    ============================================================ */
// exports.updateHoliday = async (req, res) => {
//   try {
//     if ('scope' in req.body || 'branch' in req.body || 'user' in req.body)
//       return res.status(400).json({ message: 'Scope / branch / user cannot be changed after creation' });

//     const { id }                  = req.params;
//     const { name, startDate, endDate } = req.body;

//     // ✅ tenantId في الـ findOne
//     const holiday = await Holiday.findOne({ _id: id, tenantId: req.tenantId });
//     if (!holiday) return res.status(404).json({ message: 'Holiday not found' });

//     if (isPastHoliday(holiday))
//       return res.status(400).json({ message: 'Cannot update a past holiday' });

//     if (!await authorizeScopedResource(req.user, holiday))
//       return res.status(403).json({ message: 'Not allowed to manage this holiday' });

//     const newStart = normalizeDay(startDate ?? holiday.startDate);
//     const newEnd   = normalizeDay(endDate   ?? holiday.endDate);

//     if (newEnd < newStart)
//       return res.status(400).json({ message: 'End date must be after or equal start date' });

//     // ✅ tenantId في checkHolidayOverlap
//     const hasOverlap = await checkHolidayOverlap({
//       tenantId:  req.tenantId,
//       startDate: newStart, endDate: newEnd,
//       scope:     holiday.scope, branch: holiday.branch, user: holiday.user,
//       excludeId: holiday._id,
//       context:   holiday.plan ? 'plan' : 'single',
//       mode:      'update',
//     });
//     if (hasOverlap)
//       return res.status(409).json({ code: 'HOLIDAY_OVERLAP', message: 'Updated dates overlap with another holiday' });

//     holiday.name      = name ?? holiday.name;
//     holiday.startDate = newStart;
//     holiday.endDate   = newEnd;
//     holiday.totalDays = calcDays(newStart, newEnd);
//     await holiday.save();

//     res.json({ message: 'Holiday updated', holiday });

//   } catch (err) {
//     console.error('updateHoliday error:', err);
//     res.status(500).json({ message: 'Failed to update holiday' });
//   }
// };


// /* ============================================================
//    DELETE HOLIDAY
//    ============================================================ */
// exports.deleteHoliday = async (req, res) => {
//   try {
//     // ✅ tenantId في الـ findOne
//     const holiday = await Holiday.findOne({ _id: req.params.id, tenantId: req.tenantId });
//     if (!holiday) return res.status(404).json({ message: 'Not found' });

//     if (isPastHoliday(holiday))
//       return res.status(400).json({ message: 'Cannot delete a past holiday' });

//     if (!await authorizeScopedResource(req.user, holiday))
//       return res.status(403).json({ message: 'Not allowed to manage this holiday' });

//     if (holiday.status !== 'draft')
//       return res.status(400).json({ message: 'Only draft can be deleted' });

//     await holiday.deleteOne();
//     res.json({ message: 'Draft deleted' });

//   } catch (err) {
//     console.error('deleteHoliday error:', err);
//     res.status(500).json({ message: 'Failed to delete holiday' });
//   }
// };


// /* ============================================================
//    CANCEL HOLIDAY
//    ============================================================ */
// exports.cancelHoliday = async (req, res) => {
//   try {
//     const { cancelFrom } = req.body;

//     // ✅ tenantId في الـ findOne
//     const holiday = await Holiday.findOne({ _id: req.params.id, tenantId: req.tenantId });
//     if (!holiday) return res.status(404).json({ message: 'Not found' });

//     if (isPastHoliday(holiday))
//       return res.status(400).json({ message: 'Cannot cancel a past holiday' });

//     if (!await authorizeScopedResource(req.user, holiday))
//       return res.status(403).json({ message: 'Not allowed to manage this holiday' });

//     if (holiday.status !== 'active')
//       return res.status(400).json({ message: 'Only active holidays can be cancelled' });

//     const from = normalizeDay(cancelFrom || new Date());

//     if (from < holiday.startDate)
//       return res.status(400).json({ message: 'Cancel date before holiday start' });

//     if (from > holiday.endDate) {
//       holiday.status = 'archived';
//     } else {
//       holiday.cancelFrom = from;
//       holiday.status     = 'cancelled';
//     }

//     holiday.cancelledBy = req.user._id;
//     holiday.cancelledAt = new Date();
//     await holiday.save();

//     // ✅ tenantId في syncHolidayPlanStatus
//     if (holiday.plan) await syncHolidayPlanStatus(holiday.plan, req.tenantId);

//     require('../helpers/holidaysCache').clear();
//     res.json({ message: 'Holiday cancelled', holiday });

//   } catch (err) {
//     console.error('cancelHoliday error:', err);
//     res.status(500).json({ message: 'Failed to cancel holiday' });
//   }
// };


// /* ============================================================
//    ACTIVATE HOLIDAY
//    ============================================================ */
// exports.activateHoliday = async (req, res) => {
//   try {
//     // ✅ tenantId في الـ findOne
//     const holiday = await Holiday.findOne({ _id: req.params.id, tenantId: req.tenantId });
//     if (!holiday) return res.status(404).json({ message: 'Not found' });

//     if (isPastHoliday(holiday))
//       return res.status(400).json({ message: 'Cannot activate a past holiday' });

//     if (!await authorizeScopedResource(req.user, holiday))
//       return res.status(403).json({ message: 'Not allowed to manage this holiday' });

//     if (holiday.status !== 'draft')
//       return res.status(400).json({ message: 'Only draft can be activated' });

//     holiday.status      = 'active';
//     holiday.activatedBy = req.user._id;
//     holiday.activatedAt = new Date();
//     await holiday.save();

//     require('../helpers/holidaysCache').clear();
//     res.json({ message: 'Holiday activated', holiday });

//   } catch (err) {
//     console.error('activateHoliday error:', err);
//     res.status(500).json({ message: 'Failed to activate holiday' });
//   }
// };


// /* ============================================================
//    BULK CREATE HOLIDAYS
//    ============================================================ */
// exports.bulkCreateHolidays = async (req, res) => {
//   try {
//     const { holidays } = req.body;

//     if (!Array.isArray(holidays) || !holidays.length)
//       return res.status(400).json({ message: 'Holidays array is required' });

//     // ✅ tenantId في كل document
//     const created = await Holiday.insertMany(
//       holidays.map(h => ({
//         tenantId:  req.tenantId,
//         name:      h.name,
//         startDate: h.startDate,
//         endDate:   h.endDate,
//         totalDays: calcDays(normalizeDay(h.startDate), normalizeDay(h.endDate || h.startDate)),
//         scope:     h.scope  || 'global',
//         branch:    h.branch || null,
//         user:      h.user   || null,
//         status:    'draft',           // دايماً draft مش من الـ body
//         createdBy: req.user._id,      // دايماً من الـ token
//       })),
//       { ordered: false }
//     );

//     res.status(201).json({ message: `${created.length} holidays created`, holidays: created });

//   } catch (err) {
//     console.error('bulkCreateHolidays error:', err);
//     res.status(500).json({ message: 'Failed to create holidays' });
//   }
// };

























//--------------------------------------------------------------------------------------tz-
/*
👉timezone handling:

branch scope → branch timezone،
user scope → user timezone / work timezone،
global scope → tenant timezone.

الإدخال والعرض للـ holiday لازم يمشوا على timezone الخاص بالscope مش branch دايمًا

*/

//holiday controller
const mongoose    = require('mongoose');
const Holiday     = require('../models/Holiday');
const Branch      = require('../models/Branch');
const User        = require('../models/User');
const HolidayPlan = require('../models/HolidayPlan');

const { checkHolidayOverlap }          = require('../helpers/holidayOverlap');
const { normalizeDay, resolveTimezone ,  isValidTimezone,
} = require('../helpers/normalizeDay');

const isPastHoliday                    = require('../helpers/isPastHoliday');
const authorizeScopedResource          = require('../security/authorizeScopedResource');
const enforceAdminScopeForCreation     = require('../security/enforceAdminScopeForCreation');
const buildAdminScopeQuery             = require('../security/buildAdminScopeQuery');
const NotificationService = require('../services/notifications/notification.service');
const NOTIFICATION_TYPES = require('../services/notifications/notification.types');
const getScopeTimezone = require('../helpers/getScopeTimezone');

const HolidayNotificationService = require('../services/notifications/locales/holidayNotification.service');

// ─────────────────────────────────────────────────────────────
// Helper
// ─────────────────────────────────────────────────────────────

// ✅ calcDays — input دايماً جاي من normalizeDay (UTC midnight)
// مش محتاجين setHours، نعمل math على UTC مباشرة
const calcDays = (start, end) => {
  const s = new Date(start);
  const e = new Date(end);
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
};


// ✅ الإجازة اللي بتبدأ قبل النهارده (بتوقيت الـ scope) ممنوعة
const isStartInPast = (startDay, tz) => {
  const today = normalizeDay(new Date(), tz);
  return !!startDay && !!today && startDay < today;
};

// ✅ syncHolidayPlanStatus — بـ tenantId
const syncHolidayPlanStatus = async (planId, tenantId, session = null) => {
  const baseQuery = { tenantId, plan: planId };

  const [activeCount] = await Promise.all([
    Holiday.countDocuments({ ...baseQuery, status: 'active' }).session(session),
  ]);

  const status = activeCount > 0 ? 'active' : 'archived';

  await HolidayPlan.findOneAndUpdate(
    { _id: planId, tenantId },
    { status },
    { session }
  );
};


/* ============================================================
   CREATE HOLIDAY PLAN
   ============================================================ */
exports.createHolidayPlan = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { planName, year, holidays } = req.body;

    if (!planName || !Array.isArray(holidays) || !holidays.length)
      throw new Error('Plan name and holidays are required');

    //const tz = req.tenantTimezone; // ✅ timezone من الـ tenant

  

    const [plan] = await HolidayPlan.create([{
      tenantId:  req.tenantId,
      name:      planName,
      year,
      createdBy: req.user._id,
    }], { session });

    const docs = [];

    for (const h of holidays) {
      const tz = await getScopeTimezone({
  scope: h.scope,
  branch: h.branch,
  user: h.user,
  tenant: req.tenant
});


      await enforceAdminScopeForCreation(req.user, h);

      // ✅ normalizeDay مع timezone
      const start = normalizeDay(h.startDate, tz);
      const end   = normalizeDay(h.endDate || h.startDate, tz);

      if (end < start) throw new Error(`Invalid date range: ${h.name}`);

      if (isStartInPast(start, tz))                             
        throw new Error(`Holiday start date cannot be in the past: ${h.name}`);

      const overlap = await checkHolidayOverlap({
        tenantId: req.tenantId,
        startDate: start, endDate: end,
        scope: h.scope, branch: h.branch, user: h.user,
        context: 'plan', mode: 'create',
        timezone: tz
      });
      if (overlap) throw new Error(`Overlap detected: ${h.name}`);



      // ✅ تحقق من التعارض مع إجازات نفس الطلب (لسه ما اتحفظتش)
      const curScope  = h.scope || 'global';
      const curBranch = curScope === 'branch' ? String(h.branch || '') : '';
      const curUser   = curScope === 'user'   ? String(h.user   || '') : '';

      const clash = docs.find(d =>
        d.scope === curScope &&
        String(d.branch || '') === curBranch &&
        String(d.user   || '') === curUser &&
        d.startDate <= end &&
        d.endDate   >= start
      );

      if (clash)
        throw new Error(`Overlap inside the plan: "${h.name}" and "${clash.name}"`);

      
      docs.push({
        tenantId:  req.tenantId,
        name:      h.name,
        startDate: start,
        endDate:   end,
        totalDays: calcDays(start, end),
        scope:     h.scope || 'global',


        // branch:    h.scope === 'branch' ? h.branch : h.scope === 'user' ? branchToSave : null,

        branch:
           h.scope === 'branch'
             ? h.branch
            : null,

        user:      h.scope === 'user' ? h.user : null,
        status:    'draft',
        plan:      plan._id,
        createdBy: req.user._id,
        timezone: tz,
      });
    }

    await Holiday.insertMany(docs, { session });

    await session.commitTransaction();
    session.endSession();

    res.json({ success: true, planId: plan._id, count: docs.length });

   } catch (err) {
    await session.abortTransaction();
    session.endSession();

    // ✅ بلان مفتوح (draft/active) لنفس السنة موجود بالفعل
    if (err.code === 11000) {
      return res.status(409).json({
        code: 'PLAN_YEAR_EXISTS',
        message: 'An open holiday plan already exists for this year',
      });
    }

    res.status(400).json({ message: err.message });
  }
};


/* ============================================================
   UPDATE HOLIDAY PLAN
   ============================================================ */
exports.updateHolidayPlan = async (req, res) => {
  try {
    const { id }         = req.params;
    const { name, year } = req.body;

    const plan = await HolidayPlan.findOne({ _id: id, tenantId: req.tenantId });
    if (!plan) return res.status(404).json({ message: 'Plan not found' });

    if (!await authorizeScopedResource(req.user, plan))
      return res.status(403).json({ message: 'Not allowed to manage this plan' });

    if (plan.status !== 'draft')
      return res.status(400).json({ message: 'Only draft plans can be edited' });

    if (name) plan.name = name;
    if (year) plan.year = year;
    await plan.save();

    res.json({ message: 'Plan updated', plan });

  } catch (err) {
    console.error('updateHolidayPlan error:', err);
    res.status(500).json({ message: 'Failed to update plan' });
  }
};


/* ============================================================
   ADD HOLIDAY TO PLAN
   ============================================================ */
exports.addHolidayToPlan = async (req, res) => {
  try {
    const { planId }                                        = req.params;
    const { name, startDate, endDate, scope, branch, user } = req.body;

    const plan = await HolidayPlan.findOne({ _id: planId, tenantId: req.tenantId });
    if (!plan) return res.status(404).json({ message: 'Plan not found' });

    if (plan.status !== 'draft')
      return res.status(400).json({ message: 'Cannot add holidays to active plan' });

    if (scope === 'branch' && !branch)
      return res.status(400).json({ message: 'Branch is required' });
    if (scope === 'user' && !user)
      return res.status(400).json({ message: 'User is required' });

    //const tz = req.tenantTimezone; // ✅ timezone من الـ tenant
const tz = await getScopeTimezone({
  scope,
  branch,
  user,
  tenant: req.tenant
});

    


    // ✅ normalizeDay مع timezone
    const start = normalizeDay(startDate, tz);
    const end   = normalizeDay(endDate || startDate, tz);
    if (end < start) return res.status(400).json({ message: 'Invalid date range' });

if (isStartInPast(start, tz))                
      return res.status(400).json({ message: 'Holiday start date cannot be in the past' });

    const overlap = await checkHolidayOverlap({
      tenantId: req.tenantId,
      startDate: start, endDate: end,
      scope, branch, user,
      context: 'plan', mode: 'create',timezone: tz
    });
    if (overlap) return res.status(409).json({ code: 'HOLIDAY_OVERLAP', message: 'Holiday overlaps with existing ones' });

    const holiday = await Holiday.create({
      tenantId:  req.tenantId,
      name,
      startDate: start,
      endDate:   end,
      totalDays: calcDays(start, end),
      scope,

      // branch:    scope !== 'global' ? branch : null,
branch:
  scope === 'branch'
    ? branch
    : null,

      user:      scope === 'user' ? user : null,
      plan:      plan._id,
      status:    'draft',
      createdBy: req.user._id,
      timezone: tz,
    });

    res.status(201).json({ holiday });

  } catch (err) {
    console.error('addHolidayToPlan error:', err);
    res.status(500).json({ message: 'Failed to add holiday to plan' });
  }
};


/* ============================================================
   ACTIVATE HOLIDAY PLAN
   ============================================================ */
exports.activateHolidayPlan = async (req, res) => {
  try {
    const plan = await HolidayPlan.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!plan) return res.status(404).json({ message: 'Plan not found' });

    if (plan.status !== 'draft')
      return res.status(400).json({ message: 'Plan already active or archived' });
    //const tz = req.tenantTimezone;
    const tz = await getScopeTimezone({
  scope: 'global',
  tenant: req.tenant
});

const today = normalizeDay(new Date(), tz);



    const count = await Holiday.countDocuments({
      tenantId: req.tenantId,
      plan:     plan._id,
      status:   'draft',
       endDate: { $gte: today },
    });
    // if (count === 0)
    //   return res.status(400).json({ message: 'Cannot activate empty plan' });

    // plan.status = 'active';
    // await plan.save();

    // await Holiday.updateMany(
    //   { tenantId: req.tenantId, plan: plan._id, status: 'draft' },
    //   { status: 'active', activatedBy: req.user._id,
        
    //     activatedAt: new Date()
    //   //activatedAt: normalizeDay(new Date(), tz)

    //   }
    // );

    // require('../helpers/holidaysCache').clear();
        if (count === 0)
      return res.status(400).json({ message: 'Cannot activate empty plan' });

    // ✅ جديد: كل إجازة بتتقيّم بتوقيتها الخاص
    const drafts = await Holiday.find({
      tenantId: req.tenantId, plan: plan._id, status: 'draft',
    }).select('_id name startDate endDate timezone').lean();

    const startedNames = [];
    const toActivateIds = [];

    for (const h of drafts) {
      const htz   = isValidTimezone(h.timezone) ? h.timezone : tz;
      const today = normalizeDay(new Date(), htz);
      const start = normalizeDay(h.startDate, htz);
      const end   = normalizeDay(h.endDate || h.startDate, htz);
      if (!today || !start || !end) continue;

      if (end < today) continue;            // خلصت: بتتساب draft ومش بتتفعّل
      if (start < today) {                  // شغالة حالياً وبدايتها فاتت: ممنوعة
        startedNames.push(h.name);
        continue;
      }
      toActivateIds.push(h._id);
    }

    if (startedNames.length)
      return res.status(400).json({
        message: `These holidays already started. Edit their start dates to today or later: ${startedNames.join(', ')}`,
      });

    if (!toActivateIds.length)
      return res.status(400).json({ message: 'Cannot activate empty plan' });

    plan.status = 'active';
    await plan.save();

    await Holiday.updateMany(
      { tenantId: req.tenantId, plan: plan._id, status: 'draft', _id: { $in: toActivateIds } },
      { status: 'active', activatedBy: req.user._id, activatedAt: new Date() }
    );

     require('../helpers/holidaysCache').clear(); 

    res.json({ message: 'Plan activated', plan });

  } catch (err) {
    console.error('activateHolidayPlan error:', err);
    res.status(500).json({ message: 'Failed to activate plan' });
  }
};


/* ============================================================
   DELETE HOLIDAY PLAN
   ============================================================ */
exports.deleteHolidayPlan = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;

    const plan = await HolidayPlan.findOne({ _id: id, tenantId: req.tenantId }).session(session);
    if (!plan) return res.status(404).json({ message: 'Plan not found' });

    if (plan.status !== 'draft')
      return res.status(400).json({ message: 'Only draft plans can be deleted' });

    const nonDraftCount = await Holiday.countDocuments({
      tenantId: req.tenantId,
      plan:     id,
      status:   { $ne: 'draft' },
    }).session(session);

    if (nonDraftCount > 0)
      return res.status(400).json({ message: 'Plan contains active or archived holidays' });

    await Holiday.deleteMany({ tenantId: req.tenantId, plan: id }).session(session);
    await plan.deleteOne({ session });

    await session.commitTransaction();
    session.endSession();

    res.json({ message: 'Holiday plan deleted successfully', planId: id });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    res.status(500).json({ message: 'Failed to delete holiday plan', error: err.message });
  }
};


/* ============================================================
   CANCEL HOLIDAY PLAN
   ============================================================ */
// exports.cancelHolidayPlan = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { id }         = req.params;
//     const { cancelFrom } = req.body;

//     const plan = await HolidayPlan.findOne({ _id: id, tenantId: req.tenantId }).session(session);
//     if (!plan) return res.status(404).json({ message: 'Plan not found' });

//     if (plan.status !== 'active')
//       return res.status(400).json({ message: 'Only active plans can be cancelled' });

//     //const tz   = req.tenantTimezone; // ✅ timezone من الـ tenant

//     const tz = await getScopeTimezone({
//   scope: 'global',
//   tenant: req.tenant
// });


//     // const from = normalizeDay(cancelFrom || new Date(), tz); // ✅ مع timezone

//     const holidays = await Holiday.find({
//       tenantId: req.tenantId,
//       plan:     plan._id,
//       status:   'active',
//     }).session(session);

//     for (const h of holidays) {
//      const holidayTZ =
//   isValidTimezone(h.timezone)
//     ? h.timezone
//     : tz;

//   const holidayToday = normalizeDay(
//   new Date(),
//   holidayTZ
// );

// const holidayFrom = normalizeDay(
//   cancelFrom || new Date(),
//   holidayTZ
// );

// const holidayStart = normalizeDay(
//   h.startDate,
//   holidayTZ
// );

// const holidayEnd = normalizeDay(
//   h.endDate,
//   holidayTZ
// );


// if (!holidayFrom || !holidayStart || !holidayEnd) {
//   throw new Error(
//     'Invalid holiday cancellation date'
//   );
// }

// if (holidayFrom < holidayToday) {
//   throw new Error(
//     'Cancel date cannot be in the past'
//   );
// }

// if (holidayFrom > holidayEnd) {
//   continue;
// }

// if (holidayFrom <= holidayStart) {
//   h.status = 'archived';
//   h.cancelFrom = null;
//   h.cancelledAt = new Date();
//   h.cancelledBy = req.user._id;
// }else {
//   h.status = 'cancelled';
//   h.cancelFrom = holidayFrom;
//   h.cancelledAt = new Date();
//   h.cancelledBy = req.user._id;
// }

// await h.save({ session });
//       // if (from > h.endDate) continue;

//       // if (from <= h.startDate) {
//       //   h.status = 'archived';
//       //   await h.save({ session });
//       //   continue;
//       // }

//       // h.status      = 'cancelled';
//       // h.cancelFrom  = from;
//       // h.cancelledAt = new Date();
//       // // h.cancelledAt = normalizeDay(new Date(), tz);
//       // h.cancelledBy = req.user._id;
//       // await h.save({ session });
//     }

//     await syncHolidayPlanStatus(plan._id, req.tenantId, session);

//     await session.commitTransaction();
//     session.endSession();

//     require('../helpers/holidaysCache').clear();
//     res.json({ message: 'Holiday plan cancelled successfully', planId: id });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     res.status(500).json({ message: 'Failed to cancel holiday plan', error: err.message });
//   }
// };

exports.cancelHolidayPlan = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const { cancelFrom } = req.body;

    const plan = await HolidayPlan.findOne({
      _id: id,
      tenantId: req.tenantId,
    }).session(session);

    if (!plan) {
      await session.abortTransaction();

      return res.status(404).json({
        message: 'Plan not found',
      });
    }

    if (plan.status !== 'active') {
      await session.abortTransaction();

      return res.status(400).json({
        message: 'Only active plans can be cancelled',
      });
    }

    /* ============================================================
       FALLBACK TIMEZONE
       Used only if a holiday has no valid stored timezone.
    ============================================================ */

    const tz = await getScopeTimezone({
      scope: 'global',
      tenant: req.tenant,
    });

    const holidays = await Holiday.find({
      tenantId: req.tenantId,
      plan: plan._id,
      status: 'active',
    }).session(session);

    for (const h of holidays) {

      /* ==========================================================
         EACH HOLIDAY USES ITS OWN STORED TIMEZONE
      ========================================================== */

      const holidayTZ =
        isValidTimezone(h.timezone)
          ? h.timezone
          : tz;

      const holidayToday = normalizeDay(
        new Date(),
        holidayTZ
      );

      const holidayFrom = normalizeDay(
        cancelFrom || new Date(),
        holidayTZ
      );

      const holidayStart = normalizeDay(
        h.startDate,
        holidayTZ
      );

      const holidayEnd = normalizeDay(
        h.endDate,
        holidayTZ
      );

      if (
        !holidayToday ||
        !holidayFrom ||
        !holidayStart ||
        !holidayEnd
      ) {
        throw new Error(
          'Invalid holiday cancellation date'
        );
      }

      /* ==========================================================
         Do not allow cancellation in the past
      ========================================================== */

      if (holidayFrom < holidayToday) {
        throw new Error(
          'Cancel date cannot be in the past'
        );
      }

      /* ==========================================================
         Cancellation is after this holiday's end
         → nothing to cancel for this holiday
      ========================================================== */

      if (holidayFrom > holidayEnd) {
        continue;
      }

      /* ==========================================================
         Cancel from/before holiday start
         → entire holiday is no longer active
      ========================================================== */

      if (holidayFrom <= holidayStart) {
        h.status = 'archived';
        h.cancelFrom = null;
        h.cancelledAt = new Date();
        h.cancelledBy = req.user._id;
      }

      /* ==========================================================
         Partial cancellation
      ========================================================== */

      else {
        h.status = 'cancelled';
        h.cancelFrom = holidayFrom;
        h.cancelledAt = new Date();
        h.cancelledBy = req.user._id;
      }

      await h.save({
        session,
      });
    }

    /* ============================================================
       Sync parent plan status
    ============================================================ */

    await syncHolidayPlanStatus(
      plan._id,
      req.tenantId,
      session
    );

    await session.commitTransaction();

    require('../helpers/holidaysCache').clear();

    return res.json({
      message: 'Holiday plan cancelled successfully',
      planId: id,
    });

  } catch (err) {

    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error(
      'cancelHolidayPlan error:',
      err
    );

    return res.status(500).json({
      message: 'Failed to cancel holiday plan',
      error: err.message,
    });

  } finally {
    await session.endSession();
  }
};
/* ============================================================
   GET HOLIDAY PLANS
   ============================================================ */

exports.getHolidayPlans = async (req,res)=>{
 try{

  const {
   year,
   status,
   page=1,
   limit=10
  } = req.query;

  const pageNum=
   Math.max(Number(page),1);

  const limitNum=
   Math.min(Number(limit),50);

  const query={
 tenantId: new mongoose.Types.ObjectId(
   req.tenantId
 )
};

  if(year)
   query.year=Number(year);

  if(status)
   query.status=status;

  const total =
   await HolidayPlan.countDocuments(
     query
   );

  const plans =
   await HolidayPlan.aggregate([
    {$match:query},

    {$sort:{
      year:-1,
      createdAt:-1
    }},

    {$skip:
      (pageNum-1)*limitNum
    },

    {$limit:limitNum},

    {
      $lookup:{
       from:'users',
       localField:'createdBy',
       foreignField:'_id',
       as:'createdByUser'
      }
    },

    {
      $lookup:{
       from:'holidays',
       localField:'_id',
       foreignField:'plan',
       as:'holidays'
      }
    },

    {
      $addFields:{
        createdBy:{
          $arrayElemAt:[
            '$createdByUser',
            0
          ]
        },

        holidaysCount:{
          $size:'$holidays'
        },

        timezones:{
         $setUnion:[
          '$holidays.timezone',
          []
         ]
        },

        tenantTimezone:
         req.tenantTimezone
      }
    },

    {
      $project:{
       holidays:0,
       createdByUser:0
      }
    }
   ]);

  //  console.log('plans=',plans.length, plans);

  res.json({
   plans,
   pagination:{
    page:pageNum,
    limit:limitNum,
    total,
    pages:Math.ceil(
      total/limitNum
    )
   }
  });

 }catch(err){
 console.error(
   'GET HOLIDAY PLANS ERROR:',
   err
 );

 res.status(500).json({
  message:'Failed to fetch holiday plans',
  error:err.message
 });
}
}
/* ============================================================
   GET PLAN HOLIDAYS
   ============================================================ */
exports.getPlanHolidays = async (req, res) => {
  try {
    const { planId }               = req.params;
    const { page = 1, limit = 20 } = req.query;

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 50);

    // const scopeQuery = buildAdminScopeQuery(req.user);
    const scopeQuery = await buildAdminScopeQuery(req.user);
    const query      = { ...scopeQuery, plan: planId, tenantId: req.tenantId };

    const [holidays, total] = await Promise.all([
      Holiday.find(query)
        .populate('branch', 'name')
        .populate('user', 'name email')
        .sort({ startDate: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Holiday.countDocuments({ tenantId: req.tenantId, plan: planId }),
    ]);

    res.json({ holidays, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } });

  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch plan holidays', error: err.message });
  }
};


/* ============================================================
   CREATE HOLIDAY (standalone)
   ============================================================ */
exports.createHoliday = async (req, res) => {
  try {
       
    const { name, startDate, endDate, scope = 'global', branch, user } = req.body;

    await enforceAdminScopeForCreation(req.user, { scope, branch, user });

    if (!name || !startDate)
      return res.status(400).json({ message: 'Name and startDate are required' });

    //const tz = req.tenantTimezone; // ✅ timezone من الـ tenant

const tz = await getScopeTimezone({
  scope,
  branch,
  user,
  tenant: req.tenant
});

  


    // ✅ normalizeDay مع timezone
    const start = normalizeDay(startDate, tz);
    const end   = normalizeDay(endDate || startDate, tz);
    const today = normalizeDay(new Date(), tz);

    if (end < today)  return res.status(400).json({ message: 'Cannot create a holiday in the past' });
    if (start < today) return res.status(400).json({ message: 'Holiday start date cannot be in the past' });   

    if (end < start)  return res.status(400).json({ message: 'Invalid date range' });

    const hasOverlap = await checkHolidayOverlap({
      tenantId: req.tenantId,
      startDate: start, endDate: end,
      scope, branch, user,
      context: 'single', mode: 'create',
      timezone: tz
    });
    if (hasOverlap)
      return res.status(409).json({ code: 'HOLIDAY_OVERLAP', message: 'Holiday overlaps with an existing one' });

    if (scope === 'branch' && !branch)
      return res.status(400).json({ message: 'Branch is required' });
    if (scope === 'user' && !user)
      return res.status(400).json({ message: 'User is required' });

    
    const holiday = await Holiday.create({
      tenantId:  req.tenantId,
      name,
      startDate: start,
      endDate:   end,
      totalDays: calcDays(start, end),
      scope,


      // branch:    scope === 'branch' ? branch : scope === 'user' ? branchToSave : null,
branch:
 scope === 'branch'
   ? branch
   : null,

      user:      scope === 'user' ? user : null,
      status:    'draft',
      createdBy: req.user._id,
      timezone: tz,
    });

    res.status(201).json({ holiday });

  } catch (err) {
    console.error('createHoliday error:', err);
    res.status(500).json({ message: 'Failed to create holiday' });
  }
};


/* ============================================================
   GET HOLIDAYS
   ============================================================ */
exports.getHolidays = async (req, res) => {
  try {
    const { year, branch, user, scope, status, page = 1, limit = 20 } = req.query;

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 50);

    // const scopeQuery = buildAdminScopeQuery(req.user);
    const scopeQuery = await buildAdminScopeQuery(req.user);
    const query      = { ...scopeQuery, tenantId: req.tenantId };

    if (year) {
      //const tz = req.tenantTimezone; // ✅ timezone من الـ tenant

    const tz = await getScopeTimezone({
  scope: scope || 'global',
  branch,
  user,
  tenant: req.tenant
});

      // ✅ بناء date range بـ UTC بدل new Date(year, ...)
      const yearStart = normalizeDay(new Date(Date.UTC(Number(year), 0, 1)), tz);
      const yearEnd   = new Date(Date.UTC(Number(year), 11, 31, 23, 59, 59, 999));

      query.startDate = { $lte: yearEnd };
      query.endDate   = { $gte: yearStart };
    }

    if (scope)  query.scope  = scope;
    if (status) query.status = status;

    if (branch) {
      if (req.user.adminScope?.type !== 'GLOBAL') {
        const allowed = req.user.adminScope.branches.map(String);
        if (!allowed.includes(branch))
          return res.status(403).json({ message: 'Not allowed to access this branch' });
      }
      query.branch = branch;
    }

    if (user) query.user = user;

    const [holidays, total] = await Promise.all([
      Holiday.find(query)
        .populate('branch', 'name')
        .populate('user', 'name email')
        .populate('createdBy', 'name')
        .sort({ startDate: 1, _id: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Holiday.countDocuments(query),
    ]);

    res.json({ holidays, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } });

  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch holidays', error: err.message });
  }
};


/* ============================================================
   UPDATE HOLIDAY
   ============================================================ */
exports.updateHoliday = async (req, res) => {
  try {
    if ('scope' in req.body || 'branch' in req.body || 'user' in req.body)
      return res.status(400).json({ message: 'Scope / branch / user cannot be changed after creation' });

    const { id }                       = req.params;
    const { name, startDate, endDate } = req.body;

    const holiday = await Holiday.findOne({ _id: id, tenantId: req.tenantId });
    if (!holiday) return res.status(404).json({ message: 'Holiday not found' });

        //const tz = req.tenantTimezone; // ✅ timezone من الـ tenant

const tz = await getScopeTimezone({
  scope: holiday.scope,
  branch: holiday.branch,
  user: holiday.user,
  tenant: req.tenant
});


   // if (isPastHoliday(holiday))

      if (
        //await isPastHoliday(holiday, req.tenantId, holiday.branch, tz)
      
      await isPastHoliday(holiday, null, null, tz))
      return res.status(400).json({ message: 'Cannot update a past holiday' });

    if (!await authorizeScopedResource(req.user, holiday))
      return res.status(403).json({ message: 'Not allowed to manage this holiday' });



    // ✅ normalizeDay مع timezone
    const newStart = normalizeDay(startDate ?? holiday.startDate, tz);
    const newEnd   = normalizeDay(endDate   ?? holiday.endDate,   tz);

    if (newEnd < newStart)
      return res.status(400).json({ message: 'End date must be after or equal start date' });
    // ✅ نمنع بس لو الأدمن غيّر تاريخ البداية لتاريخ فات.
    // لو مغيّرش البداية (تعديل اسم أو نهاية إجازة شغالة) مفيش حاجة بتتمنع.
    const currentStart = normalizeDay(holiday.startDate, tz);
    const startChanged = startDate !== undefined && startDate !== null &&
      (!currentStart || newStart.getTime() !== currentStart.getTime());
    if (startChanged && isStartInPast(newStart, tz))
      return res.status(400).json({ message: 'Holiday start date cannot be in the past' });
    const hasOverlap = await checkHolidayOverlap({
      tenantId:  req.tenantId,
      startDate: newStart, endDate: newEnd,
      scope:     holiday.scope, branch: holiday.branch, user: holiday.user,
      excludeId: holiday._id,
      context:   holiday.plan ? 'plan' : 'single',
      mode:      'update',
      timezone: tz
    });
    if (hasOverlap)
      return res.status(409).json({ code: 'HOLIDAY_OVERLAP', message: 'Updated dates overlap with another holiday' });

    holiday.name      = name ?? holiday.name;
    holiday.startDate = newStart;
    holiday.endDate   = newEnd;
    holiday.totalDays = calcDays(newStart, newEnd);

    holiday.timezone = tz;
    await holiday.save();

    res.json({ message: 'Holiday updated', holiday });

  } catch (err) {
    console.error('updateHoliday error:', err);
    res.status(500).json({ message: 'Failed to update holiday' });
  }
};


/* ============================================================
   DELETE HOLIDAY
   ============================================================ */
exports.deleteHoliday = async (req, res) => {
  try {
    const holiday = await Holiday.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!holiday) return res.status(404).json({ message: 'Not found' });


    const tz = await getScopeTimezone({
  scope: holiday.scope,
  branch: holiday.branch,
  user: holiday.user,
  tenant: req.tenant
});

if (
  //await isPastHoliday(holiday, req.tenantId, holiday.branch, tz)
  
await isPastHoliday(holiday, null, null, tz)
)

    //if (isPastHoliday(holiday))
      return res.status(400).json({ message: 'Cannot delete a past holiday' });

    if (!await authorizeScopedResource(req.user, holiday))
      return res.status(403).json({ message: 'Not allowed to manage this holiday' });

    if (holiday.status !== 'draft')
      return res.status(400).json({ message: 'Only draft can be deleted' });

    await holiday.deleteOne();
    res.json({ message: 'Draft deleted' });

  } catch (err) {
    console.error('deleteHoliday error:', err);
    res.status(500).json({ message: 'Failed to delete holiday' });
  }
};


/* ============================================================
   CANCEL HOLIDAY
   ============================================================ */
exports.cancelHoliday = async (req, res) => {
  try {
    const { cancelFrom } = req.body;

    const holiday = await Holiday.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!holiday) return res.status(404).json({ message: 'Not found' });

        //const tz   = req.tenantTimezone; // ✅ timezone من الـ tenant
    const tz = await getScopeTimezone({
  scope: holiday.scope,
  branch: holiday.branch,
  user: holiday.user,
  tenant: req.tenant
});

   // if (isPastHoliday(holiday))
   if (
    //await isPastHoliday(holiday, req.tenantId, holiday.branch, tz)
    await isPastHoliday(holiday, null, null, tz)
  )
      return res.status(400).json({ message: 'Cannot cancel a past holiday' });

    if (!await authorizeScopedResource(req.user, holiday))
      return res.status(403).json({ message: 'Not allowed to manage this holiday' });

    if (holiday.status !== 'active')
      return res.status(400).json({ message: 'Only active holidays can be cancelled' });



    // const from = normalizeDay(cancelFrom || new Date(), tz); // ✅ مع timezone

    // // if (from < holiday.startDate)
    // //   return res.status(400).json({ message: 'Cancel date before holiday start' });

    // if (from > holiday.endDate) {
    //   holiday.status = 'archived';
    // } else {
    //   holiday.cancelFrom = from;
    //   holiday.status     = 'cancelled';
    // }
const today = normalizeDay(new Date(), tz);

const from = normalizeDay(
  cancelFrom || new Date(),
  tz
);

if (!from) {
  return res.status(400).json({
    message: 'Invalid cancel date'
  });
}

if (from < today) {
  return res.status(400).json({
    message: 'Cancel date cannot be in the past'
  });
}

/*
  Future / same-day cancellation:
  لو الإلغاء من يوم بداية الإجازة أو قبلها،
  يبقى الإجازة لم يبقَ لها أي يوم فعلي.
*/
if (from <= holiday.startDate) {
  holiday.status = 'archived';
  holiday.cancelFrom = null;
}

/*
  Partial cancellation:
  مثال 10 → 13 ، cancelFrom = 11
  10 يظل Holiday
  11 → 13 يتم إلغاؤهم
*/
else if (from <= holiday.endDate) {
  holiday.status = 'cancelled';
  holiday.cancelFrom = from;
}

/*
  cancelFrom بعد نهاية الإجازة.
*/
else {
  holiday.status = 'archived';
  holiday.cancelFrom = null;
}


    holiday.cancelledBy = req.user._id;
    holiday.cancelledAt = new Date();
    
   // holiday.cancelledAt = normalizeDay(new Date(), tz);
    
    await holiday.save();

    if (holiday.plan) await syncHolidayPlanStatus(holiday.plan, req.tenantId);

    require('../helpers/holidaysCache').clear();

//notification
try {
  await HolidayNotificationService.sendCancelled(holiday);
} catch (err) {
  console.warn('Holiday cancellation notification failed:', err);
}

    res.json({ message: 'Holiday cancelled', holiday });

  } catch (err) {
    console.error('cancelHoliday error:', err);
    res.status(500).json({ message: 'Failed to cancel holiday' });
  }
};


/* ============================================================
   ACTIVATE HOLIDAY
   ============================================================ */
exports.activateHoliday = async (req, res) => {
  try {
    const holiday = await Holiday.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!holiday) return res.status(404).json({ message: 'Not found' });

    const tz = await getScopeTimezone({
  scope: holiday.scope,
  branch: holiday.branch,
  user: holiday.user,
  tenant: req.tenant
});

    //if (isPastHoliday(holiday))
    if (
      //await isPastHoliday(holiday, req.tenantId, holiday.branch, tz)
      await isPastHoliday(holiday, null, null, tz))
      return res.status(400).json({ message: 'Cannot activate a past holiday' });

    if (!await authorizeScopedResource(req.user, holiday))
      return res.status(403).json({ message: 'Not allowed to manage this holiday' });

    if (holiday.status !== 'draft')
      return res.status(400).json({ message: 'Only draft can be activated' });

    // ✅ جديد: مينفعش تتفعّل لو بدايتها فاتت
    if (isStartInPast(normalizeDay(holiday.startDate, tz), tz))
      return res.status(400).json({ message: 'Holiday start date has already passed. Edit the start date to today or later before activating.' });

    holiday.status      = 'active';
    holiday.activatedBy = req.user._id;
    


    //holiday.activatedAt = normalizeDay(new Date(), tz);

    holiday.activatedAt = new Date();
    await holiday.save();

    require('../helpers/holidaysCache').clear();


    //notification
try {
  await HolidayNotificationService.sendActivated(holiday);
} catch (err) {
  console.warn('Holiday activation notification failed:', err);
}



    res.json({ message: 'Holiday activated', holiday });

  } catch (err) {
    console.error('activateHoliday error:', err);
    res.status(500).json({ message: 'Failed to activate holiday' });
  }
};


/* ============================================================
   BULK CREATE HOLIDAYS
   ============================================================ */
exports.bulkCreateHolidays = async (req, res) => {
  try {
    const { holidays } = req.body;

    if (!Array.isArray(holidays) || !holidays.length)
      return res.status(400).json({ message: 'Holidays array is required' });

    
const docs = [];

const tzCache = new Map();

for (const h of holidays) {
const key = `${h.scope}-${h.branch}-${h.user}`;

  let tz = tzCache.get(key);

  if (!tz) {
    tz = await getScopeTimezone({
      scope: h.scope,
      branch: h.branch,
      user: h.user,
      tenant: req.tenant
    });
    tzCache.set(key, tz);
  }

  // const tz = await getScopeTimezone({
  //   scope: h.scope,
  //   branch: h.branch,
  //   user: h.user,
  //   tenant: req.tenant
  // });

  const start = normalizeDay(h.startDate, tz);
  const end   = normalizeDay(h.endDate || h.startDate, tz);

  docs.push({
    tenantId: req.tenantId,
    name: h.name,
    startDate: start,
    endDate: end,
    totalDays: calcDays(start, end),
    scope: h.scope || 'global',
    // branch: h.branch || null,
    branch:
 h.scope === 'branch'
   ? h.branch
   : null,

    user: h.user || null,
    status: 'draft',
    createdBy: req.user._id,
    timezone: tz,
  });
}

const created = await Holiday.insertMany(docs, { ordered: false });


    res.status(201).json({ message: `${created.length} holidays created`, holidays: created });

  } catch (err) {
    console.error('bulkCreateHolidays error:', err);
    res.status(500).json({ message: 'Failed to create holidays' });
  }
};