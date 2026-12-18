/* ============================================================
   controllers/salaryAdvance.controller.js
   سلف الرواتب — Multi-tenant، tenantId صريح في كل query
   (tenant.plugin بيفلتر بس لو options._tenantId متحط، فمش بنعتمد عليه)

   Endpoints (base: /api/salary-advances):
     GET    /settings          → إعدادات السلف للشركة (أي أدمن)
     PUT    /settings          → تعديل الإعدادات (GLOBAL admin فقط)
     GET    /my                → الموظف يشوف سلفه (read-only، DTO whitelist)
     GET    /                  → قائمة (scoped)
     GET    /:id               → تفاصيل
     POST   /                  → إنشاء + اعتماد
     PATCH  /:id/disburse      → تسجيل الصرف (+ تحديث السلف في drafts الرواتب تلقائيًا)
     PATCH  /:id/cancel        → إلغاء / تسوية موثقة (+ تحديث drafts تلقائيًا)

   الخصم نفسه: calcPayrollForUser (قراءة فقط) → ويتثبّت وقت approve الـ payroll.
   ============================================================ */

const mongoose      = require('mongoose');
const SalaryAdvance = require('../models/SalaryAdvance');
const PayrollRun    = require('../models/PayrollRun');
const User          = require('../models/User');
const Log           = require('../models/Log');
const scopeGuard    = require('../security/scopeGuard');
const { isWorkforceMember } = require('../helpers/workforce');
const { attachUserAvatars } = require('../services/profilePicture.service');
const {
  toCents,
  sumCents,
  //addMonths,
  refreshDraftRunsForUser,
} = require('../helpers/payroll/salaryAdvanceCore');
const {
  ADVANCE_SETTINGS_DEFAULTS,
  ADVANCE_SETTINGS_LIMITS,
  getAdvanceSettings,
  validateAdvanceSettingsPatch,
  updateAdvanceSettings,
} = require('../helpers/payroll/advanceSettings');

const {
  validateAndBuildInstallments,
  periodsFilter,            // لسه مستخدمة في disburseAdvance
} = require('../helpers/payroll/advanceInstallments');

const AdvanceNotification = require('../services/notifications/advances/salaryAdvanceNotification.service');
 

const MY_PAGE_SIZE = 10;
const MAX_LIMIT            = 50;
const QUERY_TIMEOUT_MS     = 5000;
const SETTLEMENT_METHODS   = ['written_off', 'repaid_cash', 'final_settlement'];
const DISBURSEMENT_METHODS = ['cash', 'bank_transfer', 'other'];

/* ─────────────── helpers ─────────────── */

// آخر قسط بياخد فرق التقريب → المجموع = المبلغ بالظبط
// const buildInstallments = (amountCents, count, startYear, startMonth) => {
//   const base = Math.floor(amountCents / count);
//   return Array.from({ length: count }, (_, i) => ({
//     ...addMonths(startYear, startMonth, i),
//     amount: (i === count - 1 ? amountCents - base * (count - 1) : base) / 100,
//     status: 'scheduled',
//   }));
// };

// const periodsFilter = (installments) =>
//   installments.map((i) => ({ 'period.year': i.year, 'period.month': i.month }));

const audit = (req, action, metadata, reason) =>
  Log.create({
    tenantId: req.tenantId,
    userId:   req.user._id,
    action,
    status:   'success',
    reason,
    metadata,
  }).catch((err) => console.error(`[SalaryAdvance] audit "${action}" failed:`, err.message));

// بعد صرف/إلغاء سلفة: drafts الرواتب المتأثرة بتتحدّث تلقائيًا (السلف بس، من غير regenerate).
// فشل التحديث ما بيفشّلش العملية الأساسية — فحص الـ approve هو خط الدفاع الأخير.
async function refreshAffectedDrafts(tenantId, userId, installments) {
  try {
    const { refreshed, conflicts } = await refreshDraftRunsForUser({
      tenantId,
      userId,
      periods: installments.map((i) => ({ year: i.year, month: i.month })),
    });
    return { refreshedDraftRuns: refreshed, draftRefreshConflicts: conflicts };
  } catch (err) {
    console.error('[SalaryAdvance] draft refresh failed:', err.message);
    return { refreshedDraftRuns: 0, draftRefreshConflicts: 0, draftRefreshFailed: true };
  }
}

// نفس قواعد protectAdminActions، بس على الموظف المستهدف بعد ما نعرفه
// (الميدل وير بيعتبر params.id = user id، وده غلط لروتات /:id هنا)
function assertCanManageUser(req, target) {
  const admin = req.user;
  if (scopeGuard.isGlobalAdmin(admin)) return null;
  if (String(target._id) === String(admin._id))
    return { status: 403, message: 'Branch admin cannot perform actions on themselves' };
  if (target.role === 'admin')
    return { status: 403, message: 'You cannot manage another admin' };
  if (!scopeGuard.userWithinScope(admin, target))
    return { status: 403, message: 'User outside your scope' };
  return null;
}

