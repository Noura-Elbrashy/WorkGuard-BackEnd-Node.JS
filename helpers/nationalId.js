const { encrypt } = require('../security/fieldCrypto');




// const nidAad = (tenantId, id) => `${tenantId}:${id}:nid`;   // aad مختلف عن الـ IBAN


const NID_RE = /^[A-Z0-9]{5,30}$/;
const normalizeNid = (s) => String(s).replace(/[\s-]+/g, '').toUpperCase();
const maskNid = (v) => `****${v.slice(-4)}`;
const nidAad = (tenantId, userId) => `${tenantId}:${userId}:nid`;

/** بيرجّع { nationalIdEnc, nationalIdMasked } أو null لو الرقم غير صالح */
function sealNid(raw, tenantId, userId) {
  const v = normalizeNid(raw);
  if (!NID_RE.test(v)) return null;
  return { nationalIdEnc: encrypt(v, nidAad(tenantId, userId)), nationalIdMasked: maskNid(v) };
}

module.exports = { NID_RE, normalizeNid, maskNid, nidAad, sealNid };