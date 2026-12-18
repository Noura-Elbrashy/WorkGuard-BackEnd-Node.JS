

// controllers/Platform/platformTenant.controller.js

const mongoose        = require('mongoose');
const jwt             = require('jsonwebtoken');

const Tenant          = require('../../models/Tenant');
const User            = require('../../models/User');
const TenantSettings  = require('../../models/TenantSettings');
const TenantSubscription    = require('../../models/Platform/TenantSubscription');
const SubscriptionPlan= require('../../models/Platform/SubscriptionPlan');
const SubscriptionRenewal = require('../../models/Platform/SubscriptionRenewal');
const SubscriptionCharge = require('../../models/Platform/SubscriptionCharge');
const PlatformLog     = require('../../models/Platform/PlatformLog');
const PlatformCounter = require('../../models/PlatformCounter');
// ✅ جديد — بدل بناء الـ Snapshot يدويًا وناقص هنا
const SubscriptionService = require('../../services/subscription/SubscriptionService');

const UsageService = require('../../services/subscription/UsageService');

const Attachment = require('../../models/Attachment');
const { getQuota } = require('../../helpers/storage/storageQuota');   // لو مش متصدّرة، زوّديها في module.exports


const {
  TenantBillingService,
} = require('../../services/subscription/TenantBillingService');

const { generateSubdomain } = require('../../services/subdomain.service');
const { sendAlert }         = require('../../config/nodemailer');
const { buildFrontendUrl }  = require('../../helpers/urlBuilder');

/* ═══════════════════════════
   CONSTANTS
═══════════════════════════ */
const EMAIL_RE       = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUS_ALLOWED = new Set(['active', 'suspended', 'inactive']);
const MS_PER_DAY     = 86_400_000;

/* ═══════════════════════════
   PURE HELPERS
═══════════════════════════ */
function validateCreatePayload({ companyName, adminEmail, adminName }) {
  const errs = [];
  const name = companyName?.trim();
  if (!name || name.length < 2 || name.length > 100)
    errs.push('companyName: 2–100 chars required');
  if (!adminEmail?.trim() || !EMAIL_RE.test(adminEmail))
    errs.push('adminEmail: valid email required');
  if (adminName && adminName.trim().length > 100)
    errs.push('adminName: max 100 chars');
  return errs;
}

/**
 * Resolve unique subdomain using ONE aggregation instead of N+1 queries.
 */
async function resolveSubdomain(companyName) {
  const base  = generateSubdomain(companyName.trim());
  const taken = new Set(
    await Tenant.distinct('subdomain', { subdomain: new RegExp(`^${base}(-\\d+)?$`) })
  );

  if (!taken.has(base)) return base;
  for (let i = 1; i <= 999; i++) {
    const c = `${base}-${i}`;
    if (!taken.has(c)) return c;
  }
  throw new Error('Cannot generate unique subdomain');
}

/**
 * Fire-and-forget activation email — never blocks response.
 */
//helper