// const toAdminDTO = (a) => ({
//   _id:               a._id,
//   user:              a.user,
//   amount:            a.amount,
//   installmentsCount: a.installmentsCount,
//   startPeriod:       a.startPeriod,
//   status:            a.status,
//   reason:            a.reason,
//   installments:      a.installments,
//   deductedAmount:    sumCents(a.installments, 'deducted', 'deductedAmount') / 100,
//   remainingAmount:
//     a.status === 'cancelled'
//       ? a.cancellation?.remainingAmount ?? 0
//       : sumCents(a.installments, 'scheduled') / 100,
//   approvedBy:         a.approvedBy,
//   approvedAt:         a.approvedAt,
//   disbursedBy:        a.disbursedBy,
//   disbursedAt:        a.disbursedAt,
//   disbursementMethod: a.disbursementMethod,
//   disbursementNote:   a.disbursementNote,
//   cancellation:       a.status === 'cancelled' ? a.cancellation : undefined,
//   createdAt:          a.createdAt,
// });

// // DTO الموظف: field by field (مفيش تسريب تلقائي لأي حقل جديد)
// const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
// const toMyDTO = (a) => ({
//   _id:               a._id,
//   amount:            n(a.amount),
//   installmentsCount: n(a.installmentsCount),
//   startPeriod:       { year: n(a.startPeriod?.year), month: n(a.startPeriod?.month) },
//   status:            a.status,
//   disbursedAt:       a.disbursedAt || null,
//   installments: (a.installments || []).map((i) => ({
//     year: n(i.year), month: n(i.month), amount: n(i.amount),
//     deductedAmount: n(i.deductedAmount), carriedAmount: n(i.carriedAmount),
//     status: i.status,
//   })),
//   deductedAmount:  sumCents(a.installments, 'deducted', 'deductedAmount') / 100,
//   remainingAmount: a.status === 'disbursed' ? sumCents(a.installments, 'scheduled') / 100 : 0,
// });


const toAdminDTO = (a) => ({
  _id:               a._id,
  user:              a.user,
  amount:            a.amount,
  installmentsCount: a.installmentsCount,
  startPeriod:       a.startPeriod?.year ? a.startPeriod : null,
  status:            a.status,
  reason:            a.reason,
  source:            a.requestedBy ? 'employee_request' : 'admin',
  requestedBy:       a.requestedBy || null,
  requestedAt:       a.requestedAt || null,
  preferredInstallments: a.preferredInstallments ?? null,
  installments:      a.installments,
  deductedAmount:    sumCents(a.installments, 'deducted', 'deductedAmount') / 100,
  remainingAmount:
    a.status === 'cancelled'
      ? a.cancellation?.remainingAmount ?? 0
      : sumCents(a.installments, 'scheduled') / 100,
  approvedBy:         a.approvedBy,
  approvedAt:         a.approvedAt,
  rejection:          a.status === 'rejected' ? a.rejection : undefined,
  disbursedBy:        a.disbursedBy,
  disbursedAt:        a.disbursedAt,
  disbursementMethod: a.disbursementMethod,
  disbursementNote:   a.disbursementNote,
  cancellation:       a.status === 'cancelled' ? a.cancellation : undefined,
  createdAt:          a.createdAt,
});

// DTO الموظف: field by field (مفيش تسريب تلقائي لأي حقل جديد)
const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const toMyDTO = (a) => ({
  _id:               a._id,
  amount:            n(a.amount),
  installmentsCount: a.installmentsCount ? n(a.installmentsCount) : null,
  startPeriod:       a.startPeriod?.year
    ? { year: n(a.startPeriod.year), month: n(a.startPeriod.month) }
    : null,
  status:            a.status,
  reason:            a.reason || null,
  requestedAt:       a.requestedAt || null,
  preferredInstallments: a.preferredInstallments ?? null,
  // سبب الرفض بيتعرض للموظف (عكس سبب الإلغاء الداخلي)
  rejectionReason:   a.status === 'rejected' ? a.rejection?.reason || null : null,
  disbursedAt:       a.disbursedAt || null,
  installments: (a.installments || []).map((i) => ({
    year: n(i.year), month: n(i.month), amount: n(i.amount),
    deductedAmount: n(i.deductedAmount), carriedAmount: n(i.carriedAmount),
    status: i.status,
  })),
  deductedAmount:  sumCents(a.installments, 'deducted', 'deductedAmount') / 100,
  remainingAmount: a.status === 'disbursed' ? sumCents(a.installments, 'scheduled') / 100 : 0,
});

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

