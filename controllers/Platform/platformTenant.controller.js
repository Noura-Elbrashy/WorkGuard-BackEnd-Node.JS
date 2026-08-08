// //controllers/Platform/platformTenant.controller.js
// const Tenant = require('../../models/Tenant');
// const User = require('../../models/User');
// const TenantSettings = require('../../models/TenantSettings');
// const { generateSubdomain } = require('../../services/subdomain.service');
// const { sendAlert } = require('../../config/nodemailer');
// const crypto = require('crypto');

// exports.createTenant = async (req, res) => {
//   try {
//     const { companyName, adminName, adminEmail } = req.body;

//     if (!companyName || !adminEmail) {
//       return res.status(400).json({ message: 'Missing required fields' });
//     }

//     // 🔥 generate subdomain
//     let subdomain = generateSubdomain(companyName);

//     // 🔁 ensure unique
//     let exists = await Tenant.findOne({ subdomain });
//     let counter = 1;

//     while (exists) {
//       subdomain = `${subdomain}-${counter++}`;
//       exists = await Tenant.findOne({ subdomain });
//     }

//     // 🚀 create tenant
//     const tenant = await Tenant.create({
//       name: companyName,
//       companyName,
//       subdomain,
//       isActive: true,
//       status: 'active',
//       subscriptionPlan: 'trial',
//     });

//     // 🔐 temp password
//     const tempPassword = crypto.randomBytes(6).toString('hex');

//     // 👤 create admin user
//     const adminUser = await User.create({
//       tenantId: tenant._id,
//       name: adminName || 'Company Admin',
//       email: adminEmail,
//       password: tempPassword,
//       role: 'admin',
//       isActive: false,
//     });

//     // ⚙️ create settings
//     await TenantSettings.create({
//       tenantId: tenant._id,
//     });

//     // 🔗 activation link
//     const activationUrl = `http://${subdomain}.localhost:5173/activate`;

//     // 📧 send email
//     await sendAlert(
//       adminEmail,
//       'Welcome to WorkGuard',
//       `Hello ${adminName || ''},
      
// Your company has been created successfully.

// 🔗 Login URL:
// http://${subdomain}.localhost:5173

// 📧 Email: ${adminEmail}
// 🔑 Temporary Password: ${tempPassword}

// Please login and change your password immediately.`,
//       false,
//       tenant._id
//     );

//     res.status(201).json({
//       message: 'Company created successfully',
//       tenant: {
//         id: tenant._id,
//         name: tenant.name,
//         subdomain,
//       },
//     });

//   } catch (err) {
//     console.error('Create tenant error:', err);
//     res.status(500).json({ message: 'Failed to create company' });
//   }
// };


//--------------------------------------------------------------------

















// // controllers/Platform/platformTenant.controller.js
// const mongoose        = require('mongoose');
// const jwt             = require('jsonwebtoken');

// const Tenant          = require('../../models/Tenant');
// const User            = require('../../models/User');
// const TenantSettings  = require('../../models/TenantSettings');
// const Subscription    = require('../../models/SubscriptionPlan');
// const SubscriptionPlan= require('../../models/SubscriptionPlan');
// const PlatformLog = require('../../models/Platform/PlatformLog');


// const { generateSubdomain } = require('../../services/subdomain.service');
// const { sendAlert }         = require('../../config/nodemailer');
// const { buildFrontendUrl }  = require('../../helpers/urlBuilder');

// function validateCreateTenant({ companyName, adminEmail, adminName }) {
//   const errors = [];
//   if (!companyName?.trim())                   errors.push('companyName is required');
//   else if (companyName.trim().length < 2)     errors.push('companyName min 2 chars');
//   else if (companyName.trim().length > 100)   errors.push('companyName max 100 chars');
//   if (!adminEmail?.trim())                    errors.push('adminEmail is required');
//   else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim()))
//                                               errors.push('adminEmail is invalid');
//   if (adminName && adminName.trim().length > 100) errors.push('adminName max 100 chars');
//   return errors;
// }

// async function resolveUniqueSubdomain(companyName) {
//   const base = generateSubdomain(companyName);
//   let subdomain = base, counter = 1;
//   while (await Tenant.findOne({ subdomain }).lean()) {
//     subdomain = `${base}-${counter++}`;
//     if (counter > 100) throw new Error('Could not generate unique subdomain');
//   }
//   return subdomain;
// }

// /* ============================================================
//    CREATE TENANT
// ============================================================ */
// exports.createTenant = async (req, res) => {
//   const session = await mongoose.startSession();
//   try {
//     const { companyName, adminName, adminEmail, planSlug = 'trial' } = req.body;

//     const errors = validateCreateTenant({ companyName, adminEmail, adminName });
//     if (errors.length)
//       return res.status(400).json({ message: 'Validation failed', errors });

//     const normalizedEmail = adminEmail.trim().toLowerCase();

//     // ── Plan from DB ───────────────────────────────
//     const plan = await SubscriptionPlan.findOne({
//       slug: planSlug.toLowerCase(), isActive: true,
//     }).lean();
//     if (!plan)
//       return res.status(400).json({ message: `Plan "${planSlug}" not found or inactive` });

//     // ── Duplicate email ────────────────────────────
//     if (await User.findOne({ email: normalizedEmail }).lean())
//       return res.status(409).json({ message: 'Admin email already in use' });