function dispatchActivationEmail({
  tenant,
  adminUser,
  plan,
  subscription,
  subdomain,
}) {
  setImmediate(async () => {
    try {
      // const activationUrl =
      //   `http://localhost:5173/platform/activate/${adminUser.activationToken}`;
const activationUrl =
`${process.env.FRONTEND_URL}/platform/activate/${adminUser.activationToken}`;
      
const workspaceUrl = buildFrontendUrl(tenant);

// const workspaceUrl =
// `https://${subdomain}.${process.env.WORKGUARD_DOMAIN}`;

      await sendAlert(
        adminUser.email,
        `Welcome to WorkGuard • Activate Your Account`,
        `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Welcome to WorkGuard</title>
<style>
  @media only screen and (max-width: 600px) {
    .wg-wrapper { padding: 20px 12px !important; }
    .wg-card { border-radius: 8px !important; }
    .wg-header { padding: 24px 16px !important; }
    .wg-header h1 { font-size: 22px !important; }
    .wg-body { padding: 22px 18px !important; }
    .wg-body h2 { font-size: 19px !important; }
    .wg-cta-btn { display: block !important; width: 100% !important; box-sizing: border-box; }
    .wg-detail-label, .wg-detail-value {
      display: block !important;
      width: 100% !important;
      padding: 6px 0 !important;
    }
    .wg-detail-label { padding-bottom: 0 !important; font-size: 12px !important; color: #6b7280 !important; }
    .wg-detail-row { display: block !important; padding: 10px 14px !important; }
    .wg-footer { padding: 18px !important; font-size: 12px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#f4f7fb;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fb;">
    <tr>
      <td class="wg-wrapper" style="padding:40px 16px;">
        <table role="presentation" class="wg-card" width="100%" cellpadding="0" cellspacing="0"
          style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">

          <!-- Header -->
          <tr>
            <td class="wg-header" style="background:#2563eb;padding:32px 28px;text-align:center;">
              <div style="color:#ffffff;font-size:26px;font-weight:bold;letter-spacing:0.5px;">
                WorkGuard
              </div>
              <div style="margin-top:8px;color:#dbeafe;font-size:14px;">
                Workforce Management Platform
              </div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td class="wg-body" style="padding:32px 28px;">

              <h2 style="margin:0 0 16px;color:#111827;font-size:20px;">
                Welcome, ${adminUser.name} 👋
              </h2>

              <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.7;">
                Your company workspace has been successfully created on <strong>WorkGuard</strong>.
                You have been assigned as the <strong>Company Administrator</strong>.
                Please activate your account to set your password and access your dashboard.
              </p>

              <!-- Details table -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="border:1px solid #e5e7eb;border-radius:8px;background:#f9fafb;font-size:14px;margin-bottom:28px;overflow:hidden;">
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;width:170px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Company</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${tenant.companyName}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Administrator</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${adminUser.name}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Email</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${adminUser.email}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Subdomain</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${subdomain}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Workspace URL</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#2563eb;font-weight:600;word-break:break-all;border-bottom:1px solid #e5e7eb;">${workspaceUrl}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Plan</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${plan.name}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Subscription</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${plan.durationDays} Days</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Price</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${subscription.price.toLocaleString()} ${subscription.currency}</td>
                </tr>
                <tr class="wg-detail-row">
                  <td class="wg-detail-label" style="padding:12px 16px;color:#6b7280;">Valid Until</td>
                  <td class="wg-detail-value" style="padding:12px 16px;color:#111827;font-weight:600;">${new Date(subscription.endDate).toLocaleDateString("en-GB")}</td>
                </tr>
              </table>

              <!-- CTA -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td align="center">
                    <a href="${activationUrl}" class="wg-cta-btn"
                      style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;
                      padding:15px 40px;border-radius:8px;font-size:16px;font-weight:bold;text-align:center;">
                      Activate Account
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:14px;color:#4b5563;">
                This activation link will expire in <strong>7 days</strong>.
              </p>

              <p style="margin:0 0 6px;font-size:14px;color:#4b5563;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>

              <p style="word-break:break-all;color:#2563eb;font-size:13px;margin:0 0 28px;">
                ${activationUrl}
              </p>

              <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 24px;">

              <h3 style="margin:0 0 14px;color:#111827;font-size:16px;">
                After activation you'll be able to
              </h3>

              <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;color:#374151;line-height:2;">
                <tr><td>✓&nbsp;&nbsp;Access your company dashboard</td></tr>
                <tr><td>✓&nbsp;&nbsp;Manage employees and administrators</td></tr>
                <tr><td>✓&nbsp;&nbsp;Create branches and departments</td></tr>
                <tr><td>✓&nbsp;&nbsp;Configure attendance policies</td></tr>
                <tr><td>✓&nbsp;&nbsp;View reports and analytics</td></tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="wg-footer" style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:22px;text-align:center;color:#6b7280;font-size:13px;">
              Need help? <a href="mailto:contact@mokamu.com" style="color:#2563eb;text-decoration:none;">contact@mokamu.com</a>
              <br><br>
              © ${new Date().getFullYear()} WorkGuard
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`,
        true,
        tenant._id,
      );

    } catch (e) {
      console.error('[dispatchActivationEmail]', e.message);
    }
  });
}