/* ============================================================
   SETTINGS
============================================================ */
exports.getSettings = async (req, res) => {
  try {
    const data = await getAdvanceSettings(req.tenantId);
    return res.json({
      data,
      limits:   ADVANCE_SETTINGS_LIMITS,   // الفرونت يبني الفورم منها
      defaults: ADVANCE_SETTINGS_DEFAULTS,
    });
  } catch (err) {
    console.error('[SalaryAdvance] getSettings error:', err);
    res.status(500).json({ message: 'Failed to load advance settings' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    if (!scopeGuard.isGlobalAdmin(req.user))
      return res.status(403).json({ message: 'Only GLOBAL admin can change payroll settings' });

    const { value, error } = validateAdvanceSettingsPatch(req.body);
    if (error) return res.status(400).json({ message: error });

    const before = await getAdvanceSettings(req.tenantId);
    const data   = await updateAdvanceSettings(req.tenantId, value);

    audit(req, 'updatePayrollSettings', { section: 'advances', before, after: data });

    return res.json({ data, limits: ADVANCE_SETTINGS_LIMITS });
  } catch (err) {
    console.error('[SalaryAdvance] updateSettings error:', err);
    res.status(500).json({ message: 'Failed to update advance settings' });
  }
};

/* ============================================================
   CREATE (إنشاء + اعتماد — لسه ما اتصرفتش، فمفيش تأثير على أي payroll)
   body: { userId, amount, installmentsCount?, startPeriod: {year, month}, reason }
============================================================ */
// exports.createAdvance = async (req, res) => {
//   try {
//     const { userId, amount, installmentsCount = 1, startPeriod, reason } = req.body || {};

//     const settings = await getAdvanceSettings(req.tenantId);
//     if (!settings.enabled)
//       return res.status(403).json({ message: 'Salary advances are disabled for this company' });

//     if (!isValidId(userId)) return res.status(400).json({ message: 'Invalid userId' });

//     const amountCents = toCents(amount);
//     if (!Number.isFinite(amountCents) || amountCents <= 0)
//       return res.status(400).json({ message: 'amount must be greater than 0' });

//     const count = Number(installmentsCount);
//     if (!Number.isInteger(count) || count < 1 || count > settings.maxInstallments)
//       return res.status(400).json({ message: `installmentsCount must be between 1 and ${settings.maxInstallments}` });

//     const sy = Number(startPeriod?.year), sm = Number(startPeriod?.month);
//     if (!Number.isInteger(sy) || sy < 2000 || sy > 2100 || !Number.isInteger(sm) || sm < 1 || sm > 12)
//       return res.status(400).json({ message: 'startPeriod must be { year, month }' });

//     if (!reason?.trim()) return res.status(400).json({ message: 'reason is required' });

//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('salary role branches workforceParticipation currentEmploymentStatus')
//       .lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const denied = assertCanManageUser(req, user);
//     if (denied) return res.status(denied.status).json({ message: denied.message });

//     if (!isWorkforceMember(user))
//       return res.status(400).json({ message: 'This user does not participate in payroll' });
//     if (user.currentEmploymentStatus !== 'active')
//       return res.status(400).json({ message: 'Employee is not active' });

//     const salary = Number(user.salary);
//     if (!Number.isFinite(salary) || salary <= 0)
//       return res.status(400).json({ message: 'Employee has no salary configured' });

//     const capPercent = settings.maxInstallmentPercent;
//     const capCents   = Math.floor(salary * capPercent); // salary*100 قروش × percent/100

//     const installments = buildInstallments(amountCents, count, sy, sm);

//     const [lockedRun, activeAdvances] = await Promise.all([
//       PayrollRun.findOne({
//         tenantId: req.tenantId, user: user._id, status: 'approved', $or: periodsFilter(installments),
//       }).select('period').lean(),
//       SalaryAdvance.find({
//         tenantId: req.tenantId, user: user._id, status: { $in: ['approved', 'disbursed'] },
//       }).select('installments').lean(),
//     ]);

//     // ممنوع قسط في شهر راتبه معتمد (مقفول)
//     if (lockedRun)
//       return res.status(409).json({
//         message: `Payroll already approved for ${lockedRun.period.month}/${lockedRun.period.year}. Choose a later start period.`,
//       });

//     // سقف الخصم الشهري: الأقساط الموجودة + الجديد ≤ capPercent من الراتب
//     const existingByMonth = new Map();
//     for (const adv of activeAdvances)
//       for (const i of adv.installments)
//         if (i.status === 'scheduled') {
//           const k = `${i.year}-${i.month}`;
//           existingByMonth.set(k, (existingByMonth.get(k) || 0) + toCents(i.amount));
//         }

//     for (const inst of installments) {
//       const total = (existingByMonth.get(`${inst.year}-${inst.month}`) || 0) + toCents(inst.amount);
//       if (total > capCents)
//         return res.status(409).json({
//           message: `Monthly advance deductions for ${inst.month}/${inst.year} would exceed ${capPercent}% of salary`,
//           maxMonthlyDeduction: capCents / 100,
//           requestedForMonth: total / 100,
//         });
//     }

//     const advance = await SalaryAdvance.create({
//       tenantId: req.tenantId,
//       user: user._id,
//       amount: amountCents / 100,
//       installmentsCount: count,
//       startPeriod: { year: sy, month: sm },
//       installments,
//       status: 'approved',
//       reason: reason.trim(),
//       approvedBy: req.user._id,
//       approvedAt: new Date(),
//     });

//     audit(req, 'createSalaryAdvance', {
//       advanceId: advance._id, targetUser: user._id, amount: advance.amount, installmentsCount: count,
//     }, reason.trim());


//     AdvanceNotification.sendApproved(advance.toObject());


//     return res.status(201).json({ data: toAdminDTO(advance.toObject()) });
//   } catch (err) {
//     console.error('[SalaryAdvance] create error:', err);
//     res.status(500).json({ message: 'Failed to create salary advance' });
//   }
// };


exports.createAdvance = async (req, res) => {
  try {
    const { userId, amount, installmentsCount = 1, startPeriod, reason } = req.body || {};

    const settings = await getAdvanceSettings(req.tenantId);
    if (!settings.enabled)
      return res.status(403).json({ message: 'Salary advances are disabled for this company' });

    if (!isValidId(userId)) return res.status(400).json({ message: 'Invalid userId' });

    const amountCents = toCents(amount);
    if (!Number.isFinite(amountCents) || amountCents <= 0)
      return res.status(400).json({ message: 'amount must be greater than 0' });

    if (!reason?.trim()) return res.status(400).json({ message: 'reason is required' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('salary currency role branches workforceParticipation currentEmploymentStatus')
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const denied = assertCanManageUser(req, user);
    if (denied) return res.status(denied.status).json({ message: denied.message });

    const built = await validateAndBuildInstallments({
      tenantId: req.tenantId, user, amountCents, installmentsCount, startPeriod, settings,
    });
    if (!built.ok) return res.status(built.status).json(built.body);

    const advance = await SalaryAdvance.create({
      tenantId: req.tenantId,
      user: user._id,
      amount: amountCents / 100,
      currency: built.currency,
      installmentsCount: built.count,
      startPeriod: built.startPeriod,
      installments: built.installments,
      status: 'approved',
      reason: reason.trim(),
      approvedBy: req.user._id,
      approvedAt: new Date(),
    });

    audit(req, 'createSalaryAdvance', {
      advanceId: advance._id, targetUser: user._id, amount: advance.amount, installmentsCount: built.count,
    }, reason.trim());

    AdvanceNotification.sendApproved(advance.toObject());

    return res.status(201).json({ data: toAdminDTO(advance.toObject()) });
  } catch (err) {
    console.error('[SalaryAdvance] create error:', err);
    res.status(500).json({ message: 'Failed to create salary advance' });
  }
};

/* ============================================================
   DISBURSE (تسجيل الصرف الفعلي — بعدها بس تبدأ الأقساط تتخصم)
   body: { method?, note? }
   بعد الصرف: drafts الرواتب في شهور الأقساط بيتحدّث فيها خصم السلف تلقائيًا.
============================================================ */
exports.disburseAdvance = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const { method = null, note = null } = req.body || {};
    if (method !== null && !DISBURSEMENT_METHODS.includes(method))
      return res.status(400).json({ message: `method must be one of: ${DISBURSEMENT_METHODS.join(', ')}` });

    const advance = await SalaryAdvance.findOne({ _id: req.params.id, tenantId: req.tenantId }).lean();
    if (!advance) return res.status(404).json({ message: 'Advance not found' });

    const target = await User.findOne({ _id: advance.user, tenantId: req.tenantId })
      .select('role branches').lean();
    if (!target) return res.status(404).json({ message: 'User not found' });

    const denied = assertCanManageUser(req, target);
    if (denied) return res.status(denied.status).json({ message: denied.message });

    if (advance.status !== 'approved')
      return res.status(400).json({ message: `Advance is already ${advance.status}` });

    // بين الإنشاء والصرف ممكن راتب أحد الشهور يتعتمد → القسط ده عمره ما هيتخصم
    const lockedRun = await PayrollRun.findOne({
      tenantId: req.tenantId, user: advance.user, status: 'approved',
      $or: periodsFilter(advance.installments),
    }).select('period').lean();

    if (lockedRun)
      return res.status(409).json({
        message: `Payroll already approved for ${lockedRun.period.month}/${lockedRun.period.year}. Cancel this advance and create a new one with a later start period.`,
      });

    // atomic: ما يتصرفش مرتين
    const updated = await SalaryAdvance.findOneAndUpdate(
      { _id: advance._id, tenantId: req.tenantId, status: 'approved' },
      {
        $set: {
          status: 'disbursed',
          disbursedBy: req.user._id,
          disbursedAt: new Date(),
          disbursementMethod: method,
          disbursementNote: note?.toString().trim().slice(0, 500) || null,
        },
      },
      { new: true }
    ).lean();

    if (!updated) return res.status(409).json({ message: 'Advance state changed, please refresh' });

    // drafts الشهور المتأثرة تاخد خصم السلف فورًا
    const refresh = await refreshAffectedDrafts(req.tenantId, updated.user, updated.installments);

    audit(req, 'disburseSalaryAdvance', {
      advanceId: updated._id, targetUser: updated.user, method, ...refresh,
    });


    //Advance Notification
AdvanceNotification.sendDisbursed(updated);


    return res.json({ data: toAdminDTO(updated), ...refresh });
  } catch (err) {
    console.error('[SalaryAdvance] disburse error:', err);
    res.status(500).json({ message: 'Failed to disburse salary advance' });
  }
};

/* ============================================================
   CANCEL (مفيش حذف — إلغاء موثق)
   body: { reason, settlementMethod (لازم لو السلفة اتصرفت), settlementNote? }
   بعد الإلغاء: drafts الرواتب اللي كانت بتخصم القسط بيتحدّث فيها الخصم تلقائيًا.
============================================================ */
exports.cancelAdvance = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const { reason, settlementMethod = null, settlementNote = null } = req.body || {};
    if (!reason?.trim()) return res.status(400).json({ message: 'reason is required' });

    const advance = await SalaryAdvance.findOne({ _id: req.params.id, tenantId: req.tenantId }).lean();
    if (!advance) return res.status(404).json({ message: 'Advance not found' });

    const target = await User.findOne({ _id: advance.user, tenantId: req.tenantId })
      .select('role branches').lean();
    if (!target) return res.status(404).json({ message: 'User not found' });

    const denied = assertCanManageUser(req, target);
    if (denied) return res.status(denied.status).json({ message: denied.message });


    if (advance.status === SalaryAdvance.PENDING_STATUS)
  return res.status(400).json({ message: 'Pending requests are rejected, not cancelled. Use the reject endpoint.' });


    if (!['approved', 'disbursed'].includes(advance.status))
      return res.status(400).json({ message: `Advance is already ${advance.status}` });

    const wasDisbursed = advance.status === 'disbursed';
    if (wasDisbursed && !SETTLEMENT_METHODS.includes(settlementMethod))
      return res.status(400).json({
        message: `settlementMethod is required for a disbursed advance (${SETTLEMENT_METHODS.join(', ')})`,
      });

    // 1) قلب الحالة atomic (بشرط إن الحالة لسه زي ما قرأناها).
    //    بعدها أي apply لقسط بيفشل (بيشترط status = disbursed).
    //    {new:false} → الحالة قبل القلب، فالمتبقي دقيق 100%.
    const before = await SalaryAdvance.findOneAndUpdate(
      { _id: advance._id, tenantId: req.tenantId, status: advance.status },
      {
        $set: {
          status: 'cancelled',
          'cancellation.by': req.user._id,
          'cancellation.at': new Date(),
          'cancellation.reason': reason.trim().slice(0, 500),
          'cancellation.settlementMethod': wasDisbursed ? settlementMethod : null,
          'cancellation.settlementNote': settlementNote?.toString().trim().slice(0, 500) || null,
        },
      },
      { new: false }
    ).lean();

    if (!before) return res.status(409).json({ message: 'Advance state changed, please refresh' });

    // 2) الأقساط اللي لسه scheduled تتلغي (مفيش تثبيت ممكن يحصل بعد القلب)
    const remainingCents = wasDisbursed ? sumCents(before.installments, 'scheduled') : 0;

    await SalaryAdvance.updateOne(
      { _id: advance._id, tenantId: req.tenantId },
      {
        $set: {
          'installments.$[s].status': 'cancelled',
          'cancellation.remainingAmount': remainingCents / 100,
        },
      },
      { arrayFilters: [{ 's.status': 'scheduled' }] }
    );

    // 3) drafts الشهور اللي كان فيها قسط scheduled تتحدّث (الخصم يرجع صفر لهذه السلفة)
    const refresh = wasDisbursed
      ? await refreshAffectedDrafts(
          req.tenantId,
          advance.user,
          before.installments.filter((i) => i.status === 'scheduled')
        )
      : {};

    audit(req, 'cancelSalaryAdvance', {
      advanceId: advance._id, targetUser: advance.user, wasDisbursed,
      remainingAmount: remainingCents / 100,
      settlementMethod: wasDisbursed ? settlementMethod : null,
      ...refresh,
    }, reason.trim());

    const final = await SalaryAdvance.findOne({ _id: advance._id, tenantId: req.tenantId }).lean();

    //Advance Notification
    AdvanceNotification.sendCancelled(final);

    return res.json({ data: toAdminDTO(final), ...refresh });
  } catch (err) {
    console.error('[SalaryAdvance] cancel error:', err);
    res.status(500).json({ message: 'Failed to cancel salary advance' });
  }
};

