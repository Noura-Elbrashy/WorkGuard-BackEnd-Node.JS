// controllers/systemAdmin.controller.js
// ✅ System Admin فقط — مش tenant admin
// ✅ بيدير كل الشركات والاشتراكات

const mongoose    = require('mongoose');
const Tenant      = require('../../models/Tenant');
const Subscription= require('../../models/Platform/TenantSubscription');
const User= require('../../models/User');
const Log         = require('../../models/Log');
const TenantSettings = require('../../models/TenantSettings');

const PLAN_DEFAULTS = {
  trial:      { maxEmployees: 10,   maxBranches: 1,  price: 0    },
  basic:      { maxEmployees: 50,   maxBranches: 3,  price: 299  },
  pro:        { maxEmployees: 200,  maxBranches: 10, price: 799  },
  enterprise: { maxEmployees: 9999, maxBranches: 999,price: 1999 },
};

/* ============================================================
   STATS — overview numbers
============================================================ */
exports.getStats = async (req, res) => {
  try {
    const now = new Date();

    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      totalUsers,
      activeSubscriptions,
      expiringSoon,
      revenueResult,
    ] = await Promise.all([
      Tenant.countDocuments(),
      Tenant.countDocuments({ status: 'active' }),
      Tenant.countDocuments({ status: 'suspended' }),
      User.countDocuments({ role: { $ne: 'superadmin' } }),
      Subscription.countDocuments({ status: 'active' }),
      Subscription.countDocuments({
        status: 'active',
        endDate: { $gte: now, $lte: new Date(now.getTime() + 7 * 86400000) },
      }),
      Subscription.aggregate([
        { $match: { status: 'active', paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$price' } } },
      ]),
    ]);

    const revenue = revenueResult[0]?.total || 0;

    // plan distribution
    const planDist = await Subscription.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$plan', count: { $sum: 1 } } },
    ]);

    res.json({
      totalTenants, activeTenants, suspendedTenants,
      totalUsers, activeSubscriptions, expiringSoon,
      revenue,
      planDistribution: planDist.reduce((acc, p) => ({ ...acc, [p._id]: p.count }), {}),
    });
  } catch (err) {
    console.error('[SysAdmin] getStats error:', err);
    res.status(500).json({ message: 'Failed to get stats' });
  }
};

/* ============================================================
   LIST TENANTS — مع pagination وفلتر
============================================================ */
exports.listTenants = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, plan, q } = req.query;
    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit) || 20, 100);
    const skip     = (pageNum - 1) * limitNum;

    const query = {};
    if (status) query.status = status;
    if (plan)   query.subscriptionPlan = plan;
    if (q)      query.companyName = { $regex: q.trim(), $options: 'i' };

    const [tenants, total] = await Promise.all([
      Tenant.find(query)
        .populate('currentSubscription', 'plan status endDate price paymentStatus limits')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Tenant.countDocuments(query),
    ]);

    // أضيف employee count لكل tenant
    const tenantIds = tenants.map(t => t._id);
    const empCounts = await User.aggregate([
      { $match: { tenantId: { $in: tenantIds }, isActive: true } },
      { $group: { _id: '$tenantId', count: { $sum: 1 } } },
    ]);
    const empMap = new Map(empCounts.map(e => [String(e._id), e.count]));

    const enriched = tenants.map(t => ({
      ...t,
      employeeCount: empMap.get(String(t._id)) || 0,
    }));

    res.json({
      data: enriched,
      pagination: { page: pageNum, pages: Math.ceil(total / limitNum), total },
    });
  } catch (err) {
    console.error('[SysAdmin] listTenants error:', err);
    res.status(500).json({ message: 'Failed to list tenants' });
  }
};

/* ============================================================
   GET TENANT BY ID
============================================================ */
exports.getTenantById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid id' });

    const [tenant, subscriptions, settings, empCount] = await Promise.all([
      Tenant.findById(id)
        .populate('currentSubscription')
        .populate('createdBy', 'name email')
        .lean(),
      Subscription.find({ tenantId: id }).sort({ createdAt: -1 }).limit(10).lean(),
      TenantSettings.findOne({ tenantId: id }).lean(),
      User.countDocuments({ tenantId: id, isActive: true }),
    ]);

    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

    res.json({ tenant: { ...tenant, employeeCount: empCount }, subscriptions, settings });
  } catch (err) {
    console.error('[SysAdmin] getTenantById error:', err);
    res.status(500).json({ message: 'Failed to get tenant' });
  }
};