//     const subdomain = await resolveUniqueSubdomain(companyName.trim());

//     let tenant, adminUser, subscription;

//     await session.withTransaction(async () => {
//       [tenant] = await Tenant.create([{
//         companyName: companyName.trim(), subdomain,
//         status: 'active', subscriptionPlan: plan.slug,
//         createdBy: req.platformUser._id,
//       }], { session });

//       const now = new Date();
//       const endDate = new Date(now);
//       endDate.setDate(endDate.getDate() + plan.durationDays);

//       [subscription] = await Subscription.create([{
//         tenantId: tenant._id, plan: plan.slug, isTrial: plan.isTrial,
//         status: 'active', price: plan.price, currency: plan.currency,
//         startDate: now, endDate,
//         paymentMethod: plan.price === 0 ? 'free'   : 'manual',
//         paymentStatus: plan.price === 0 ? 'paid'   : 'unpaid',
//         paidAt:        plan.price === 0 ? now       : null,
//         limits: plan.limits,
//         notes: `${plan.name} (${plan.durationDays}d)`,
//         createdBy: req.platformUser._id,
//       }], { session });

//       await Tenant.updateOne(
//         { _id: tenant._id },
//         { $set: { currentSubscription: subscription._id } },
//         { session }
//       );

//       const activationToken = jwt.sign(
//         { email: normalizedEmail }, process.env.JWT_SECRET, { expiresIn: '7d' }
//       );

//       [adminUser] = await User.create([{
//         tenantId: tenant._id,
//         name: adminName?.trim() || 'Company Admin',
//         email: normalizedEmail, role: 'admin',
//         adminScope: { type: 'GLOBAL', branches: [] },
//         isActive: false, activationToken,
//         activationTokenExpires: Date.now() + 7 * 24 * 60 * 60 * 1000,
//         workStartTime: '09:00', workEndTime: '17:00',
//         workingDaysNames: ['Sunday','Monday','Tuesday','Wednesday','Thursday'],
//         employmentStartDate: now,
//         employmentHistory: [{ startDate: now, status: 'active' }],
//         currentEmploymentStatus: 'active',
//         leaveYear: now.getFullYear(),
//       }], { session });

//       await TenantSettings.create([{ tenantId: tenant._id }], { session });

//       await PlatformLog.create([{
//         tenantId: tenant._id, userId: req.platformUser._id,
//         action: 'createTenant', status: 'success',
//         reason: `Created by ${req.platformUser.email}`,
//         metadata: { subdomain, adminEmail: normalizedEmail, planSlug: plan.slug, price: plan.price },
//       }], { session });
//     });

//     // Email outside transaction
//     const activationUrl = buildFrontendUrl(tenant, `/activate/${adminUser.activationToken}`);
//     await sendAlert(
//       normalizedEmail, 'Welcome to WorkGuard — Activate Your Account',
//       `<div style="font-family:Arial;padding:20px;max-width:600px">
//         <h2>Welcome to WorkGuard 🎉</h2>
//         <p>Dear ${adminUser.name}, your company <strong>${companyName}</strong> is ready.</p>
//         <table style="background:#f8f9fa;padding:16px;border-radius:8px;width:100%">
//           <tr><td><b>🌐 URL:</b></td><td>http://${subdomain}.localhost:5173</td></tr>
//           <tr><td><b>📦 Plan:</b></td><td>${plan.name} — ${plan.durationDays} days</td></tr>
//           <tr><td><b>💰 Price:</b></td><td>${plan.price} ${plan.currency}</td></tr>
//         </table>
//         <div style="text-align:center;margin:24px 0">
//           <a href="${activationUrl}" style="background:#3b82f6;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none">
//             Activate Account
//           </a>
//         </div>
//         <p style="color:#888;font-size:12px">Link valid for 7 days.</p>
//       </div>`, true, tenant._id
//     ).catch(e => console.error('[CreateTenant email]', e.message));

//     return res.status(201).json({
//       success: true,
//       message: 'Company created. Activation email sent.',
//       data: {
//         tenant:       { id: tenant._id, name: tenant.companyName, subdomain, loginUrl: `http://${subdomain}.localhost:5173` },
//         subscription: { id: subscription._id, plan: plan.name, price: plan.price, currency: plan.currency, endDate: subscription.endDate, isTrial: plan.isTrial },
//         admin:        { id: adminUser._id, name: adminUser.name, email: adminUser.email },
//       },
//     });

//   } catch (err) {
//     console.error('[createTenant]', err);
//     PlatformLog.create({ userId: req.platformUser._id, action: 'createTenant', status: 'error', reason: err.message }).catch(() => {});
//     if (err.code === 11000) return res.status(409).json({ message: 'Subdomain or email already exists' });
//     return res.status(500).json({ message: 'Failed to create company' });
//   } finally {
//     await session.endSession();
//   }
// };

// /* ============================================================
//    LIST TENANTS — with pagination + filters
// ============================================================ */
// exports.listTenants = async (req, res) => {
//   try {
//     const { page = 1, limit = 20, status, plan, search } = req.query;
//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 100);
//     const skip     = (pageNum - 1) * limitNum;