/* ============================================================
   LIST (scoped)
   query: userId?, status?, page?, limit?
============================================================ */
exports.getAdvances = async (req, res) => {
  try {
    const { userId, status } = req.query;
    const pageNum  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), MAX_LIMIT);

    const filter = { tenantId: req.tenantId };

    if (status) {
      if (!SalaryAdvance.STATUSES.includes(status))
        return res.status(400).json({ message: `status must be one of: ${SalaryAdvance.STATUSES.join(', ')}` });
      filter.status = status;
    }

    if (userId) {
      if (!isValidId(userId)) return res.status(400).json({ message: 'Invalid userId' });
      if (!(await scopeGuard.canAccessUser(req.user, userId)))
        return res.status(403).json({ message: 'User outside your scope' });
      filter.user = userId;
    } else {
      const scopedIds = await scopeGuard.getScopedUserIds(req.user);
      if (scopedIds) filter.user = { $in: scopedIds };
    }

    const [advances, total] = await Promise.all([
      SalaryAdvance.find(filter)
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      SalaryAdvance.countDocuments(filter),
    ]);

    const data = await attachUserAvatars(advances.map(toAdminDTO), { tenantId: req.tenantId });

    return res.json({
      data,
      meta: { timezone: req.tenantTimezone },
      pagination: {
        page: pageNum, limit: limitNum, total,
        pages: Math.ceil(total / limitNum),
        hasNextPage: pageNum * limitNum < total,
        hasPrevPage: pageNum > 1,
      },
    });
  } catch (err) {
    console.error('[SalaryAdvance] list error:', err);
    res.status(500).json({ message: 'Failed to fetch salary advances' });
  }
};

