// controllers/Platform/subscriptionPlan.controller.js
const SubscriptionPlan = require('../../models/Platform/SubscriptionPlan');

const TenantSubscription = require('../../models/Platform/TenantSubscription');

const PlatformLog = require('../../models/Platform/PlatformLog');
const { sendAlert } = require('../../config/nodemailer');



//helper
function normalizeSlug(slug) {
  return slug.trim().toLowerCase();
}

/* ─────────────────────────────────────────────
   Validation
───────────────────────────────────────────── */
function validatePlan({ name, slug, price, durationDays }) {
  const errors = [];
  if (!name?.trim())                          errors.push('name is required');
  if (!slug?.trim())                          errors.push('slug is required');
  else if (!/^[a-z0-9-]+$/.test(slug.trim())) errors.push('slug must be lowercase letters, numbers, hyphens only');
  if (price === undefined || price === null)   errors.push('price is required');
  else if (isNaN(price) || Number(price) < 0) errors.push('price must be a non-negative number');
  if (!durationDays)                          errors.push('durationDays is required');
  else if (isNaN(durationDays) || Number(durationDays) < 1) errors.push('durationDays must be >= 1');
  return errors;
}


/* ─────────────────────────────────────────────
   Overage Validation & Normalization
───────────────────────────────────────────── */

const OVERAGE_RESOURCES = ['employees', 'branches', 'admins'];

function normalizeOverages(overages, errors) {
  if (!overages || typeof overages !== 'object') return undefined;

  const normalized = {};

  for (const resource of OVERAGE_RESOURCES) {
    const item = overages[resource];
    if (!item) continue;

    const enabled = !!item.enabled;

    const unitPrice = Number(item.unitPrice);

    if (enabled && (isNaN(unitPrice) || unitPrice < 0)) {
      errors.push(
        `overages.${resource}.unitPrice must be a non-negative number`
      );
      continue;
    }

    normalized[resource] = {
      enabled,
      unitPrice: isNaN(unitPrice) ? 0 : unitPrice,
      policyOverride:
        item.policyOverride ?? null,
    };
  }

  return normalized;
}
/* ============================================================
   LIST — public (tenants can see active plans)
   GET /platform/plans
============================================================ */
exports.listPlans = async (req, res) => {
  try {
    const {
      page       = 1,
      limit      = 20,
      activeOnly = 'true',
    } = req.query;

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 100);
    const skip     = (pageNum - 1) * limitNum;

    const query = {};
    // if (activeOnly === 'true') query.isActive = true;

const activeOnlyBool = activeOnly !== 'false';
if (activeOnlyBool) query.isActive = true;



    const [plans, total] = await Promise.all([
      SubscriptionPlan.find(query)
        .sort({ sortOrder: 1, createdAt: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      SubscriptionPlan.countDocuments(query),
    ]);

    return res.json({
      data: plans,
      pagination: {
        page:  pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });

  } catch (err) {
    console.error('[listPlans]', err);
    return res.status(500).json({ message: 'Failed to fetch plans' });
  }
};

/* ============================================================
   GET ONE
   GET /platform/plans/:id
============================================================ */
exports.getPlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id).lean();
    if (!plan)
      return res.status(404).json({ message: 'Plan not found' });

    return res.json({ data: plan });

  } catch (err) {
    console.error('[getPlan]', err);
    return res.status(500).json({ message: 'Failed to fetch plan' });
  }
};

/* ============================================================
   CREATE
   POST /platform/plans
============================================================ */
exports.createPlan = async (req, res) => {
  try {
  const {
  name,
  slug,
  description,
  price,
  currency,
  durationDays,
  isTrial,
  limits,
  features,
  overagePolicy,
  overages,
  sortOrder,
} = req.body;

    if (req.platformUser.role !== 'owner_admin') {
  return res.status(403).json({ message: 'Only owner admin allowed' });
}


    const errors = validatePlan({ name, slug, price, durationDays });

const normalizedOverages =
  normalizeOverages(overages, errors);

    if (errors.length)
      return res.status(400).json({ message: 'Validation failed', errors });

    // ── Duplicate slug ──────────────────────────────
    const existing = await SubscriptionPlan.findOne({
      slug:normalizeSlug(slug),
    }).lean();
    if (existing)
      return res.status(409).json({ message: `Plan with slug "${slug}" already exists` });

    const plan = await SubscriptionPlan.create({
      name:        name.trim(),
      slug:      normalizeSlug(slug),
      description: description?.trim() || null,
      price:       Number(price),
      currency:    currency || 'EGP',
      durationDays:Number(durationDays),
      isTrial:     !!isTrial,
      limits:      limits    || undefined,
      features:    features  || undefined,
      overagePolicy:
    overagePolicy || 'hardLimit',

overages:
    normalizedOverages || undefined,
      sortOrder:   sortOrder ?? 0,
      createdBy:   req.platformUser._id,
    });

    await PlatformLog.create({
  userId: req.platformUser._id,
  action: 'createPlan',
  status: 'success',
  ip: req.ip,
  metadata: { planId: plan._id, slug: plan.slug }
});

    return res.status(201).json({
      success: true,
      message: 'Plan created successfully',
      data:    plan,
    });

  } catch (err) {
    console.error('[createPlan]', err);
    if (err.code === 11000)
      return res.status(409).json({ message: 'Plan slug already exists' });
    return res.status(500).json({ message: 'Failed to create plan' });
  }
};

