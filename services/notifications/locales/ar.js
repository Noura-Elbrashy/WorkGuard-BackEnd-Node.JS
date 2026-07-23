//services/notifications/locales/ar.js
// Arabic notification templates.
// Adding this file + registering it in ./index.js is the ENTIRE cost
// of supporting a new language — no controller or service changes.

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
};
