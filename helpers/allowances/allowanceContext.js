// helpers/allowances/allowanceContext.js
// بيحمّل بدلات الشركة السارية في شهر معيّن بـ query واحد (+ كتالوج الأنواع بالتوازي)
// ويبنيها كـ Maps في الذاكرة. بعد كده حساب أي عدد موظفين = صفر DB queries.
//
// ctx = {
//   ym,
//   types:      Map<typeId, {_id, code, name}>,
//   byScopeKey: Map<scopeKey, Map<typeId, assignment>>
// }

const AllowanceType       = require('../../models/AllowanceType');
const AllowanceAssignment = require('../../models/AllowanceAssignment');
const { toYM } = require('./allowanceShared');

const EMPTY = (ym) => ({ ym, types: new Map(), byScopeKey: new Map() });

async function loadAllowanceContext({ tenantId, year, month, session = null }) {
  const ym = toYM(year, month);
  if (!tenantId) return EMPTY(ym);

  const [types, assignments] = await Promise.all([
    AllowanceType.find({ tenantId, active: true }).select('code name').session(session).lean(),
    AllowanceAssignment.find({
      tenantId,
      active: true,
      fromYM: { $lte: ym },
      $or: [{ toYM: null }, { toYM: { $gte: ym } }],
    })
      .select('type scope scopeId role scopeKey value excluded rules fromYM toYM version')
      .session(session)
      .lean(),
  ]);

  const ctx = EMPTY(ym);
  for (const t of types) ctx.types.set(String(t._id), t);

  for (const a of assignments) {
    const typeId = String(a.type);
    if (!ctx.types.has(typeId)) continue; // نوع متوقف → مش بيتطبق

    let bucket = ctx.byScopeKey.get(a.scopeKey);
    if (!bucket) ctx.byScopeKey.set(a.scopeKey, (bucket = new Map()));

    // حماية دفاعية: لو حصل تداخل بالغلط، أعلى version يكسب
    const prev = bucket.get(typeId);
    if (!prev || a.version > prev.version) bucket.set(typeId, a);
  }

  return ctx;
}

module.exports = { loadAllowanceContext };