/* ============================================================
   GET BY ID
============================================================ */
exports.getAdvanceById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const advance = await SalaryAdvance.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('user', 'name email branches')
      .populate('approvedBy', 'name')
      .populate('disbursedBy', 'name')
      .populate('cancellation.by', 'name')
      .populate('cancellation.by', 'name')
      .populate('rejection.by', 'name')
      .lean();

    if (!advance) return res.status(404).json({ message: 'Advance not found' });

    if (!scopeGuard.isGlobalAdmin(req.user) && !scopeGuard.userWithinScope(req.user, advance.user))
      return res.status(403).json({ message: 'User outside your scope' });

    return res.json({ data: toAdminDTO(advance) });
  } catch (err) {
    console.error('[SalaryAdvance] getById error:', err);
    res.status(500).json({ message: 'Failed to fetch salary advance' });
  }
};

/* ============================================================
   MY ADVANCES (الموظف — read-only)
   الهوية من التوكن بس؛ أي userId في الـ request بيتتجاهل.
============================================================ */
// exports.getMyAdvances = async (req, res) => {
//   try {
//     res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
//     res.set('Pragma', 'no-cache');

//     if (!req.tenantId || !req.user?._id || !isWorkforceMember(req.user))
//       return res.json({ data: [] });

//     const advances = await SalaryAdvance.find({
//       tenantId: req.tenantId,
//       user: req.user._id,
//     })
//       .select('amount installmentsCount startPeriod status reason requestedAt preferredInstallments rejection.reason disbursedAt installments.year installments.month installments.amount installments.deductedAmount installments.carriedAmount installments.status')
//       .sort({ createdAt: -1 })
//       .limit(MAX_LIMIT)
//       .maxTimeMS(QUERY_TIMEOUT_MS)
//       .lean();