function signTenantToken(user) {
  return jwt.sign(
    {
      userId: user._id,
      tenantId: user.tenantId,
      role: user.role,
      workforceParticipation: user.workforceParticipation || 'INCLUDED', 
      type: 'tenant', 
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
}

/* ═══════════════════════════
   STATS  — single DB round-trip
   GET /platform/tenants/stats
═══════════════════════════ */


exports.getTenantStats = async (req, res) => {
  try {
    const now = new Date();

    const sevenDaysLater = new Date();
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

    const monthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    );

    const [
      facetArr,
      activePlans,
      recentCompanies,
      subscriptions,
      recentRenewals,
      monthlyRevenueAgg,
      pendingChargesAgg,
      renewalsThisMonth,
    ] = await Promise.all([

      Tenant.aggregate([
        {
          $facet: {
            byStatus: [
              {
                $group: {
                  _id: '$status',
                  count: { $sum: 1 },
                },
              },
            ],
            total: [
              {
                $count: 'count',
              },
            ],
          },
        },
      ]),

      SubscriptionPlan.countDocuments({
        isActive: true,
      }),

      Tenant.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      TenantSubscription.find({
        status: 'active',
      })
        .select(
          'endDate isTrial'
        )
        .lean(),

      SubscriptionRenewal.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate(
          'tenantId',
          'companyName subdomain'
        )
        .lean(),

      SubscriptionRenewal.aggregate([
        {
          $match: {
            paymentStatus: 'paid',
            createdAt: {
              $gte: monthStart,
            },
          },
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: '$totalAmount',
            },
          },
        },
      ]),

      SubscriptionCharge.aggregate([
        {
          $match: {
            status: 'pending',
          },
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: '$amount',
            },
          },
        },
      ]),

      SubscriptionRenewal.countDocuments({
        createdAt: {
          $gte: monthStart,
        },
      }),

    ]);

    const facet = facetArr[0] || {};

    const statusMap = Object.fromEntries(
      (facet.byStatus || []).map(item => [
        item._id,
        item.count,
      ])
    );

    let expired = 0;
    let trial = 0;
    let expiringSoon = 0;

    for (const sub of subscriptions) {

      if (sub.isTrial)
        trial++;

      if (sub.endDate < now)
        expired++;

      if (
        sub.endDate >= now &&
        sub.endDate <= sevenDaysLater
      ) {
        expiringSoon++;
      }
    }

    return res.json({

      companies: {

        total:
          facet.total?.[0]?.count || 0,

        active:
          statusMap.active || 0,

        suspended:
          statusMap.suspended || 0,

        inactive:
          statusMap.inactive || 0,

        expired,

        trial,

        expiringSoon,

      },

      billing: {

        monthlyRevenue:
          monthlyRevenueAgg[0]?.total || 0,

        pendingCharges:
          pendingChargesAgg[0]?.total || 0,

        renewalsThisMonth,

      },

      plans: activePlans,

      recentCompanies,

      recentRenewals,

    });

  } catch (err) {

    console.error(
      '[getTenantStats]',
      err
    );

    return res.status(500).json({
      message: 'Failed to fetch stats',
    });

  }
};
/* ═══════════════════════════
   LIST TENANTS
   GET /platform/tenants
═══════════════════════════ */
exports.listTenants = async (req, res) => {
  try {
    const page  = Math.max(parseInt(req.query.page,  10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const skip  = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status           = req.query.status;
    if (req.query.plan)   filter.subscriptionPlan = req.query.plan;
    if (req.query.search) {
      const safe = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { companyName: { $regex: safe, $options: 'i' } },
        { subdomain:   { $regex: safe, $options: 'i' } },
      ];
    }

    // ✅ count + data in parallel
    const [data, total] = await Promise.all([
      Tenant.find(filter)
        .select('companyName subdomain status subscriptionPlan currentSubscription createdAt')
        // ✅ Bug fix: الحقل اسمه planSlug مش plan (بعد الـ rename)
        .populate('currentSubscription', 'planSlug status endDate isTrial price currency')
        .sort({ createdAt: -1 })
        .skip(skip).limit(limit)
        .lean(),
      Tenant.countDocuments(filter),
    ]);

    return res.json({
      data,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('[listTenants]', err);
    return res.status(500).json({ message: 'Failed to fetch companies' });
  }
};

/* ═══════════════════════════
   GET TENANT
   GET /platform/tenants/:id
═══════════════════════════ */
exports.getTenant = async (req, res) => {
  try {
    const [
      tenant,
      billing,
      subHistory,
      totalAccounts,
      adminUser,
    ] = await Promise.all([
      Tenant.findById(req.params.id).populate('currentSubscription').lean(),

      TenantBillingService.getTenantBillingSummary(req.params.id),

      TenantSubscription.find({ tenantId: req.params.id })
        .sort({ createdAt: -1 }).limit(10).lean(),

      UsageService.getTotalAccounts(req.params.id), // إجمالي الحسابات (للعرض فقط، مش للفوترة)

      User.findOne({
        tenantId: req.params.id,
        role: 'admin',
        'adminScope.type': 'GLOBAL',
      })
        .sort({ employmentStartDate: 1 })
        .select('name email phone isActive currentEmploymentStatus employmentStartDate')
        .lean(),
    ]);

    if (!tenant) return res.status(404).json({ message: 'Company not found' });

    return res.json({
      data: {
        ...tenant,
        adminCount:    billing.usage.admins,
        employeeCount: billing.usage.employees,
        branchCount:   billing.usage.branches,

        // ✅ aliases بنفس الأسماء القديمة عشان الفرونت مايتكسرش،
        // بس القيمة دلوقتي = المستهلك الفعلي في الباقة
        totalEmployees: billing.usage.employees,
        totalAdmins:    billing.usage.admins,

        totalAccounts,           // كل الحسابات (staff + admin + VIEW_CONTROL)
        usage: billing.usage,
        billing,
        subHistory,
        adminUser,
      },
    });
  } catch (err) {
    console.error('[getTenant]', err);
    return res.status(500).json({ message: 'Failed to fetch company' });
  }
};

/* ═══════════════════════════
   CREATE TENANT
   POST /platform/tenants
═══════════════════════════ */

exports.createTenant = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { companyName, adminName, adminEmail, planSlug = 'trial', timezone } = req.body;

    // ── 1. Validation ─────────────────────────────
    const errs = validateCreatePayload({ companyName, adminEmail, adminName });
    if (errs.length) {
      return res.status(400).json({ message: 'Validation failed', errors: errs });
    }

    const email = adminEmail.trim().toLowerCase();
    const tz = timezone || 'UTC';

    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
    } catch {
      return res.status(400).json({ message: 'Invalid timezone' });
    }

    // ── 2. Pre-checks ─────────────────────────────
    const plan = await SubscriptionPlan.findOne({
      slug: planSlug.toLowerCase(),
      isActive: true
    }).lean();

    if (!plan) {
      return res.status(400).json({
        message: `Plan "${planSlug}" not found or inactive`
      });
    }

    // ── 3. Generate subdomain ─────────────────────
    const subdomain = await resolveSubdomain(companyName);

    // ── 4. Transaction ────────────────────────────
    const result = await session.withTransaction(async () => {

      const now = new Date();

      const activationToken = jwt.sign(
        { email },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      // ✅ STEP 1: Create tenant
      const [tenantDoc] = await Tenant.create([{
        companyName: companyName.trim(),
        subdomain,
        status: 'active',
        subscriptionPlan: plan.slug, // Cache field فقط — راجعي التعليق في Tenant.js
        createdBy: req.platformUser._id,
        timezone: tz,
      }], { session });

      // ✅ STEP 2: Create subscription + admin
      // ✅ بدل بناء الـ Object يدويًا وناقص فيه overages/features/overagePolicy —
      // نستخدم نفس دالة الـ Snapshot المستخدمة في renewSubscription/changePlan
      // عشان أي شركة جديدة تتعامل بنفس قواعد الـ Overage من أول يوم.
      const [[subscriptionDoc], [adminDoc]] = await Promise.all([

        TenantSubscription.create([{
          tenantId: tenantDoc._id,
          ...SubscriptionService.buildSubscriptionSnapshot(plan, {
            startDate: now,
            createdBy: req.platformUser._id,
             paymentStatus: 'paid',
    paymentMethod: 'manual',
    paidAt: now,
          }),
        }], { session }),

        User.create([{
          tenantId: tenantDoc._id,
          name: adminName?.trim() || 'Company Admin',
          email,
          role: 'admin',
          adminScope: { type: 'GLOBAL', branches: [] },
          workforceParticipation: 'VIEW_CONTROL',
          isActive: false,
          activationToken,
          activationTokenExpires: now.getTime() + 7 * MS_PER_DAY,
          workStartTime: '09:00',
          workEndTime: '17:00',
          workingDaysNames: ['Sunday','Monday','Tuesday','Wednesday','Thursday'],
          employmentStartDate: now,
          employmentHistory: [{ startDate: now, status: 'active', startTimezoneSnapshot: tz }],
          currentEmploymentStatus: 'active',
          leaveYear: now.getFullYear(),
        }], { session }),

      ]);

      // ✅ STEP 3: Updates
      await Promise.all([
        Tenant.updateOne(
          { _id: tenantDoc._id },
          { $set: { currentSubscription: subscriptionDoc._id } },
          { session }
        ),

        TenantSettings.create([{ tenantId: tenantDoc._id }], { session }),

        PlatformLog.create([{
          userId: req.platformUser._id,
          tenantId: tenantDoc._id,
          action: 'createTenant',
          status: 'success',
          ip: req.ip,
          reason: `Created by ${req.platformUser.email}`,
          metadata: {
            subdomain,
            adminEmail: email,
            planSlug: plan.slug
          },
        }], { session }),
      ]);

      return {
        tenant: tenantDoc,
        subscription: subscriptionDoc,
        adminUser: adminDoc,
      };
    });

    if (!result) throw new Error('Transaction failed');

    const { tenant, subscription, adminUser } = result;

    // ── 5. Email ────────────────────────────────
    dispatchActivationEmail({ tenant, adminUser, plan,  subscription,subdomain });

    // ── 6. Response ─────────────────────────────
    return res.status(201).json({
      success: true,
      message: 'Company created. Activation email sent.',
      data: {
        tenant: {
          id: tenant._id,
          name: tenant.companyName,
          subdomain,
//            loginUrl: 
           
// `https://${subdomain}.${process.env.WORKGUARD_DOMAIN}`
loginUrl: buildFrontendUrl(tenant)
          //  `http://${subdomain}.${process.env.FRONTEND_BASE_DOMAIN}`
           ,
        },

        //   loginUrl: `http://${subdomain}.localhost:5173`,
        // },
        subscription: {
          id: subscription._id,
          plan: plan.name,
          price: plan.price,
          currency: plan.currency,
          endDate: subscription.endDate,
          isTrial: plan.isTrial,
        },
        admin: {
          id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email,
        },
      },
    });

  } catch (err) {
    console.error('[createTenant]', err);

    PlatformLog.create({
      userId: req.platformUser?._id,
      action: 'createTenant',
      status: 'error',
      ip: req.ip,
      reason: err.message,
    }).catch(() => {});

    if (err.code === 11000) {
      return res.status(409).json({
        message: 'Email already exists (user already registered)'
      });
    }

    return res.status(500).json({
      message: 'Failed to create company'
    });

  } finally {
    await session.endSession();
  }
};

/* ═══════════════════════════
   UPDATE STATUS
   PATCH /platform/tenants/:id/status
═══════════════════════════ */

exports.updateTenantStatus = async (req, res) => {
  try {
    const { status, reason, companyName, timezone } = req.body;
    const tenantId = req.params.id;

    if (!STATUS_ALLOWED.has(status))
      return res.status(400).json({ message: `status must be: ${[...STATUS_ALLOWED].join(' | ')}` });

    const tenant = await Tenant.findByIdAndUpdate(
      tenantId,
      { $set: { status } },
      { new: true, runValidators: true, select: '_id companyName status' }
    ).lean();

    if (!tenant) return res.status(404).json({ message: 'Company not found' });

    if (timezone) {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: timezone });
      } catch {
        return res.status(400).json({ message: 'Invalid timezone' });
      }
    }

    // 🔥 أهم جزء
