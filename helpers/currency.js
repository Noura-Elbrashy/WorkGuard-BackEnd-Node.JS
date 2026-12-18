const SUPPORTED = new Set(
  typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency') : []
);

/** undefined = غير مرسل | null = فاضي | false = غير صالح | 'EGP' = مقبول */
function normalizeCurrency(v) {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const s = String(v).trim().toUpperCase();
  if (!s) return null;
  if (!/^[A-Z]{3}$/.test(s)) return false;
  if (SUPPORTED.size && !SUPPORTED.has(s)) return false;
  return s;
}

module.exports = { normalizeCurrency };