/* ============================================================
   UPDATE
   PUT /platform/plans/:id
============================================================ */
exports.updatePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);
    if (!plan)
      return res.status(404).json({ message: 'Plan not found' });

const {
    name,
    description,
    price,
    currency,
    durationDays,
    isTrial,
    isActive,

    limits,
    features,

    overagePolicy,
    overages,

    sortOrder,
} = req.body;

    //منع تعديل plan وهو مستخدم
const inUse = await TenantSubscription.exists({
  planSlug: plan.slug,
  status: 'active'
});

if (inUse && price !== undefined) {
  return res.status(400).json({
    message: 'This plan is currently used by active subscriptions. Price cannot be modified.'
  });
}
    // ✅ slug مش قابل للتعديل بعد الإنشاء — لأن subscriptions قديمة بتشاور عليه
    if (name        !== undefined) plan.name         = name.trim();
    if (description !== undefined) plan.description  = description?.trim() || null;
    if (price       !== undefined) {
      if (isNaN(price) || Number(price) < 0)
        return res.status(400).json({ message: 'price must be a non-negative number' });
      plan.price = Number(price);
    }
    if (currency     !== undefined) plan.currency     = currency;
    if (durationDays !== undefined) {
      if (isNaN(durationDays) || Number(durationDays) < 1)
        return res.status(400).json({ message: 'durationDays must be >= 1' });
      plan.durationDays = Number(durationDays);
    }
    if (isTrial   !== undefined) plan.isTrial   = !!isTrial;
    if (isActive  !== undefined) plan.isActive  = !!isActive;
    if (sortOrder !== undefined) plan.sortOrder = Number(sortOrder);

if (limits) {
  plan.limits = {
    ...(plan.limits?.toObject?.() || {}),
    ...limits,
  };
}


    if (features) {

      plan.features = {
         ...(plan.features?.toObject?.() || {}), 
         ...features };
    }


    if (overagePolicy !== undefined) {
  plan.overagePolicy = overagePolicy;
}

if (overages) {

  const errors = [];

  const normalizedOverages =
    normalizeOverages(overages, errors);

  if (errors.length) {
    return res.status(400).json({
      message: 'Validation failed',
      errors,
    });
  }

  plan.overages = {
    ...(plan.overages?.toObject?.() || {}),
    ...normalizedOverages,
  };
}

    plan.updatedBy = req.platformUser._id;
    await plan.save();

    
    await PlatformLog.create({
  userId: req.platformUser._id,
  action: 'updatePlan',
  status: 'success',
  ip: req.ip,
  metadata: { planId: plan._id }
});


    return res.json({
      success: true,
      message: 'Plan updated successfully',
      data:    plan,
    });

  } catch (err) {
    console.error('[updatePlan]', err);
    return res.status(500).json({ message: 'Failed to update plan' });
  }
};

/* ============================================================
   TOGGLE ACTIVE
   PATCH /platform/plans/:id/toggle
============================================================ */
exports.togglePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);

if (!plan)
  return res.status(404).json({ message: 'Plan not found' });



    if (req.platformUser.role !== 'owner_admin') {
  return res.status(403).json({ message: 'Only owner admin allowed' });
}



if (plan.isActive) {
  const inUse = await TenantSubscription.exists({
    planSlug: plan.slug,
    status: 'active'
  });

  if (inUse) {
    return res.status(400).json({
      message: 'Cannot deactivate plan currently in use'
    });
  }
}


    if (!plan)
      return res.status(404).json({ message: 'Plan not found' });

    plan.isActive  = !plan.isActive;
    plan.updatedBy = req.platformUser._id;
    await plan.save();

    await PlatformLog.create({
  userId: req.platformUser._id,
  action: 'togglePlan',
  status: 'success',
  ip: req.ip,
  metadata: { planId: plan._id, isActive: plan.isActive }
});

    return res.json({
      success:  true,
      message:  `Plan ${plan.isActive ? 'activated' : 'deactivated'} successfully`,
      isActive: plan.isActive,
    });

  } catch (err) {
    console.error('[togglePlan]', err);
    return res.status(500).json({ message: 'Failed to toggle plan' });
  }
};

/* ============================================================
   DELETE — soft (deactivate) مش hard delete
   لأن subscriptions قديمة بتشاور على الـ plan
   DELETE /platform/plans/:id
============================================================ */
exports.deletePlan = async (req, res) => {
  try {
   


    if (req.platformUser.role !== 'owner_admin') {
  return res.status(403).json({ message: 'Only owner admin allowed' });
}


 const plan = await SubscriptionPlan.findById(req.params.id);

    if (!plan)
      return res.status(404).json({ message: 'Plan not found' });

    const inUse = await TenantSubscription.exists({
  planSlug: plan.slug,
  status: 'active'
});

if (inUse) {
  return res.status(400).json({
    message: 'This plan is currently used by active subscriptions',
  });
}


    // ✅ بدل hard delete — نعمل deactivate
    plan.isActive  = false;
    plan.updatedBy = req.platformUser._id;
    await plan.save();

    await PlatformLog.create({
  userId: req.platformUser._id,
  action: 'deletePlan',
  status: 'success',
  ip: req.ip,
  metadata: { planId: plan._id }
});

    return res.json({
      success: true,
      message: 'Plan deactivated (soft delete). Existing subscriptions are unaffected.',
    });

  } catch (err) {
    console.error('[deletePlan]', err);
    return res.status(500).json({ message: 'Failed to delete plan' });
  }
};