//     if (status === 'suspended' || status === 'inactive') {
//       await User.updateMany(
//         { tenantId },
//         { $set: { isActive: false } }
//       );
//     }

//    if (status === 'active') {
//   await User.updateMany(
//     {
//       tenantId,
//       currentEmploymentStatus: 'active',
//       passwordSet: true,
//     },
//     { $set: { isActive: true } }
//   );
// }

    PlatformLog.create({
      userId: req.platformUser._id,
      tenantId: tenant._id,
      action: 'updateTenantStatus',
      status: 'success',
      ip: req.ip,
      reason: reason || `→ ${status}`,
    }).catch(() => {});

    return res.json({ success: true, data: tenant });

  } catch (err) {
    console.error('[updateTenantStatus]', err);
    return res.status(500).json({ message: 'Failed to update status' });
  }
};


exports.activateAccount = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        message: 'Token and password are required'
      });
    }

    // ✅ password validation
    if (!/(?=.*[A-Z])(?=.*\d).{8,}/.test(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 chars, include uppercase and number'
      });
    }

    // ✅ verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(400).json({
        message: 'Invalid or expired token'
      });
    }

    // ✅ find user
    const user = await User.findOne({
      email: decoded.email,
      activationToken: token,
      activationTokenExpires: { $gt: Date.now() },
    }).select('+password');

    if (!user) {
      return res.status(400).json({
        message: 'Invalid or expired activation link'
      });
    }

    // ✅ activate user
    user.password = password;
    user.isActive = true;
    user.passwordSet = true;
    user.activationToken = undefined;
    user.activationTokenExpires = undefined;
 
    await user.save();

    // ✅ generate tenant token
    // const tenantToken = signTenantToken(user);

    // const tenant = await Tenant.findById(user.tenantId).select('subdomain');

    const tenant = await Tenant.findById(user.tenantId)
  .select('subdomain');

