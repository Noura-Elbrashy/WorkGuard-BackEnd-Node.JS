const { encrypt } = require('../../security/fieldCrypto');

const METHODS = ['bank_transfer', 'cash', 'cheque', 'other'];

const normalizeAccount = (s) => String(s).replace(/[\s-]+/g, '').toUpperCase();

// الشكل العام لأي IBAN (حرفين + رقمين + باقي) ← يتفحص بـ mod-97 فقط، بدون طول لكل دولة
const looksLikeIban = (v) => /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v);

function mod97(iban) {
  let rem = 0;
  for (const ch of iban.slice(4) + iban.slice(0, 4)) {
    const v = ch >= 'A' ? ch.charCodeAt(0) - 55 : ch.charCodeAt(0) - 48;
    rem = (v > 9 ? rem * 100 + v : rem * 10 + v) % 97;
  }
  return rem === 1;
}

/** IBAN (checksum) أو رقم حساب عام (4–34 حرف/رقم) لدول مفيهاش IBAN */
function isValidAccount(v) {
  if (looksLikeIban(v)) return mod97(v);
  return /^[A-Z0-9]{4,34}$/.test(v);
}

const maskAccount = (v) =>
  v.length >= 12 ? `${v.slice(0, 4)} **** ${v.slice(-4)}` : `**** ${v.slice(-4)}`;
/**
 * body: { paymentMethod, iban }   (undefined = لا تغيير | iban:null = مسح)
 * existing: { paymentMethod, ibanMasked }
 * returns { error } | { set, ibanChange }
 */
function resolvePaymentUpdate({ paymentMethod, iban }, existing, aad) {
  if (paymentMethod === undefined && iban === undefined) return { set: {}, ibanChange: null };
  if (paymentMethod && !METHODS.includes(paymentMethod)) return { error: 'Invalid paymentMethod' };

  const method = paymentMethod !== undefined ? (paymentMethod || null) : (existing.paymentMethod ?? null);
  const oldMasked = existing.ibanMasked || null;
  const set = {};
  let newMasked = oldMasked;

  if (paymentMethod !== undefined) set.paymentMethod = method;

  if (method !== 'bank_transfer') {
    if (iban) return { error: 'IBAN is only allowed with bank transfer' };
    if (oldMasked) { set.ibanEnc = null; set.ibanMasked = null; newMasked = null; }
  } else if (iban === null) {
    set.ibanEnc = null; set.ibanMasked = null; newMasked = null;
  } else if (typeof iban === 'string' && iban.trim()) {
    const n = normalizeAccount(iban);
if (!isValidAccount(n)) return { error: 'Invalid bank account / IBAN' };
set.ibanEnc = encrypt(n, aad);
set.ibanMasked = newMasked = maskAccount(n);
    // const n = normalizeIban(iban);
    // if (!isValidIban(n)) return { error: 'Invalid IBAN' };
    // set.ibanEnc = encrypt(n, aad);
    // set.ibanMasked = newMasked = maskIban(n);
  }

  return { set, ibanChange: newMasked !== oldMasked ? { oldMasked, newMasked } : null };
}

module.exports = { METHODS, resolvePaymentUpdate };