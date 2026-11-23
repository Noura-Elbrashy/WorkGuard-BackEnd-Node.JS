// services/notifications/advances/salaryAdvanceNotification.service.js
//
// إشعارات السلف. نفس نمط deviceNotification.service:
//   - الكولر ما بيبنيش نصوص؛ بيبعت type + params، واللغة بتتحدد per-user من NotificationService.
//   - ما بترميش error أبدًا: فشل إشعار ما يكسرش إنشاء/صرف/إلغاء سلفة ولا اعتماد راتب.

const SalaryAdvance        = require('../../../models/SalaryAdvance');
const User                 = require('../../../models/User');
const scopeGuard           = require('../../../security/scopeGuard');
const NotificationService  = require('../notification.service');
const NOTIFICATION_TYPES   = require('../notification.types');
const { sumCents }         = require('../../../helpers/payroll/salaryAdvanceCore');

// routes الصفحات — حطها لما تتأكد منها (null = الإشعار من غير لينك)
const ADMIN_ADVANCES_LINK = '/salary-advances?status=requested';
const EMPLOYEE_PAYROLL_LINK = '/profile/me#advances';

const ENTITY_TYPE = 'SalaryAdvance';

const periodLabel = (year, month) => `${String(month).padStart(2, '0')}/${year}`;
const idOf = (ref) => ref?._id ?? ref;

function toItem(type, { tenantId, userId, advanceId, params, link = EMPLOYEE_PAYROLL_LINK }) {
  return {
    tenantId,
    userId,
    type,
    params,
    entityType: ENTITY_TYPE,
    entityId: advanceId ?? null,
    link,
  };
}

async function sendItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { succeeded: 0, failed: 0 };
  }

  try {
    const { created, failedCount } = await NotificationService.sendBatch(items);

    if (failedCount > 0) {
      console.warn(`[SalaryAdvanceNotification] ${failedCount}/${items.length} notifications failed`);
    }

    return { succeeded: created.length, failed: failedCount };
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] batch failed:', err.message);
    return { succeeded: 0, failed: items.length };
  }
}

/* ─────────────── مستلمو إشعارات الأدمن ───────────────
   نفس قواعد النطاق المستخدمة في الكنترولر (scopeGuard):
     - GLOBAL admin → بيستلم كل طلبات الشركة
     - أدمن فرع    → بيستلم بس طلبات موظفي نطاقه
   الموظف نفسه بيتستبعد (لو أدمن قدّم طلب لنفسه ما يتبلغش بطلبه).
   query واحدة للأدمنز النشطين في التانيت، والفلترة في الذاكرة. */
async function resolveAdminRecipients(tenantId, employee) {
  const admins = await User.find({
    tenantId,
    role: 'admin',
    currentEmploymentStatus: 'active',
  })
    .select('_id role branches adminScope')
    .lean();

  return admins
    .filter((admin) => String(admin._id) !== String(employee._id))
    .filter((admin) => scopeGuard.isGlobalAdmin(admin) || scopeGuard.userWithinScope(admin, employee))
    .map((admin) => admin._id);
}