//     const query = {};
//     if (status) query.status = status;
//     if (plan)   query.subscriptionPlan = plan;
//     if (search) {
//       const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
//       query.$or  = [
//         { companyName: { $regex: safe, $options: 'i' } },
//         { subdomain:   { $regex: safe, $options: 'i' } },
//       ];
//     }

//     const [tenants, total] = await Promise.all([
//       Tenant.find(query)
//         .populate('currentSubscription', 'plan status endDate isTrial price currency')
//         .sort({ createdAt: -1 })
//         .skip(skip).limit(limitNum).lean(),
//       Tenant.countDocuments(query),
//     ]);

//     return res.json({
//       data: tenants,
//       pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
//     });
//   } catch (err) {
//     console.error('[listTenants]', err);
//     return res.status(500).json({ message: 'Failed to fetch companies' });
//   }
// };

// /* ============================================================
//    GET TENANT
// ============================================================ */
// exports.getTenant = async (req, res) => {
//   try {
//     const tenant = await Tenant.findById(req.params.id)
//       .populate('currentSubscription').lean();
//     if (!tenant) return res.status(404).json({ message: 'Company not found' });

//     const [adminCount, employeeCount, subscriptionHistory] = await Promise.all([
//       User.countDocuments({ tenantId: tenant._id, role: 'admin' }),
//       User.countDocuments({ tenantId: tenant._id }),
//       Subscription.find({ tenantId: tenant._id }).sort({ createdAt: -1 }).limit(10).lean(),
//     ]);

//     return res.json({ data: { ...tenant, adminCount, employeeCount, subscriptionHistory } });
//   } catch (err) {
//     console.error('[getTenant]', err);
//     return res.status(500).json({ message: 'Failed to fetch company' });
//   }
// };

// /* ============================================================
//    UPDATE STATUS
// ============================================================ */
// exports.updateTenantStatus = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { status, reason } = req.body;

//     if (!['active', 'suspended', 'inactive'].includes(status))
//       return res.status(400).json({ message: 'Invalid status' });

//     const tenant = await Tenant.findById(id);
//     if (!tenant) return res.status(404).json({ message: 'Company not found' });

//     const prev = tenant.status;
//     tenant.status = status;
//     await tenant.save();

//     PlatformLog.create({
//       tenantId: tenant._id, userId: req.platformUser._id,
//       action: 'updateTenantStatus', status: 'success',
//       reason: reason || `${prev} → ${status}`,
//     }).catch(() => {});

//     return res.json({ success: true, message: `Status → ${status}`, data: { id: tenant._id, status } });
//   } catch (err) {
//     console.error('[updateTenantStatus]', err);
//     return res.status(500).json({ message: 'Failed to update status' });
//   }
// };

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

// ✅ جديد — بدل بناء الـ Snapshot يدويًا وناقص هنا
const SubscriptionService = require('../../services/subscription/SubscriptionService');

const UsageService = require('../../services/subscription/UsageService');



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
      
// const workspaceUrl =
// `http://${subdomain}.${process.env.FRONTEND_BASE_DOMAIN}`;

const workspaceUrl =
`https://${subdomain}.${process.env.WORKGUARD_DOMAIN}`;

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
              Need help? <a href="mailto:support.workguard@gmail.com" style="color:#2563eb;text-decoration:none;">support.workguard@gmail.com</a>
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
// function dispatchActivationEmail({
//   tenant,
//   adminUser,
//   plan,
//   subscription,
//   subdomain,
// }) {
//   setImmediate(async () => {
//     try {
//       const activationUrl =
//         `http://localhost:5173/platform/activate/${adminUser.activationToken}`;

//       const workspaceUrl =
//         `http://${subdomain}.localhost:5173`;

//       await sendAlert(
//         adminUser.email,
//         `Welcome to WorkGuard • Activate Your Account`,
//         `
// <div style="background:#f4f7fb;padding:40px 0;font-family:Arial,Helvetica,sans-serif">

//   <div style="max-width:650px;margin:auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">

//     <div style="background:#2563eb;padding:28px;text-align:center">

//       <h1 style="margin:0;color:#ffffff;font-size:28px">
//         WorkGuard
//       </h1>

//       <p style="margin:10px 0 0;color:#dbeafe;font-size:15px">
//         Workforce Management Platform
//       </p>

//     </div>

//     <div style="padding:35px">

//       <h2 style="margin-top:0;color:#111827">
//         Welcome, ${adminUser.name} 👋
//       </h2>

//       <p style="font-size:15px;color:#374151;line-height:1.7">

//         Your company workspace has been successfully created on
//         <strong>WorkGuard</strong>.

//         <br><br>

//         You have been assigned as the
//         <strong>Company Administrator</strong>.

//         Please activate your account to set your password and access your dashboard.

//       </p>

//       <table
//         width="100%"
//         cellpadding="10"
//         style="
//           margin:30px 0;
//           border:1px solid #e5e7eb;
//           border-radius:8px;
//           background:#f9fafb;
//           font-size:14px;
//         ">

//         <tr>
//           <td width="180"><strong>Company</strong></td>
//           <td>${tenant.companyName}</td>
//         </tr>

//         <tr>
//           <td><strong>Administrator</strong></td>
//           <td>${adminUser.name}</td>
//         </tr>

//         <tr>
//           <td><strong>Email</strong></td>
//           <td>${adminUser.email}</td>
//         </tr>

//         <tr>
//           <td><strong>Subdomain</strong></td>
//           <td>${subdomain}</td>
//         </tr>

