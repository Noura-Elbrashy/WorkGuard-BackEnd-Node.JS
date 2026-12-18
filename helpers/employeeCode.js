const User = require('../models/User');
const Tenant = require('../models/Tenant');

const CODE_RE = /^[A-Z0-9][A-Z0-9._/-]{0,29}$/;

/** undefined = غير مرسل | null = فاضي | false = غير صالح | string = مقبول */
function normalizeEmployeeCode(v) {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const s = String(v).trim().toUpperCase();
  if (!s) return null;
  return CODE_RE.test(s) ? s : false;
}

/**
 * counter atomic على الـ Tenant (آمن مع الطلبات المتزامنة).
 * بتتخطى أي كود يدوي مأخوذ. أي فجوات في الترقيم مقبولة (فشل/تخطي).
 */
async function allocateEmployeeCodes(tenantId, count) {
  const out = [];
  for (let attempt = 0; out.length < count && attempt < 5; attempt++) {
    const need = count - out.length;
    const tenant = await Tenant.findOneAndUpdate(
      { _id: tenantId },
      { $inc: { 'employeeCodeSettings.counter': need } },
      { new: true, projection: { employeeCodeSettings: 1 } }
    ).lean();
    if (!tenant) throw new Error('Tenant not found');

    const { prefix = 'EMP-', padLength = 4, counter } = tenant.employeeCodeSettings;
    const candidates = Array.from({ length: need }, (_, i) =>
      `${prefix}${String(counter - need + 1 + i).padStart(padLength, '0')}`);

    const taken = new Set(
      (await User.find({ tenantId, employeeCode: { $in: candidates } }).select('employeeCode').lean())
        .map((u) => u.employeeCode)
    );
    out.push(...candidates.filter((c) => !taken.has(c)));
  }
  if (out.length < count) throw new Error('Could not allocate employee codes');
  return out;
}

module.exports = { normalizeEmployeeCode, allocateEmployeeCodes };