/* ── طلب جديد من موظف → للأدمنز المسؤولين عنه ── */
async function sendRequestedToAdmins(advance) {
  try {
    const employee = await User.findOne({ _id: idOf(advance.user), tenantId: advance.tenantId })
      .select('_id name branches')
      .lean();
    if (!employee) return { succeeded: 0, failed: 0 };

    const adminIds = await resolveAdminRecipients(advance.tenantId, employee);
    if (!adminIds.length) return { succeeded: 0, failed: 0 };

    const params = {
      employeeName: employee.name || '—',
      amount: advance.amount,
    };

    return await sendItems(
      adminIds.map((adminId) =>
        toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_ADMIN_NEW_REQUEST, {
          tenantId: advance.tenantId,
          userId: adminId,
          advanceId: advance._id,
          params,
          link: ADMIN_ADVANCES_LINK,
        })
      )
    );
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendRequestedToAdmins failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

/* ── تأكيد استلام الطلب للموظف ── */
function sendRequestSubmitted(advance) {
  try {
    return sendItems([
      toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_REQUEST_SUBMITTED, {
        tenantId: advance.tenantId,
        userId: idOf(advance.user),
        advanceId: advance._id,
        params: { amount: advance.amount },
      }),
    ]);
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendRequestSubmitted failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

/* ── رفض الطلب (سبب الرفض بيتبعت للموظف عن قصد) ── */
function sendRejected(advance) {
  try {
    return sendItems([
      toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_REJECTED, {
        tenantId: advance.tenantId,
        userId: idOf(advance.user),
        advanceId: advance._id,
        params: {
          amount: advance.amount,
          reason: advance.rejection?.reason ?? null,
        },
      }),
    ]);
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendRejected failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

/* ── سلفة اتعملت واتعتمدت (لسه ما اتصرفتش) ── */
function sendApproved(advance) {
  try {
    return sendItems([
      toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_APPROVED, {
        tenantId: advance.tenantId,
        userId: idOf(advance.user),
        advanceId: advance._id,
        params: {
          amount: advance.amount,
          installmentsCount: advance.installmentsCount,
          firstPeriod: periodLabel(advance.startPeriod.year, advance.startPeriod.month),
        },
      }),
    ]);
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendApproved failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

/* ── اتصرفت فعلًا ── */
function sendDisbursed(advance) {
  try {
    return sendItems([
      toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_DISBURSED, {
        tenantId: advance.tenantId,
        userId: idOf(advance.user),
        advanceId: advance._id,
        params: {
          amount: advance.amount,
          installmentsCount: advance.installmentsCount,
          firstPeriod: periodLabel(advance.startPeriod.year, advance.startPeriod.month),
        },
      }),
    ]);
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendDisbursed failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

/* ── اتلغت (قبل أو بعد الصرف). سبب الإلغاء الداخلي ما بيتبعتش للموظف ── */
function sendCancelled(advance) {
  try {
    return sendItems([
      toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_CANCELLED, {
        tenantId: advance.tenantId,
        userId: idOf(advance.user),
        advanceId: advance._id,
        params: {
          amount: advance.amount,
          wasDisbursed: Boolean(advance.disbursedAt),
          remainingAmount: advance.cancellation?.remainingAmount ?? 0,
          settlementMethod: advance.cancellation?.settlementMethod ?? null,
        },
      }),
    ]);
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendCancelled failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

/**
 * بعد اعتماد راتب (بعد الـ commit): إشعار لكل قسط اتخصم (أو اتأجّل جزئيًا/كليًا).
 * runs: الـ runs المعتمدة فعلًا — كل واحد فيه { user, period, advances.breakdown }.
 * الرصيد المتبقي بيتقرا من حالة السلفة بعد التثبيت (query واحدة للدفعة كلها).
 */
async function sendInstallmentsDeducted({ tenantId, runs }) {
  try {
    const entries = [];
    for (const run of runs || []) {
      for (const item of run.advances?.breakdown || []) entries.push({ run, item });
    }
    if (!entries.length) return { succeeded: 0, failed: 0 };

    const advanceIds = [...new Set(entries.map(({ item }) => String(item.advance)))];

    const advances = await SalaryAdvance.find({ _id: { $in: advanceIds }, tenantId })
      .select('status installments')
      .lean();
    const byId = new Map(advances.map((a) => [String(a._id), a]));

    const items = entries.map(({ run, item }) => {
      const advance = byId.get(String(item.advance));

      return toItem(NOTIFICATION_TYPES.SALARY_ADVANCE_INSTALLMENT_DEDUCTED, {
        tenantId,
        userId: run.user,
        advanceId: item.advance,
        params: {
          period: periodLabel(run.period.year, run.period.month),
          dueAmount: item.dueAmount,
          deductedAmount: item.deductedAmount,
          carriedAmount: item.carriedAmount,
          remainingAmount: advance ? sumCents(advance.installments, 'scheduled') / 100 : 0,
          completed: advance?.status === 'completed',
        },
      });
    });

    return await sendItems(items);
  } catch (err) {
    console.warn('[SalaryAdvanceNotification] sendInstallmentsDeducted failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

module.exports = {
  sendRequestedToAdmins,
  sendRequestSubmitted,
  sendRejected,
  sendApproved,
  sendDisbursed,
  sendCancelled,
  sendInstallmentsDeducted,
};