//         <tr>
//           <td><strong>Workspace URL</strong></td>
//           <td>${workspaceUrl}</td>
//         </tr>

//         <tr>
//           <td><strong>Plan</strong></td>
//           <td>${plan.name}</td>
//         </tr>

//         <tr>
//           <td><strong>Subscription</strong></td>
//           <td>${plan.durationDays} Days</td>
//         </tr>

//         <tr>
//           <td><strong>Price</strong></td>
//           <td>${subscription.price.toLocaleString()} ${subscription.currency}</td>
//         </tr>

//         <tr>
//           <td><strong>Valid Until</strong></td>
//           <td>${new Date(subscription.endDate).toLocaleDateString("en-GB")}</td>
//         </tr>

//       </table>

//       <div style="text-align:center;margin:35px 0">

//         <a
//           href="${activationUrl}"
//           style="
//             display:inline-block;
//             background:#2563eb;
//             color:white;
//             text-decoration:none;
//             padding:15px 34px;
//             border-radius:8px;
//             font-size:16px;
//             font-weight:bold;
//           ">
//           Activate Account
//         </a>

//       </div>

//       <p style="font-size:14px;color:#4b5563">

//         This activation link will expire in
//         <strong>7 days</strong>.

//       </p>

//       <p style="font-size:14px;color:#4b5563">

//         If the button doesn't work, copy and paste this link into your browser:

//       </p>

//       <p style="word-break:break-all;color:#2563eb;font-size:13px">

//         ${activationUrl}

//       </p>

//       <hr style="margin:35px 0;border:none;border-top:1px solid #e5e7eb">

//       <h3 style="margin-top:0;color:#111827">
//         After activation you'll be able to
//       </h3>

//       <ul style="line-height:2;color:#374151">

//         <li>Access your company dashboard</li>

//         <li>Manage employees and administrators</li>

//         <li>Create branches and departments</li>

//         <li>Configure attendance policies</li>

//         <li>View reports and analytics</li>

//       </ul>

//     </div>

//     <div
//       style="
//         background:#f9fafb;
//         border-top:1px solid #e5e7eb;
//         padding:20px;
//         text-align:center;
//         color:#6b7280;
//         font-size:13px;
//       ">

//       Need help?

//       <br>

//       support.workguard@gmail.com

//       <br><br>

//       © ${new Date().getFullYear()} WorkGuard

//     </div>

//   </div>

// </div>
// `,
//         true,
//         tenant._id,
//       );

//     } catch (e) {
//       console.error('[dispatchActivationEmail]', e.message);
//     }
//   });
// }

