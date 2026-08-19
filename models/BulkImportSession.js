const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

/* ============================================================
   BulkImportSession
   ✅ نتيجة الـ validate بتتخزن هنا مؤقتًا (TTL) قبل الـ confirm
   ✅ كده مش محتاجين نرفع الملف تاني وقت الـ confirm، وميحصلش
      اختلاف بين اللي شافه الأدمن في الـ preview واللي بيتحفظ فعليًا
============================================================ */
const rowSchema = new mongoose.Schema({
  rowNumber: { type: Number, required: true },
  raw:       { type: mongoose.Schema.Types.Mixed },   // الصف الخام من الإكسل
  normalized:{ type: mongoose.Schema.Types.Mixed },    // بعد التطبيع (جاهز لـ User.create)
  status:    { type: String, enum: ['valid', 'invalid'], required: true },
  errors:    [{ field: String, message: String }],
}, { _id: false });

const BulkImportSessionSchema = new mongoose.Schema({
  tenantId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  createdBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type:       { type: String, enum: ['employee_import'], default: 'employee_import' },

  fileName:    String,
  totalRows:   { type: Number, default: 0 },
  validRows:   { type: Number, default: 0 },
  invalidRows: { type: Number, default: 0 },

  rows: [rowSchema],

  // ✅ نتيجة فحص الـ Subscription Limits على مستوى الملف كامل (وقت الـ validate)
 subscriptionCheck: {
    allowed:        Boolean,
    message:        String,
    // ✅ للعرض في الفرونت (نص جاهز من buildSubscriptionWarning)
    employeesOverage: mongoose.Schema.Types.Mixed,
    adminsOverage:    mongoose.Schema.Types.Mixed,
    // ✅ الأرقام الخام اللازمة لإنشاء overage charge فعلي وقت الـ confirm —
    // منفصلة عن نص العرض عشان القيم متتلخبطش أو تتفقد وقت التحويل لـ warning message
    employeesChargeInfo: mongoose.Schema.Types.Mixed, // { extraUnits, unitPrice, currency }
    adminsChargeInfo:    mongoose.Schema.Types.Mixed,
  },

  status: {
    // ✅ 'processing' هي الحالة اللي بتمنع أي Confirm تاني يمسك نفس الـ session
    // في نفس الوقت — atomic claim بيحوّل الحالة لها قبل ما أي batch يبدأ
    type: String,
    enum: ['validated', 'processing', 'confirmed', 'partial', 'expired', 'failed'],
    default: 'validated',
  },
  processingStartedAt: { type: Date, default: null },

  // ✅ Billing — منفصل تمامًا عن حالة الاستيراد نفسه. الموظفين ممكن يتضافوا
  // بنجاح كامل والـ billing يفضل pending لو فشل الاتصال بخدمة الفوترة —
  // ده مقصود ومش بيرجع الموظفين اللي اتضافوا فعليًا
  billingStatus: {
    type: String,
    enum: ['none', 'not_required', 'completed', 'pending_retry', 'failed'],
    default: 'none',
  },
  billingError:    { type: String, default: null },
  billingChargeSnapshot: { type: mongoose.Schema.Types.Mixed, default: null }, 
  billingAttempts: { type: Number, default: 0 },
  billingLastAttemptAt: { type: Date, default: null },

  confirmResult: {
  imported: {
    type: Number,
    default: 0,
  },

  importedEmployees: {
    type: Number,
    default: 0,
  },

  importedAdmins: {
    type: Number,
    default: 0,
  },

  failed: {
    type: Number,
    default: 0,
  },

  createdUserIds: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
},

  expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL index
}, { timestamps: true });

BulkImportSessionSchema.plugin(tenantPlugin);

module.exports = mongoose.model('BulkImportSession', BulkImportSessionSchema);