//     return res.json({ 
//       data: advances.map(toMyDTO),

//       meta: { timezone: req.tenantTimezone } 
//      });
//   } catch (err) {
//     console.error('[SalaryAdvance] my error:', err.message);
//     res.status(500).json({ message: 'Failed to load salary advances' });
//   }
// };



exports.getMyAdvances = async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');

    const pageNum  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || MY_PAGE_SIZE, 1), MAX_LIMIT);

    const emptyPagination = { page: 1, limit: limitNum, total: 0, pages: 1, hasNextPage: false, hasPrevPage: false };

    if (!req.tenantId || !req.user?._id || !isWorkforceMember(req.user))
      return res.json({
        data: [],
        pagination: emptyPagination,
        requestOptions: { canRequest: false, maxInstallments: 1 },
      });

    const filter = { tenantId: req.tenantId, user: req.user._id };

    const [advances, total, settings] = await Promise.all([
      SalaryAdvance.find(filter)
        .select('amount installmentsCount startPeriod status reason requestedAt preferredInstallments rejection.reason disbursedAt installments.year installments.month installments.amount installments.deductedAmount installments.carriedAmount installments.status')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .lean(),
      SalaryAdvance.countDocuments(filter).maxTimeMS(QUERY_TIMEOUT_MS),
      getAdvanceSettings(req.tenantId),
    ]);

    return res.json({
      data: advances.map(toMyDTO),
      meta: { timezone: req.tenantTimezone },
      pagination: {
        page: pageNum, limit: limitNum, total,
        pages: Math.max(1, Math.ceil(total / limitNum)),
        hasNextPage: pageNum * limitNum < total,
        hasPrevPage: pageNum > 1,
      },
      requestOptions: {
        canRequest: settings.enabled && settings.allowEmployeeRequests,
        maxInstallments: settings.maxInstallments,
      },
    });
  } catch (err) {
    console.error('[SalaryAdvance] my error:', err.message);
    res.status(500).json({ message: 'Failed to load salary advances' });
  }
};
/* ============================================================
   REQUEST (الموظف يقدّم طلب — مفيش أقساط ولا خصم لحد ما الأدمن يعتمد)
   body: { amount, reason, preferredInstallments? }
   الهوية من التوكن بس. طلب مفتوح واحد لكل موظف (partial unique index).
============================================================ */
exports.requestAdvance = async (req, res) => {
  try {
    if (!req.tenantId || !req.user?._id)
      return res.status(403).json({ message: 'Not eligible for salary advances' });

    const { amount, reason, preferredInstallments } = req.body || {};

    // validation رخيص الأول، قبل أي query
    const amountCents = toCents(amount);
    if (!Number.isFinite(amountCents) || amountCents <= 0)
      return res.status(400).json({ message: 'amount must be greater than 0' });

    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (!cleanReason) return res.status(400).json({ message: 'reason is required' });
    if (cleanReason.length > 500)
      return res.status(400).json({ message: 'reason must be at most 500 characters' });

    const [settings, me] = await Promise.all([
      getAdvanceSettings(req.tenantId),
      User.findOne({ _id: req.user._id, tenantId: req.tenantId })
        .select('salary currency workforceParticipation currentEmploymentStatus')
        .lean(),
    ]);

    if (!settings.enabled)
      return res.status(403).json({ message: 'Salary advances are disabled for this company' });
    if (!settings.allowEmployeeRequests)
      return res.status(403).json({ message: 'Employee advance requests are disabled for this company' });

    
    if (!me || !isWorkforceMember(me))
      return res.status(403).json({ message: 'Not eligible for salary advances' });
    if (me.currentEmploymentStatus !== 'active')
      return res.status(400).json({ message: 'Employee is not active' });

if (!me.currency) return res.status(400).json({ message: 'Currency is not configured' });

    const salary = Number(me.salary);
    if (!Number.isFinite(salary) || salary <= 0)
      return res.status(400).json({ message: 'No salary configured' });

    let pref = null;
    if (preferredInstallments !== undefined && preferredInstallments !== null && preferredInstallments !== '') {
      pref = Number(preferredInstallments);
      if (!Number.isInteger(pref) || pref < 1 || pref > settings.maxInstallments)
        return res.status(400).json({
          message: `preferredInstallments must be between 1 and ${settings.maxInstallments}`,
        });
    }

    // أقصى مبلغ ممكن يتعتمد نظريًا = السقف الشهري × أقصى عدد أقساط (من غير أي query)
    const maxTotalCents = Math.floor(salary * settings.maxInstallmentPercent) * settings.maxInstallments;
    if (amountCents > maxTotalCents)
      return res.status(400).json({
        message: 'Requested amount exceeds the maximum allowed advance',
        maxAmount: maxTotalCents / 100,
      });

    let advance;
    try {
      advance = await SalaryAdvance.create({
        tenantId: req.tenantId,
        user: req.user._id,
        amount: amountCents / 100,
        status: SalaryAdvance.PENDING_STATUS,
        reason: cleanReason,
        requestedBy: req.user._id,
        requestedAt: new Date(),
        preferredInstallments: pref,
      });
    } catch (err) {
      // الـ partial unique index هو الضمان الحقيقي (من غير exists() ولا race)
      if (err?.code === 11000)
        return res.status(409).json({ message: 'You already have a pending advance request' });
      throw err;
    }

    const plain = advance.toObject();

    audit(req, 'requestSalaryAdvance', {
      advanceId: plain._id, amount: plain.amount, preferredInstallments: pref,
    }, cleanReason);

    AdvanceNotification.sendRequestedToAdmins(plain);
    AdvanceNotification.sendRequestSubmitted(plain);

    return res.status(201).json({ data: toMyDTO(plain) });
  } catch (err) {
    console.error('[SalaryAdvance] request error:', err);
    res.status(500).json({ message: 'Failed to submit advance request' });
  }
};