/* ============================================================
   CREATE TENANT + initial subscription + first admin user
============================================================ */
exports.createTenant = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      companyName, adminName, adminEmail, adminPassword,
      plan = 'trial', trialDays = 14, price, notes,
    } = req.body;

    if (!companyName || !adminEmail || !adminPassword || !adminName)
      return res.status(400).json({ message: 'companyName, adminName, adminEmail, adminPassword are required' });

    // ✅ تأكد مفيش email موجود
    const existingUser = await User.findOne({ email: adminEmail.toLowerCase() }).lean();
    if (existingUser) return res.status(400).json({ message: 'Email already in use' });

    // ── Create Tenant ──
    const [tenant] = await Tenant.create([{
      companyName: companyName.trim(),
      status: 'active',
      subscriptionPlan: plan,
      createdBy: req.user._id,
      internalNotes: notes || null,
    }], { session });

    // ── Create Subscription ──
    const defaults  = PLAN_DEFAULTS[plan] || PLAN_DEFAULTS.trial;
    const startDate = new Date();
    const endDate   = new Date();
    endDate.setDate(endDate.getDate() + (plan === 'trial' ? trialDays : 365));

    const [sub] = await Subscription.create([{
      tenantId:      tenant._id,
      plan,
      isTrial:       plan === 'trial',
      status:        'active',
      price:         price ?? defaults.price,
      startDate,
      endDate,
      paymentMethod: plan === 'trial' ? 'free' : 'manual',
      paymentStatus: plan === 'trial' ? 'paid' : 'unpaid',
      paidAt:        plan === 'trial' ? new Date() : null,
      limits:        { maxEmployees: defaults.maxEmployees, maxBranches: defaults.maxBranches },
      createdBy:     req.user._id,
    }], { session });

    // ── Link subscription to tenant ──
    tenant.currentSubscription = sub._id;
    await tenant.save({ session });

    // ── Create first admin user for the tenant ──
    const bcrypt = require('bcryptjs');
    const hashed = await bcrypt.hash(adminPassword, 12);

    const [adminUser] = await User.create([{
      tenantId:   tenant._id,
      name:       adminName.trim(),
      email:      adminEmail.toLowerCase().trim(),
      password:   hashed,
      role:       'admin',
      adminScope: { type: 'GLOBAL', branches: [] },
      isActive:   true,
      currentEmploymentStatus: 'active',
    }], { session });

    // ── Create TenantSettings ──
    await TenantSettings.create([{ tenantId: tenant._id }], { session });

    await Log.create([{
      action:   'systemAdmin_createTenant',
      status:   'success',
      reason:   `Tenant ${companyName} created with plan ${plan}`,
      metadata: { tenantId: tenant._id, adminEmail, plan },
    }], { session });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      tenant,
      subscription: sub,
      adminUser: { _id: adminUser._id, name: adminUser.name, email: adminUser.email },
    });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error('[SysAdmin] createTenant error:', err);
    res.status(500).json({ message: err.message || 'Failed to create tenant' });
  }
};

/* ============================================================
   UPDATE TENANT STATUS (active / inactive / suspended)
============================================================ */
exports.updateTenantStatus = async (req, res) => {
  try {
    const { id }     = req.params;
    const { status } = req.body;

    if (!['active', 'inactive', 'suspended'].includes(status))
      return res.status(400).json({ message: 'Invalid status' });

    const tenant = await Tenant.findByIdAndUpdate(id, { status }, { new: true });
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

    Log.create({ action: 'systemAdmin_updateTenantStatus', status: 'success', metadata: { tenantId: id, status } }).catch(() => {});

    res.json({ tenant });
  } catch (err) {
    console.error('[SysAdmin] updateTenantStatus error:', err);
    res.status(500).json({ message: 'Failed to update status' });
  }
};

/* ============================================================
   DELETE TENANT (soft — بيحط status = inactive)
   Hard delete محتاج confirmation خاص
============================================================ */
exports.deleteTenant = async (req, res) => {
  try {
    const { id }    = req.params;
    const { hard }  = req.query; // ?hard=true للـ hard delete

    const tenant = await Tenant.findById(id);
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

    if (hard === 'true') {
      // ⚠️ Hard delete — بيمسح كل حاجة
      await Promise.all([
        Tenant.deleteOne({ _id: id }),
        Subscription.deleteMany({ tenantId: id }),
        TenantSettings.deleteOne({ tenantId: id }),
        // User.deleteMany({ tenantId: id }), // uncommment لو عايز تمسح المستخدمين
      ]);
      Log.create({ action: 'systemAdmin_hardDeleteTenant', status: 'success', metadata: { tenantId: id, companyName: tenant.companyName } }).catch(() => {});
      return res.json({ message: 'Tenant permanently deleted' });
    }

    tenant.status = 'inactive';
    await tenant.save();
    Log.create({ action: 'systemAdmin_softDeleteTenant', status: 'success', metadata: { tenantId: id } }).catch(() => {});
    res.json({ message: 'Tenant deactivated', tenant });
  } catch (err) {
    console.error('[SysAdmin] deleteTenant error:', err);
    res.status(500).json({ message: 'Failed to delete tenant' });
  }
};