if (!tenant) {
  return res.status(404).json({
    message: 'Company not found'
  });
}

    return res.json({
      success: true,
      message: 'Account activated successfully',
      // token: tenantToken,
      

// redirectUrl:
//   `${buildFrontendUrl(tenant, '/activate-success')}?token=${tenantToken}`

     redirectUrl: buildFrontendUrl(tenant, '/login')

    });

  } catch (err) {
    console.error('[activateAccount]', err);
    return res.status(500).json({
      message: 'Activation failed'
    });
  }
};


exports.updateTenant = async (req, res) => {
  try {
    const { id } = req.params;
    const ALLOWED = ['companyName', 'internalNotes', 'timezone'];
    const update  = {};

    for (const key of ALLOWED) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }

    if (update.timezone) {
      try { Intl.DateTimeFormat(undefined, { timeZone: update.timezone }); }
      catch { return res.status(400).json({ message: 'Invalid timezone' }); }
    }

    if (!Object.keys(update).length)
      return res.status(400).json({ message: 'No valid fields to update' });

    const tenant = await Tenant.findByIdAndUpdate(
      id, { $set: update }, { new: true, runValidators: true }
    );
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

    PlatformLog.create({
      userId: req.platformUser._id, tenantId: id,
      action: 'updateTenant', status: 'success', ip: req.ip,
      metadata: update,
    }).catch(() => {});

    return res.json({ success: true, data: tenant });
  } catch (err) {
    console.error('[updateTenant]', err);
    return res.status(500).json({ message: 'Failed to update tenant' });
  }
};