/* ============================================================
   APPROVE REQUEST (الأدمن يعتمد طلب موظف ويحدد الأقساط)
   body: { installmentsCount?, startPeriod: {year, month} }
   installmentsCount الافتراضي = اقتراح الموظف، وإلا 1. المبلغ ثابت (immutable).
   الكتابة atomic بشرط status = 'requested' → لو الموظف سحب الطلب في نفس اللحظة تفشل 409.
============================================================ */
exports.approveRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const { installmentsCount, startPeriod } = req.body || {};

    const [advance, settings] = await Promise.all([
      SalaryAdvance.findOne({ _id: req.params.id, tenantId: req.tenantId }).lean(),
      getAdvanceSettings(req.tenantId),
    ]);
    if (!advance) return res.status(404).json({ message: 'Advance not found' });

    if (!settings.enabled)
      return res.status(403).json({ message: 'Salary advances are disabled for this company' });

    const user = await User.findOne({ _id: advance.user, tenantId: req.tenantId })
      .select('salary currency role branches workforceParticipation currentEmploymentStatus')
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const denied = assertCanManageUser(req, user);
    if (denied) return res.status(denied.status).json({ message: denied.message });

    if (advance.status !== SalaryAdvance.PENDING_STATUS)
      return res.status(400).json({ message: `Advance is already ${advance.status}` });

    const built = await validateAndBuildInstallments({
      tenantId: req.tenantId,
      user,
      amountCents: toCents(advance.amount),
      installmentsCount: installmentsCount ?? advance.preferredInstallments ?? 1,
      startPeriod,
      settings,
    });
    if (!built.ok) return res.status(built.status).json(built.body);

    const updated = await SalaryAdvance.findOneAndUpdate(
      { _id: advance._id, tenantId: req.tenantId, status: SalaryAdvance.PENDING_STATUS },
      {
        $set: {
          status: 'approved',
          currency: built.currency,
          installmentsCount: built.count,
          startPeriod: built.startPeriod,
          installments: built.installments,
          approvedBy: req.user._id,
          approvedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) return res.status(409).json({ message: 'Advance state changed, please refresh' });

    audit(req, 'approveSalaryAdvance', {
      advanceId: updated._id, targetUser: updated.user, amount: updated.amount,
      installmentsCount: built.count, startPeriod: built.startPeriod,
    });

    AdvanceNotification.sendApproved(updated);

    return res.json({ data: toAdminDTO(updated) });
  } catch (err) {
    console.error('[SalaryAdvance] approveRequest error:', err);
    res.status(500).json({ message: 'Failed to approve advance request' });
  }
};