/* ============================================================
   UPDATE TENANT NOTES
============================================================ */
exports.updateTenantNotes = async (req, res) => {
  try {
    const { id }           = req.params;
    const { internalNotes } = req.body;
    const tenant = await Tenant.findByIdAndUpdate(id, { internalNotes }, { new: true });
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });
    res.json({ tenant });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update notes' });
  }
};

/* ============================================================
   CREATE / RENEW SUBSCRIPTION
============================================================ */
exports.createSubscription = async (req, res) => {
  try {
    const {
      tenantId, plan, price, startDate, endDate,
      paymentMethod = 'manual', paymentStatus = 'unpaid',
      paymentRef, notes, trialDays,
    } = req.body;

    if (!tenantId || !plan) return res.status(400).json({ message: 'tenantId and plan are required' });

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

    const defaults = PLAN_DEFAULTS[plan] || PLAN_DEFAULTS.trial;
    const start    = startDate ? new Date(startDate) : new Date();
    let end        = endDate   ? new Date(endDate)   : new Date();

    if (!endDate) {
      const days = plan === 'trial' ? (trialDays || 14) : 365;
      end.setDate(end.getDate() + days);
    }

    const sub = await Subscription.create({
      tenantId,
      plan,
      isTrial:       plan === 'trial',
      status:        'active',
      price:         price ?? defaults.price,
      startDate:     start,
      endDate:       end,
      paymentMethod,
      paymentStatus,
      paymentRef:    paymentRef || null,
      paidAt:        paymentStatus === 'paid' ? new Date() : null,
      limits:        { maxEmployees: defaults.maxEmployees, maxBranches: defaults.maxBranches },
      createdBy:     req.user._id,
      notes:         notes || null,
    });

    // ✅ بنحدث الـ tenant بالـ subscription الجديد
    tenant.currentSubscription = sub._id;
    tenant.subscriptionPlan    = plan;
    tenant.status              = 'active';
    await tenant.save();

    Log.create({ action: 'systemAdmin_createSubscription', status: 'success', metadata: { tenantId, plan, endDate: end } }).catch(() => {});

    res.status(201).json({ subscription: sub });
  } catch (err) {
    console.error('[SysAdmin] createSubscription error:', err);
    res.status(500).json({ message: 'Failed to create subscription' });
  }
};

/* ============================================================
   CANCEL SUBSCRIPTION
============================================================ */
exports.cancelSubscription = async (req, res) => {
  try {
    const { id } = req.params;
    const sub    = await Subscription.findByIdAndUpdate(id, { status: 'cancelled' }, { new: true });
    if (!sub) return res.status(404).json({ message: 'Subscription not found' });

    // لو ده الـ current subscription للـ tenant — بنوقف الـ tenant
    await Tenant.findOneAndUpdate(
      { currentSubscription: id },
      { status: 'suspended' }
    );

    Log.create({ action: 'systemAdmin_cancelSubscription', status: 'success', metadata: { subscriptionId: id } }).catch(() => {});
    res.json({ subscription: sub });
  } catch (err) {
    console.error('[SysAdmin] cancelSubscription error:', err);
    res.status(500).json({ message: 'Failed to cancel subscription' });
  }
};

/* ============================================================
   MARK SUBSCRIPTION AS PAID
============================================================ */
exports.markSubscriptionPaid = async (req, res) => {
  try {
    const { id }        = req.params;
    const { paymentRef } = req.body;

    const sub = await Subscription.findByIdAndUpdate(id, {
      paymentStatus: 'paid',
      paidAt:        new Date(),
      paymentRef:    paymentRef || null,
    }, { new: true });

    if (!sub) return res.status(404).json({ message: 'Subscription not found' });
    res.json({ subscription: sub });
  } catch (err) {
    res.status(500).json({ message: 'Failed to mark as paid' });
  }
};

/* ============================================================
   LIST EXPIRING SUBSCRIPTIONS (next 7 days)
============================================================ */
exports.getExpiringSubscriptions = async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const now    = new Date();
    const future = new Date(now.getTime() + Number(days) * 86400000);

    const subs = await Subscription.find({
      status:  'active',
      endDate: { $gte: now, $lte: future },
    })
      .populate('tenantId', 'companyName status subdomain')
      .sort({ endDate: 1 })
      .lean();

    res.json({ data: subs });
  } catch (err) {
    res.status(500).json({ message: 'Failed to get expiring subscriptions' });
  }
};