// GET /platform/tenants/storage-overview  (إجمالي المنصة + أعلى 20 شركة)
exports.getStorageOverview = async (req, res) => {
  try {
    const [platform, top] = await Promise.all([
      PlatformCounter.findById('storage').lean(),
      Tenant.find({ 'storage.usedBytes': { $gt: 0 } })
        .select('companyName storage storageQuotaBytesOverride').sort({ 'storage.usedBytes': -1 }).limit(20).lean(),
    ]);
    const cap = Number(process.env.STORAGE_PLATFORM_CAP_GB || 0) * 1073741824;
    res.json({
      usedBytes: platform?.usedBytes || 0, reservedBytes: platform?.reservedBytes || 0,
      capBytes: cap || null, percent: cap ? Math.round(((platform?.usedBytes || 0) / cap) * 100) : null,
      topTenants: top,
    });
  } catch (e) { console.error('[getStorageOverview]', e); res.status(500).json({ message: 'Failed to load storage' }); }
};

// GET /platform/tenants/:id/storage
exports.getTenantStorage = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    const tenant = await Tenant.findById(req.params.id).select('storage storageQuotaBytesOverride').lean();
    if (!tenant) return res.status(404).json({ message: 'Company not found' });

    const byCategory = await Attachment.aggregate([
      { $match: { tenantId: tenant._id, status: { $in: ['active', 'pending_delete'] } } },
      { $group: { _id: '$category', bytes: { $sum: '$size' }, files: { $sum: 1 } } },
      { $sort: { bytes: -1 } },
    ]);
    const quotaBytes = await getQuota(tenant);
    const used = tenant.storage?.usedBytes || 0;
    res.json({
      usedBytes: used, quotaBytes, fileCount: tenant.storage?.fileCount || 0,
      percent: quotaBytes ? Math.round((used / quotaBytes) * 100) : 0,
      override: tenant.storageQuotaBytesOverride ?? null, byCategory,
    });
  } catch (e) { console.error('[getTenantStorage]', e); res.status(500).json({ message: 'Failed to load storage' }); }
};

