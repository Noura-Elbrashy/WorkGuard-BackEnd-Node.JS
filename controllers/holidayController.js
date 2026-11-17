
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

const { checkHolidayOverlap }          = require('../helpers/holiday/holidayOverlap');
const { normalizeDay, resolveTimezone ,  isValidTimezone,
} = require('../helpers/normalizeDay');

const isPastHoliday                    = require('../helpers/holiday/isPastHoliday');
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

     require('../helpers/holiday/holidaysCache').clear(); 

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

    require('../helpers/holiday/holidaysCache').clear();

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

    require('../helpers/holiday/holidaysCache').clear();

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

    require('../helpers/holiday/holidaysCache').clear();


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