/* ============================================================
   REJECT REQUEST (نهائي — الموظف يقدر يقدّم طلب جديد بعده)
   body: { reason }  — بيتعرض للموظف في الإشعار
============================================================ */
exports.rejectRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!reason) return res.status(400).json({ message: 'reason is required' });

    const advance = await SalaryAdvance.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .select('user status')
      .lean();
    if (!advance) return res.status(404).json({ message: 'Advance not found' });

    const target = await User.findOne({ _id: advance.user, tenantId: req.tenantId })
      .select('role branches').lean();
    if (!target) return res.status(404).json({ message: 'User not found' });

    const denied = assertCanManageUser(req, target);
    if (denied) return res.status(denied.status).json({ message: denied.message });

    if (advance.status !== SalaryAdvance.PENDING_STATUS)
      return res.status(400).json({ message: `Advance is already ${advance.status}` });

    const updated = await SalaryAdvance.findOneAndUpdate(
      { _id: advance._id, tenantId: req.tenantId, status: SalaryAdvance.PENDING_STATUS },
      {
        $set: {
          status: 'rejected',
          'rejection.by': req.user._id,
          'rejection.at': new Date(),
          'rejection.reason': reason.slice(0, 500),
        },
      },
      { new: true }
    ).lean();

    if (!updated) return res.status(409).json({ message: 'Advance state changed, please refresh' });

    audit(req, 'rejectSalaryAdvance', { advanceId: updated._id, targetUser: updated.user }, reason);

    AdvanceNotification.sendRejected(updated);

    return res.json({ data: toAdminDTO(updated) });
  } catch (err) {
    console.error('[SalaryAdvance] rejectRequest error:', err);
    res.status(500).json({ message: 'Failed to reject advance request' });
  }
};


/* ============================================================
   WITHDRAW (الموظف يسحب طلبه قبل رد الأدمن)
   ملكية الطلب (user = التوكن) + status = requested جوه نفس الـ atomic update،
   فمفيش query فحص قبله؛ الـ query التانية بتحصل بس لو الـ update فشل (لتحديد السبب).
============================================================ */
exports.withdrawRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
    if (!req.tenantId || !req.user?._id) return res.status(403).json({ message: 'Forbidden' });

    const updated = await SalaryAdvance.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.tenantId,
        user: req.user._id,
        status: SalaryAdvance.PENDING_STATUS,
      },
      {
        $set: {
          status: 'cancelled',
          'cancellation.by': req.user._id,
          'cancellation.at': new Date(),
          'cancellation.reason': 'Withdrawn by employee',
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      const exists = await SalaryAdvance.exists({
        _id: req.params.id, tenantId: req.tenantId, user: req.user._id,
      });
      return exists
        ? res.status(409).json({ message: 'This request can no longer be withdrawn' })
        : res.status(404).json({ message: 'Advance not found' });
    }

    audit(req, 'withdrawSalaryAdvanceRequest', { advanceId: updated._id, amount: updated.amount });

    return res.json({ data: toMyDTO(updated) });
  } catch (err) {
    console.error('[SalaryAdvance] withdraw error:', err);
    res.status(500).json({ message: 'Failed to withdraw advance request' });
  }
};

