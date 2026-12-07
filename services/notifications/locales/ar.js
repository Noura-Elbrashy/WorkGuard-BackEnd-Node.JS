//services/notifications/locales/ar.js
// Arabic notification templates.
// Adding this file + registering it in ./index.js is the ENTIRE cost
// of supporting a new language — no controller or service changes.



const n2 = (v) =>
  Number(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ADVANCE_SETTLEMENT = {
  written_off:      'تم التنازل عنه',
  repaid_cash:      'تم سداده نقدًا',
  final_settlement: 'سيُسوّى في التسوية النهائية',
};


module.exports = {
  GENERIC: (p = {}) => ({
    title: p.title || 'إشعار',
    message: p.message || '',
  }),

  LEAVE_SUBMITTED: (p) => ({
    title: 'تم إرسال طلب الإجازة',
    message: `تم إرسال طلب ${p.leaveTypeLabel} الخاص بك (${p.startDate} → ${p.endDate}) وهو الآن قيد المراجعة.

    فرع: ${p.branchName}`,
  }),

  LEAVE_ADMIN_NEW_REQUEST: (p) => ({
    title: 'طلب إجازة جديد',
    message: `قام ${p.employeeName} بإرسال طلب ${p.leaveTypeLabel} (${p.startDate} → ${p.endDate}).

     فرع: ${p.branchName}`,
  }),

  LEAVE_APPROVED: (p) => ({
    title: 'تمت الموافقة على طلب الإجازة',
    message: `تمت الموافقة على طلب ${p.leaveTypeLabel} الخاص بك (${p.startDate} → ${p.endDate}).
    
     فرع: ${p.branchName}`,
  }),

  LEAVE_REJECTED: (p) => ({
    title: 'تم رفض طلب الإجازة',
    message: `تم رفض طلب الإجازة الخاص بك (${p.startDate} → ${p.endDate}). السبب: ${p.rejectionReason || 'غير محدد'}.
    
     فرع: ${p.branchName}`,
  }),

  LEAVE_CANCELLED: (p) => ({
    title: 'تم إلغاء الإجازة',
    message: p.partial
      ? `تم إلغاء إجازتك ابتداءً من ${p.cancelledFrom}. الأيام قبل هذا التاريخ ما زالت معتمدة.`
      : `تم إلغاء إجازتك (${p.startDate} → ${p.endDate}).
      
       فرع: ${p.branchName}`,
  }),



   
  // Feedback
  FEEDBACK_RECEIVED: (p) => ({
    title: p.isWarning ? 'تحذير جديد' : 'تقييم جديد',
    message: p.isWarning
      ? 'لقد تلقيت تحذيراً جديداً.'
      : 'لقد تلقيت تقييماً جديداً.',
  }),
 
  //Holiday
HOLIDAY_ACTIVATED: (p) => ({
  title: 'تمت إضافة إجازة رسمية',
  message:
    `تمت إضافة الإجازة الرسمية "${p.holidayName}" (${p.startDate} ← ${p.endDate}).` +
    (p.branchName ? `\nالفرع: ${p.branchName}` : '') +
    `\nالتوقيت: ${p.timezoneLabel}`,
}),

HOLIDAY_CANCELLED: (p) => ({
  title: 'تم إلغاء الإجازة الرسمية',
  message: p.cancelFrom
    ? `تم إلغاء الإجازة الرسمية "${p.holidayName}" بدءًا من ${p.cancelFrom}.` +
      (p.branchName ? `\nالفرع: ${p.branchName}` : '') +
      `\nالتوقيت: ${p.timezoneLabel}`
    : `تم إلغاء الإجازة الرسمية "${p.holidayName}" (${p.startDate} ← ${p.endDate}).` +
      (p.branchName ? `\nالفرع: ${p.branchName}` : '') +
      `\nالتوقيت: ${p.timezoneLabel}`,
}),

 // Remote Permission
REMOTE_PERMISSION_GRANTED: (p) => {
  const scopeSuffix = p.branchName ? ` (${p.branchName})` : '';
  const reasonSuffix = p.reason ? ` السبب: ${p.reason}.` : '';
  const tzSuffix = p.timezoneLabel ? ` المنطقة الزمنية: ${p.timezoneLabel}.` : '';

  if (p.dateLabel) {
    return {
      title: 'تم منح إذن العمل عن بُعد',
      message: `تم منحك إذن عمل عن بُعد: ${p.dateLabel}${scopeSuffix}.${reasonSuffix}${tzSuffix}`,
    };
  }

  return {
    title: 'تم منح إذن العمل عن بُعد',
    message:
      p.dateFrom && p.dateTo
        ? `تم منحك إذن عمل عن بُعد من ${p.dateFrom} إلى ${p.dateTo}${scopeSuffix}.${reasonSuffix}${tzSuffix}`
        : `تم منحك إذن عمل عن بُعد بتاريخ ${p.date}${scopeSuffix}.${reasonSuffix}${tzSuffix}`,
  };
},

REMOTE_PERMISSION_REVOKED: (p) => {
  const scopeSuffix = p.branchName ? ` (${p.branchName})` : '';
  const reasonSuffix = p.reason ? ` السبب: ${p.reason}.` : '';
  const tzSuffix = p.timezoneLabel ? ` المنطقة الزمنية: ${p.timezoneLabel}.` : '';

  return {
    title: 'تم إلغاء إذن العمل عن بُعد',

    message:
      p.dateFrom && p.dateTo
        ? `تم إلغاء إذن العمل عن بُعد الخاص بك من ${p.dateFrom} إلى ${p.dateTo}${scopeSuffix}.${reasonSuffix}${tzSuffix}`
        : `تم إلغاء إذن العمل عن بُعد الخاص بك بتاريخ ${p.date}${scopeSuffix}.${reasonSuffix}${tzSuffix}`,
  };
},




  // Device
  DEVICE_PENDING_APPROVAL: (p) => {
    const lines = [
      'قام أحد الموظفين بمحاولة الوصول إلى النظام باستخدام جهاز جديد.',
      '',
      `الموظف: ${p.employeeName}`,
    ];
    if (p.branchName) lines.push(`الفرع: ${p.branchName}`);
    lines.push(
      `الجهاز: ${p.deviceName}`,
      '',
      'يرجى مراجعة الجهاز ثم اعتماده أو حذفه للحفاظ على أمان الحساب.'
    );
    return { title: 'مطلوب اعتماد جهاز جديد', message: lines.join('\n') };
  },

  DEVICE_APPROVED: (p) => ({
    title: 'تم اعتماد الجهاز',
    message: [
      'تم اعتماد جهازك الجديد.',
      '',
      `الجهاز: ${p.deviceName}`,
      '',
      'يمكنك الآن استخدام هذا الجهاز للوصول إلى نظام الحضور والانصراف.',
    ].join('\n'),
  }),

  DEVICE_DISABLED: (p) => ({
    title: 'تم تعطيل الجهاز',
    message: [
      'تم تعطيل أحد أجهزتك المعتمدة بواسطة المسؤول.',
      '',
      `الجهاز: ${p.deviceName}`,
      '',
      'لم يعد بإمكانك استخدام هذا الجهاز للوصول إلى نظام الحضور والانصراف.',
    ].join('\n'),
  }),



   // Salary Advances
  SALARY_ADVANCE_APPROVED: (p) => ({
    title: 'تمت الموافقة على سلفة راتب',
    message: [
      `تمت الموافقة على سلفة راتب بمبلغ ${n2(p.amount)} لك، تُخصم على ${p.installmentsCount} قسط بدءًا من ${p.firstPeriod}.`,
      '',
      'سيصلك إشعار عند صرف المبلغ.',
    ].join('\n'),
  }),

  SALARY_ADVANCE_DISBURSED: (p) => ({
    title: 'تم صرف سلفة الراتب',
    message: `تم صرف سلفة الراتب بمبلغ ${n2(p.amount)} إليك. يبدأ الخصم من راتب ${p.firstPeriod} على ${p.installmentsCount} قسط.`,
  }),

  SALARY_ADVANCE_CANCELLED: (p) => ({
    title: 'تم إلغاء سلفة الراتب',
    message: p.wasDisbursed
      ? [
          `تم إلغاء سلفة الراتب بمبلغ ${n2(p.amount)}.`,
          p.remainingAmount > 0
            ? `الرصيد المتبقي (${n2(p.remainingAmount)}) ${ADVANCE_SETTLEMENT[p.settlementMethod] || 'تمت تسويته'}.`
            : null,
        ].filter(Boolean).join('\n')
      : `تم إلغاء سلفة الراتب بمبلغ ${n2(p.amount)} قبل صرفها.`,
  }),

  SALARY_ADVANCE_INSTALLMENT_DEDUCTED: (p) => {
    const deducted = Number(p.deductedAmount) || 0;

    if (deducted <= 0) {
      return {
        title: 'تأجيل قسط سلفة الراتب',
        message: [
          `لم يُخصم قسط السلفة من راتب ${p.period} لأن صافي الراتب لم يكفِ.`,
          `تمت إضافة المبلغ المستحق (${n2(p.dueAmount)}) إلى قسط الشهر القادم.`,
        ].join('\n'),
      };
    }

    const lines = [`تم خصم قسط سلفة بمبلغ ${n2(deducted)} من راتب ${p.period}.`];

    if (p.carriedAmount > 0) {
      lines.push(
        `صافي الراتب لم يغطِّ القسط كاملًا (المستحق ${n2(p.dueAmount)}). تمت إضافة ${n2(p.carriedAmount)} إلى قسط الشهر القادم.`
      );
    }

    lines.push(p.completed ? 'تم سداد السلفة بالكامل.' : `الرصيد المتبقي: ${n2(p.remainingAmount)}.`);

    return {
      title: p.completed ? 'تم سداد سلفة الراتب بالكامل' : 'تم خصم قسط من سلفة الراتب',
      message: lines.join('\n'),
    };
  },

    SALARY_ADVANCE_ADMIN_NEW_REQUEST: (p) => ({
    title: 'طلب سلفة راتب جديد',
    message: `قدّم ${p.employeeName} طلب سلفة راتب بمبلغ ${n2(p.amount)}. راجع الطلب لتحديد الأقساط والموافقة عليه.`,
  }),

  SALARY_ADVANCE_REQUEST_SUBMITTED: (p) => ({
    title: 'تم إرسال طلب السلفة',
    message: `تم إرسال طلب سلفة الراتب بمبلغ ${n2(p.amount)} وهو الآن قيد المراجعة.`,
  }),

  SALARY_ADVANCE_REJECTED: (p) => ({
    title: 'تم رفض طلب السلفة',
    message: p.reason
      ? `تم رفض طلب سلفة الراتب بمبلغ ${n2(p.amount)}.\nالسبب: ${p.reason}`
      : `تم رفض طلب سلفة الراتب بمبلغ ${n2(p.amount)}.`,
  }),

  // Automated Jobs

JOB_DAILY_ATTENDANCE_SUMMARY_COMPLETED: (p) => ({
  title: 'اكتمل ملخص الحضور اليومي',
  message: [
    'تم الانتهاء من تنفيذ ملخص الحضور اليومي بنجاح.',
    '',
    `تاريخ المعالجة: ${p.processingDate}`,
    `عدد الموظفين الذين تمت معالجتهم: ${p.processedUsers ?? 0}`,
    `المنطقة الزمنية: ${p.timezone || 'UTC'}`,
  ].join('\n'),
}),

JOB_AUTO_PAYROLL_COMPLETED: (p) => ({
  title: 'اكتمل إنشاء الرواتب تلقائيًا',
  message: [
    'تم الانتهاء من إنشاء الرواتب تلقائيًا بنجاح.',
    '',
    `فترة الرواتب: ${p.processingPeriod}`,
    `عدد الموظفين الذين تمت معالجتهم: ${p.processedUsers ?? 0}`,
    `تم الإنشاء: ${p.generated ?? 0}`,
    `تم التخطي: ${p.skipped ?? 0}`,
    `المنطقة الزمنية: ${p.timezone || 'UTC'}`,
    p.advancesInDrafts > 0 ? '' : null,
    p.advancesInDrafts > 0
      ? `يوجد ${p.advancesInDrafts} راتب يتضمن أقساط سلف (إجمالي ${n2(p.advancesTotal)}). يرجى مراجعتها قبل الاعتماد.`
      : null,
  ].filter((line) => line !== null).join('\n'),
}),

JOB_YEARLY_LEAVE_RESET_COMPLETED: (p) => ({
  title: 'اكتملت إعادة ضبط سنة الإجازات',
  message: [
    'تم الانتهاء من إعادة ضبط سنة الإجازات بنجاح.',
    '',
    `السنة: ${p.year}`,
    `عدد الموظفين الذين تمت معالجتهم: ${p.processedUsers ?? 0}`,
    `المنطقة الزمنية: ${p.timezone || 'UTC'}`,
  ].join('\n'),
}),


// Attendance

ATTENDANCE_CHECKOUT_WARNING: (p) => ({
  title: 'مطلوب تسجيل الانصراف',
  message: [
    p.attendanceDate
      ? `لم تقم بتسجيل الانصراف ليوم ${p.attendanceDate}.`
      : 'لم تقم بتسجيل الانصراف بعد.',

    p.checkInTime
      ? `وقت تسجيل الحضور: ${p.checkInTime}`
      : null,

    p.expectedCheckout
      ? `موعد الانصراف المتوقع: ${p.expectedCheckout}`
      : null,

    p.warningDeadline
      ? `يرجى تسجيل الانصراف قبل ${p.warningDeadline}.`
      : 'يرجى تسجيل الانصراف قبل انتهاء المهلة المسموح بها.',

    '',
    'إذا لم تقم بتسجيل الانصراف قبل انتهاء المهلة، قد يتم إلغاء سجل حضورك تلقائيًا.',
  ]
    .filter(Boolean)
    .join('\n'),
}),
ATTENDANCE_CHECKOUT_REMINDER: (p) => ({
  title: 'تذكير بتسجيل الانصراف',
  message: [
    p.attendanceDate
      ? `سجل حضورك بتاريخ ${p.attendanceDate} ما زال مفتوحًا.`
      : 'سجل حضورك ما زال مفتوحًا.',

    p.checkInTime
      ? `وقت تسجيل الحضور: ${p.checkInTime}`
      : null,

    p.branchName
      ? `الفرع: ${p.branchName}`
      : null,

    '',
    'يُرجى تسجيل الانصراف في أقرب وقت لتجنب إبطال سجل الحضور تلقائيًا.',
  ]
    .filter(Boolean)
    .join('\n'),
}),


ATTENDANCE_AUTO_INVALIDATED: (p) => ({
  title: 'تم إبطال سجل الحضور',

  message: [
    p.attendanceDate
      ? `تم إبطال سجل حضورك ليوم ${p.attendanceDate} تلقائيًا.`
      : 'تم إبطال سجل الحضور الخاص بك تلقائيًا.',

    p.branchName
      ? `الفرع: ${p.branchName}`
      : null,

    p.checkInTime
      ? `وقت تسجيل الحضور: ${p.checkInTime}`
      : null,

    p.checkOutTime
      ? `وقت تسجيل الانصراف: ${p.checkOutTime}`
      : null,

    p.reasonLabel
      ? `السبب: ${p.reasonLabel}`
      : null,

    p.invalidationTime
      ? `وقت الإبطال: ${p.invalidationTime}`
      : null,

    p.timezone
      ? `المنطقة الزمنية: ${p.timezone}`
      : null,
  ]
    .filter(Boolean)
    .join('\n'),
}),
ATTENDANCE_AUTO_INVALIDATED_ADMIN: (p) => ({
  title: 'تم إبطال سجل حضور',

  message: [
    p.employeeName
      ? `الموظف: ${p.employeeName}`
      : null,

    p.branchName
      ? `الفرع: ${p.branchName}`
      : null,

    p.attendanceDate
      ? `التاريخ: ${p.attendanceDate}`
      : null,

    p.checkInTime
      ? `الحضور: ${p.checkInTime}`
      : null,

    p.checkOutTime
      ? `الانصراف: ${p.checkOutTime}`
      : null,

    p.reasonLabel
      ? `السبب: ${p.reasonLabel}`
      : null,

    p.invalidationTime
      ? `وقت الإبطال: ${p.invalidationTime}`
      : null,

    p.timezone
      ? `المنطقة الزمنية: ${p.timezone}`
      : null,
  ]
    .filter(Boolean)
    .join('\n'),
}),
ATTENDANCE_NON_WORKING_DAY_ADMIN: (p) => ({
  title: 'تم تسجيل حضور في يوم غير مُجدول للعمل',
  message: [
    `الموظف: ${p.employeeName}`,
    p.reasonLabel ? `نوع اليوم: ${p.reasonLabel}` : null,
    p.checkInTime ? `وقت تسجيل الحضور: ${p.checkInTime}` : null,
    p.checkOutTime ? `وقت تسجيل الانصراف: ${p.checkOutTime}` : null,
    p.timezone ? `المنطقة الزمنية: ${p.timezone}` : null,
    '',
    'تم تسجيل هذا الحضور خارج جدول العمل المعتاد للموظف، ويحتاج إلى مراجعة من المسؤول.',
  ]
    .filter(Boolean)
    .join('\n'),
}),

// ATTENDANCE_AUTO_INVALIDATED: (p) => ({
//   title: 'تم إلغاء صلاحية سجل الحضور',
//   message: [
//     p.attendanceDate
//       ? `تم اعتبار سجل حضورك بتاريخ ${p.attendanceDate} غير صالح تلقائيًا.`
//       : 'تم اعتبار سجل حضورك غير صالح تلقائيًا.',

//     p.checkInTime
//       ? `وقت تسجيل الحضور: ${p.checkInTime}`
//       : null,

//     p.expectedCheckout
//       ? `موعد الانصراف المتوقع: ${p.expectedCheckout}`
//       : null,

//     '',
//     'السبب: لم يتم تسجيل الانصراف قبل الموعد المحدد.',
//   ]
//     .filter(Boolean)
//     .join('\n'),
// }),

// ATTENDANCE_AUTO_INVALIDATED_ADMIN: (p) => ({
//   title: 'سجل حضور غير صالح',
//   message: [
//     `الموظف: ${p.employeeName}`,

//     p.branchName
//       ? `الفرع: ${p.branchName}`
//       : null,

//     p.attendanceDate
//       ? `التاريخ: ${p.attendanceDate}`
//       : null,

//     p.checkInTime
//       ? `وقت تسجيل الحضور: ${p.checkInTime}`
//       : null,

//     p.expectedCheckout
//       ? `موعد الانصراف المتوقع: ${p.expectedCheckout}`
//       : null,

//     '',
//     'تم اعتبار سجل الحضور غير صالح تلقائيًا لعدم تسجيل الانصراف قبل الموعد المحدد.',
//   ]
//     .filter(Boolean)
//     .join('\n'),
// }),

// Overtime
OVERTIME_PENDING_DIGEST_ADMIN: (p) => ({
  title: 'أوفر تايم بانتظار موافقتك',
  message: [
    `${p.employees} موظف لديهم ${p.entries} سجل أوفر تايم بانتظار موافقتك.`,
    '',
    'لا يدخل الأوفر تايم المعلّق في الرواتب إلا بعد اعتماده. راجعي كل سجل واعتمديه أو ارفضيه.',
  ].join('\n'),
}),
};