// PUT /platform/tenants/:id/storage-quota   body: { mb: number | null }   (null = رجوع للافتراضي)
exports.setTenantStorageQuota = async (req, res) => {
  try {
    const allowed = req.platformUser.role === 'owner_admin' || req.platformUser.permissions?.canManageSubscriptions === true;
    if (!allowed) return res.status(403).json({ message: 'Access denied' });
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const { mb } = req.body || {};
    let bytes = null;
    if (mb !== null) {
      if (!Number.isFinite(Number(mb)) || Number(mb) < 0 || Number(mb) > 1048576)
        return res.status(400).json({ message: 'mb must be between 0 and 1048576, or null' });
      bytes = Math.round(Number(mb) * 1048576);
    }
    const t = await Tenant.findByIdAndUpdate(req.params.id, { $set: { storageQuotaBytesOverride: bytes } }, { new: true, select: '_id' }).lean();
    if (!t) return res.status(404).json({ message: 'Company not found' });

    PlatformLog.create({ userId: req.platformUser._id, tenantId: t._id, action: 'updateStorageQuota', status: 'success', ip: req.ip, metadata: { mb } }).catch(() => {});
    res.json({ success: true });
  } catch (e) { console.error('[setTenantStorageQuota]', e); res.status(500).json({ message: 'Failed' }); }
};