function signTenantToken(user) {
  return jwt.sign(
    {
      userId: user._id,
      tenantId: user.tenantId,
      role: user.role,
      type: 'tenant', // 🔥 أهم حاجة
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );
}

/* ═══════════════════════════
   STATS  — single DB round-trip
   GET /platform/tenants/stats
═══════════════════════════ */

// exports.getTenantStats = async (req, res) => {
//   try {
//     const [facetArr, planCount, recent] = await Promise.all([
//       Tenant.aggregate([
//         {
//           $facet: {
//             byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
//             byPlan:   [{ $group: { _id: '$subscriptionPlan', count: { $sum: 1 } } }],
//             total:    [{ $count: 'n' }],
//           },
//         },
//       ]),
//       SubscriptionPlan.countDocuments({ isActive: true }),
//       Tenant.find()
//         .sort({ createdAt: -1 })
//         .limit(5)
//         .lean(),
//     ]);

//     const facet = facetArr[0] || {};

//     const statusMap = Object.fromEntries(
//       (facet.byStatus || []).map(s => [s._id, s.count])
//     );

//     const planMap = Object.fromEntries(
//       (facet.byPlan || []).map(p => [p._id, p.count])
//     );

//     return res.json({
//       total:     facet.total?.[0]?.n || 0,
//       active:    statusMap.active    || 0,
//       suspended: statusMap.suspended || 0,
//       inactive:  statusMap.inactive  || 0,
//       plans:     planCount,
//       byPlan:    planMap,
//       recent:    recent || [],
//     });

//   } catch (err) {
//     console.error('[getTenantStats]', err);
//     return res.status(500).json({ message: 'Failed to fetch stats' });
//   }
// };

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
// exports.getTenant = async (req, res) => {
//   try {
//     // ✅ 4 queries in parallel
//     const [tenant, adminCount, employeeCount, subHistory] = await Promise.all([
//       Tenant.findById(req.params.id).populate('currentSubscription').lean(),
//       User.countDocuments({ tenantId: req.params.id, role: 'admin' }),
//       User.countDocuments({ tenantId: req.params.id }),
//       TenantSubscription.find({ tenantId: req.params.id }).sort({ createdAt: -1 }).limit(10).lean(),
//     ]);

//     if (!tenant) return res.status(404).json({ message: 'Company not found' });
exports.getTenant = async (req, res) => {
  try {
    // ✅ استخدام UsageService بدل الحساب المباشر — نفس مصدر الحقيقة
    // المستخدم في فحص الحدود وحساب التجديد (لا يجوز يبقى فيه مصدرين مختلفين)
    // const [tenant, usage, subHistory,totalEmployees,
    // totalAdmins,]
    
    const [
    tenant,
    billing,
    subHistory,
    totalEmployees,
    totalAdmins,
] = await Promise.all([
      Tenant.findById(req.params.id).populate('currentSubscription').lean(),

      // UsageService.getUsageSnapshot(req.params.id),

      TenantBillingService.getTenantBillingSummary(
    req.params.id
),

      TenantSubscription.find({ tenantId: req.params.id }).sort({ createdAt: -1 }).limit(10).lean(),

       User.countDocuments({ tenantId: req.params.id }),
    User.countDocuments({
        tenantId: req.params.id,
        role: 'admin'
    }),

    ]);

    if (!tenant) return res.status(404).json({ message: 'Company not found' });

    return res.json({
      data: {
        ...tenant,
        // ✅ نفس القيم القديمة بالاسم (توافق مع الفرونت الحالي) لكن محسوبة صح دلوقتي
        adminCount: billing.usage.admins,
employeeCount: billing.usage.employees,
branchCount: billing.usage.branches,
         
        usage:billing.usage,
        billing,
         totalEmployees,
   totalAdmins,
        subHistory,
      },
    });
  } catch (err) {
    console.error('[getTenant]', err);
    return res.status(500).json({ message: 'Failed to fetch company' });
  //   return res.json({ data: { ...tenant, adminCount, employeeCount, subHistory } });
  // } catch (err) {
  //   console.error('[getTenant]', err);
  //   return res.status(500).json({ message: 'Failed to fetch company' });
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
          isActive: false,
          activationToken,
          activationTokenExpires: now.getTime() + 7 * MS_PER_DAY,
          workStartTime: '09:00',
          workEndTime: '17:00',
          workingDaysNames: ['Sunday','Monday','Tuesday','Wednesday','Thursday'],
          employmentStartDate: now,
          employmentHistory: [{ startDate: now, status: 'active' }],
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
           loginUrl: 
           
`https://${subdomain}.${process.env.WORKGUARD_DOMAIN}`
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
    if (status === 'suspended' || status === 'inactive') {
      await User.updateMany(
        { tenantId },
        { $set: { isActive: false } }
      );
    }

    if (status === 'active') {
      await User.updateMany(
        { tenantId },
        { $set: { isActive: true } }
      );
    }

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
    const tenantToken = signTenantToken(user);

    const tenant = await Tenant.findById(user.tenantId).select('subdomain');

    return res.json({
      success: true,
      message: 'Account activated successfully',
      token: tenantToken,
       redirectUrl:
        `http://${tenant.subdomain}.${process.env.FRONTEND_BASE_DOMAIN}/activate-success?token=${tenantToken}`
      // redirectUrl:
      //   `http://${tenant.subdomain}.localhost:5173/activate-success?token=${tenantToken}`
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


// // controllers/Platform/platformTenant.controller.js


// const mongoose        = require('mongoose');
// const jwt             = require('jsonwebtoken');

// const Tenant          = require('../../models/Tenant');
// const User            = require('../../models/User');
// const TenantSettings  = require('../../models/TenantSettings');
// const TenantSubscription    = require('../../models/Platform/TenantSubscription');
// const SubscriptionPlan= require('../../models/Platform/SubscriptionPlan');
// const PlatformLog     = require('../../models/Platform/PlatformLog');





// const { generateSubdomain } = require('../../services/subdomain.service');
// const { sendAlert }         = require('../../config/nodemailer');
// const { buildFrontendUrl }  = require('../../helpers/urlBuilder');

// /* ═══════════════════════════
//    CONSTANTS
// ═══════════════════════════ */
// const EMAIL_RE       = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// const STATUS_ALLOWED = new Set(['active', 'suspended', 'inactive']);
// const MS_PER_DAY     = 86_400_000;




// /* ═══════════════════════════
//    PURE HELPERS
// ═══════════════════════════ */
// function validateCreatePayload({ companyName, adminEmail, adminName }) {
//   const errs = [];
//   const name = companyName?.trim();
//   if (!name || name.length < 2 || name.length > 100)
//     errs.push('companyName: 2–100 chars required');
//   if (!adminEmail?.trim() || !EMAIL_RE.test(adminEmail))
//     errs.push('adminEmail: valid email required');
//   if (adminName && adminName.trim().length > 100)
//     errs.push('adminName: max 100 chars');
//   return errs;
// }

// /**
//  * Resolve unique subdomain using ONE aggregation instead of N+1 queries.
//  */
// async function resolveSubdomain(companyName) {
//   const base  = generateSubdomain(companyName.trim());
//   const taken = new Set(
//     await Tenant.distinct('subdomain', { subdomain: new RegExp(`^${base}(-\\d+)?$`) })
//   );

//   if (!taken.has(base)) return base;
//   for (let i = 1; i <= 999; i++) {
//     const c = `${base}-${i}`;
//     if (!taken.has(c)) return c;
//   }
//   throw new Error('Cannot generate unique subdomain');
// }

// /**
//  * Fire-and-forget activation email — never blocks response.
//  */
// function dispatchActivationEmail({ tenant, adminUser, plan, subdomain }) {
//   setImmediate(async () => {
//     try {
//       const url = `http://localhost:5173/platform/activate/${adminUser.activationToken}`;

//       await sendAlert(
//         adminUser.email,
//         'Welcome to WorkGuard — Activate Your Account',
//         `<div style="font-family:Arial,sans-serif;max-width:600px;padding:24px">
//           <h2>Welcome 🎉</h2>
//           <p>Company <strong>${tenant.companyName}</strong> is ready.</p>
//           <table style="background:#f8f9fa;padding:16px;border-radius:8px;width:100%;border-collapse:collapse">
//             <tr><td><b>🌐 URL</b></td><td>http://${subdomain}.localhost:5173</td></tr>
//             <tr><td><b>📦 Plan</b></td><td>${plan.name} (${plan.durationDays}d)</td></tr>
//             <tr><td><b>💰 Price</b></td><td>${plan.price} ${plan.currency}</td></tr>
//           </table>
//           <div style="text-align:center;margin:24px 0">
//             <a href="${url}" style="background:#3b82f6;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:bold">
//               Activate Account
//             </a>
//           </div>
//           <p style="color:#888;font-size:12px">Link valid 7 days.</p>
//         </div>`,
//         true,
//         tenant._id,
//       );
//     } catch (e) {
//       console.error('[dispatchActivationEmail]', e.message);
//     }
//   });
// }

// //helper
// function signTenantToken(user) {
//   return jwt.sign(
//     {
//       userId: user._id,
//       tenantId: user.tenantId,
//       role: user.role,
//       type: 'tenant', // 🔥 أهم حاجة
//     },
//     process.env.JWT_SECRET,
//     { expiresIn: '1d' }
//   );
// }

// /* ═══════════════════════════
//    STATS  — single DB round-trip
//    GET /platform/tenants/stats
// ═══════════════════════════ */

// exports.getTenantStats = async (req, res) => {
//   try {
//     const [facetArr, planCount, recent] = await Promise.all([
//       Tenant.aggregate([
//         {
//           $facet: {
//             byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
//             byPlan:   [{ $group: { _id: '$subscriptionPlan', count: { $sum: 1 } } }],
//             total:    [{ $count: 'n' }],
//           },
//         },
//       ]),
//       SubscriptionPlan.countDocuments({ isActive: true }),
//       Tenant.find()
//         .sort({ createdAt: -1 })
//         .limit(5)
//         .lean(),
//     ]);

//     const facet = facetArr[0] || {};

//     const statusMap = Object.fromEntries(
//       (facet.byStatus || []).map(s => [s._id, s.count])
//     );

//     const planMap = Object.fromEntries(
//       (facet.byPlan || []).map(p => [p._id, p.count])
//     );

//     return res.json({
//       total:     facet.total?.[0]?.n || 0,
//       active:    statusMap.active    || 0,
//       suspended: statusMap.suspended || 0,
//       inactive:  statusMap.inactive  || 0,
//       plans:     planCount,
//       byPlan:    planMap,
//       recent:    recent || [],
//     });

//   } catch (err) {
//     console.error('[getTenantStats]', err);
//     return res.status(500).json({ message: 'Failed to fetch stats' });
//   }
// };
// /* ═══════════════════════════
//    LIST TENANTS
//    GET /platform/tenants
// ═══════════════════════════ */
// exports.listTenants = async (req, res) => {
//   try {
//     const page  = Math.max(parseInt(req.query.page,  10) || 1, 1);
//     const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
//     const skip  = (page - 1) * limit;

//     const filter = {};
//     if (req.query.status) filter.status           = req.query.status;
//     if (req.query.plan)   filter.subscriptionPlan = req.query.plan;
//     if (req.query.search) {
//       const safe = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
//       filter.$or = [
//         { companyName: { $regex: safe, $options: 'i' } },
//         { subdomain:   { $regex: safe, $options: 'i' } },
//       ];
//     }

//     // ✅ count + data in parallel
//     const [data, total] = await Promise.all([
//       Tenant.find(filter)
//         .select('companyName subdomain status subscriptionPlan currentSubscription createdAt')
//         .populate('currentSubscription', 'planSlug  status endDate isTrial price currency')
//         .sort({ createdAt: -1 })
//         .skip(skip).limit(limit)
//         .lean(),
//       Tenant.countDocuments(filter),
//     ]);

//     return res.json({
//       data,
//       pagination: { page, limit, total, pages: Math.ceil(total / limit) },
//     });
//   } catch (err) {
//     console.error('[listTenants]', err);
//     return res.status(500).json({ message: 'Failed to fetch companies' });
//   }
// };

// /* ═══════════════════════════
//    GET TENANT
//    GET /platform/tenants/:id
// ═══════════════════════════ */
// exports.getTenant = async (req, res) => {
//   try {
//     // ✅ 4 queries in parallel
//     const [tenant, adminCount, employeeCount, subHistory] = await Promise.all([
//       Tenant.findById(req.params.id).populate('currentSubscription').lean(),
//       User.countDocuments({ tenantId: req.params.id, role: 'admin' }),
//       User.countDocuments({ tenantId: req.params.id }),
//       TenantSubscription.find({ tenantId: req.params.id }).sort({ createdAt: -1 }).limit(10).lean(),
//     ]);

//     if (!tenant) return res.status(404).json({ message: 'Company not found' });

//     return res.json({ data: { ...tenant, adminCount, employeeCount, subHistory } });
//   } catch (err) {
//     console.error('[getTenant]', err);
//     return res.status(500).json({ message: 'Failed to fetch company' });
//   }
// };

// /* ═══════════════════════════
//    CREATE TENANT
//    POST /platform/tenants
// ═══════════════════════════ */

// exports.createTenant = async (req, res) => {
//   const session = await mongoose.startSession();

//   try {
//     const { companyName, adminName, adminEmail, planSlug = 'trial',timezone } = req.body;

//     // ── 1. Validation ─────────────────────────────
//     const errs = validateCreatePayload({ companyName, adminEmail, adminName });
//     if (errs.length) {
//       return res.status(400).json({ message: 'Validation failed', errors: errs });
//     }

//     const email = adminEmail.trim().toLowerCase();
// const tz = timezone || 'UTC';

// try {
//   Intl.DateTimeFormat(undefined, { timeZone: tz });
// } catch {
//   return res.status(400).json({ message: 'Invalid timezone' });
// }

//     // ── 2. Pre-checks ─────────────────────────────
//     const plan = await SubscriptionPlan.findOne({
//       slug: planSlug.toLowerCase(),
//       isActive: true
//     }).lean();

//     if (!plan) {
//       return res.status(400).json({
//         message: `Plan "${planSlug}" not found or inactive`
//       });
//     }

//     // ── 3. Generate subdomain ─────────────────────
//     const subdomain = await resolveSubdomain(companyName);

//     // ── 4. Transaction ────────────────────────────
//     const result = await session.withTransaction(async () => {

//       const now = new Date();
//       const endDate = new Date(now.getTime() + plan.durationDays * MS_PER_DAY);

//       const activationToken = jwt.sign(
//         { email },
//         process.env.JWT_SECRET,
//         { expiresIn: '7d' }
//       );

//       // ✅ STEP 1: Create tenant
//       const [tenantDoc] = await Tenant.create([{
//         companyName: companyName.trim(),
//         subdomain,
//         status: 'active',
//         subscriptionPlan: plan.slug,
//         createdBy: req.platformUser._id,
//          timezone:tz,
//       }], { session });

//       // ✅ STEP 2: Create subscription + admin
//       const [[subscriptionDoc], [adminDoc]] = await Promise.all([

//         TenantSubscription.create([{
//           tenantId: tenantDoc._id,
//           planId: plan._id,
//           planSlug: plan.slug,
//           isTrial: plan.isTrial,
//           status: 'active',
//           price: plan.price,
//           currency: plan.currency,
//           startDate: now,
//           endDate,
//           paymentMethod: plan.price === 0 ? 'free' : 'manual',
//           paymentStatus: plan.price === 0 ? 'paid' : 'unpaid',
//           paidAt: plan.price === 0 ? now : null,
//           limits: plan.limits,
//           notes: `${plan.name} (${plan.durationDays}d)`,
//           createdBy: req.platformUser._id,
//         }], { session }),

//         User.create([{
//           tenantId: tenantDoc._id,
//           name: adminName?.trim() || 'Company Admin',
//           email,
//           role: 'admin',
//           adminScope: { type: 'GLOBAL', branches: [] },
//           isActive: false,
//           activationToken,
//           activationTokenExpires: now.getTime() + 7 * MS_PER_DAY,
//           workStartTime: '09:00',
//           workEndTime: '17:00',
//           workingDaysNames: ['Sunday','Monday','Tuesday','Wednesday','Thursday'],
//           employmentStartDate: now,
//           employmentHistory: [{ startDate: now, status: 'active' }],
//           currentEmploymentStatus: 'active',
//           leaveYear: now.getFullYear(),
//         }], { session }),

//       ]);

//       // ✅ STEP 3: Updates
//       await Promise.all([
//         Tenant.updateOne(
//           { _id: tenantDoc._id },
//           { $set: { currentSubscription: subscriptionDoc._id } },
//           { session }
//         ),

//         TenantSettings.create([{ tenantId: tenantDoc._id }], { session }),

//         PlatformLog.create([{
//           userId: req.platformUser._id,
//           tenantId: tenantDoc._id,
//           action: 'createTenant',
//           status: 'success',
//           ip: req.ip,
//           reason: `Created by ${req.platformUser.email}`,
//           metadata: {
//             subdomain,
//             adminEmail: email,
//             planSlug: plan.slug
//           },
//         }], { session }),
//       ]);

//       return {
//         tenant: tenantDoc,
//         subscription: subscriptionDoc,
//         adminUser: adminDoc,
//       };
//     });

//     if (!result) throw new Error('Transaction failed');

//     const { tenant, subscription, adminUser } = result;

//     // ── 5. Email ────────────────────────────────
//     dispatchActivationEmail({ tenant, adminUser, plan, subdomain });

//     // ── 6. Response ─────────────────────────────
//     return res.status(201).json({
//       success: true,
//       message: 'Company created. Activation email sent.',
//       data: {
//         tenant: {
//           id: tenant._id,
//           name: tenant.companyName,
//           subdomain,
//           loginUrl: `http://${subdomain}.localhost:5173`,
//         },
//         subscription: {
//           id: subscription._id,
//           plan: plan.name,
//           price: plan.price,
//           currency: plan.currency,
//           endDate: subscription.endDate,
//           isTrial: plan.isTrial,
//         },
//         admin: {
//           id: adminUser._id,
//           name: adminUser.name,
//           email: adminUser.email,
//         },
//       },
//     });

//   } catch (err) {
//     console.error('[createTenant]', err);

//     PlatformLog.create({
//       userId: req.platformUser?._id,
//       action: 'createTenant',
//       status: 'error',
//       ip: req.ip,
//       reason: err.message,
//     }).catch(() => {});

//     if (err.code === 11000) {
//       return res.status(409).json({
//         message: 'Email already exists (user already registered)'
//       });
//     }

//     return res.status(500).json({
//       message: 'Failed to create company'
//     });

//   } finally {
//     await session.endSession();
//   }
// };

// /* ═══════════════════════════
//    UPDATE STATUS
//    PATCH /platform/tenants/:id/status
// ═══════════════════════════ */

// exports.updateTenantStatus = async (req, res) => {
//   try {
//     const { status, reason ,companyName, timezone,} = req.body;
//     const tenantId = req.params.id;

//     if (!STATUS_ALLOWED.has(status))
//       return res.status(400).json({ message: `status must be: ${[...STATUS_ALLOWED].join(' | ')}` });

//     const tenant = await Tenant.findByIdAndUpdate(
//       tenantId,
//       { $set: { status } },
//       { new: true, runValidators: true, select: '_id companyName status' }
//     ).lean();

//     if (!tenant) return res.status(404).json({ message: 'Company not found' });

//     if (timezone) {
//   try {
//     Intl.DateTimeFormat(undefined, { timeZone: timezone });
//   } catch {
//     return res.status(400).json({ message: 'Invalid timezone' });
//   }
// }

//     // 🔥 أهم جزء
//     if (status === 'suspended' || status === 'inactive') {
//       await User.updateMany(
//         { tenantId },
//         { $set: { isActive: false } }
//       );
//     }

//     if (status === 'active') {
//       await User.updateMany(
//         { tenantId },
//         { $set: { isActive: true } }
//       );
//     }

//     PlatformLog.create({
//       userId: req.platformUser._id,
//       tenantId: tenant._id,
//       action: 'updateTenantStatus',
//       status: 'success',
//       ip: req.ip,
//       reason: reason || `→ ${status}`,
//     }).catch(() => {});

//     return res.json({ success: true, data: tenant });

//   } catch (err) {
//     console.error('[updateTenantStatus]', err);
//     return res.status(500).json({ message: 'Failed to update status' });
//   }
// };


// exports.activateAccount = async (req, res) => {
//   try {
//     const { token, password } = req.body;

   

//     if (!token || !password) {
//       return res.status(400).json({
//         message: 'Token and password are required'
//       });
//     }

//     // ✅ password validation
//     if (!/(?=.*[A-Z])(?=.*\d).{8,}/.test(password)) {
//       return res.status(400).json({
//         message: 'Password must be at least 8 chars, include uppercase and number'
//       });
//     }

//     // ✅ verify token
//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//       // console.log('✅ DECODED:', decoded);
//     } catch (err) {
//       // console.log('❌ JWT ERROR:', err.message);
//       return res.status(400).json({
//         message: 'Invalid or expired token'
//       });
//     }

//     // ✅ find user
//     const user = await User.findOne({
//       email: decoded.email,
//       activationToken: token,
//       activationTokenExpires: { $gt: Date.now() },
//     }).select('+password');

//     // console.log('👤 USER FOUND:', user);

//     if (!user) {
//       return res.status(400).json({
//         message: 'Invalid or expired activation link'
//       });
//     }

//     // ✅ activate user
//     user.password = password;
//     user.isActive = true;
//     user.activationToken = undefined;
//     user.activationTokenExpires = undefined;

//     await user.save();

//     // ✅ generate tenant token
//     const tenantToken = signTenantToken(user);

//     const tenant = await Tenant.findById(user.tenantId).select('subdomain');

//     // console.log('🏢 TENANT:', tenant);

//     return res.json({
//       success: true,
//       message: 'Account activated successfully',
//       token: tenantToken,
//       redirectUrl: 
      
//       `http://${tenant.subdomain}.localhost:5173/activate-success?token=${tenantToken}`
//     });

//   } catch (err) {
//     console.error('[activateAccount]', err);
//     return res.status(500).json({
//       message: 'Activation failed'
//     });
//   }
// };


// exports.updateTenant = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const ALLOWED = ['companyName', 'internalNotes', 'timezone'];
//     const update  = {};

//     for (const key of ALLOWED) {
//       if (req.body[key] !== undefined) update[key] = req.body[key];
//     }

//     if (update.timezone) {
//       try { Intl.DateTimeFormat(undefined, { timeZone: update.timezone }); }
//       catch { return res.status(400).json({ message: 'Invalid timezone' }); }
//     }

//     if (!Object.keys(update).length)
//       return res.status(400).json({ message: 'No valid fields to update' });

//     const tenant = await Tenant.findByIdAndUpdate(
//       id, { $set: update }, { new: true, runValidators: true }
//     );
//     if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

//     PlatformLog.create({
//       userId: req.platformUser._id, tenantId: id,
//       action: 'updateTenant', status: 'success', ip: req.ip,
//       metadata: update,
//     }).catch(() => {});

//     return res.json({ success: true, data: tenant });
//   } catch (err) {
//     console.error('[updateTenant]', err);
//     return res.status(500).json({ message: 'Failed to update tenant' });
//   }
// };

