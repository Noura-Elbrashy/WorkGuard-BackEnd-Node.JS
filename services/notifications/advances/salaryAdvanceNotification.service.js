// services/notifications/advances/salaryAdvanceNotification.service.js
//
// إشعارات السلف للموظف. نفس نمط deviceNotification.service:
//   - الكولر ما بيبنيش نصوص؛ بيبعت type + params، واللغة بتتحدد per-user من NotificationService.
//   - ما بترميش error أبدًا: فشل إشعار ما يكسرش إنشاء/صرف/إلغاء سلفة ولا اعتماد راتب.

const SalaryAdvance        = require('../../../models/SalaryAdvance');
const NotificationService  = require('../notification.service');
const NOTIFICATION_TYPES   = require('../notification.types');
const { sumCents }         = require('../../../helpers/payroll/salaryAdvanceCore');

// route صفحة "راتبي" عند الموظف — حطيها لما تتأكد منها (null = الإشعار من غير لينك)
const EMPLOYEE_PAYROLL_LINK = null;

const ENTITY_TYPE = 'SalaryAdvance';

const periodLabel = (year, month) => `${String(month).padStart(2, '0')}/${year}`;
const idOf = (ref) => ref?._id ?? ref;

function toItem(type, { tenantId, userId, advanceId, params }) {
  return {
    tenantId,
    userId,
    type,
    params,
    entityType: ENTITY_TYPE,
    entityId: advanceId ?? null,
    link: EMPLOYEE_PAYROLL_LINK,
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
  sendApproved,
  sendDisbursed,
  sendCancelled,
  sendInstallmentsDeducted,
};