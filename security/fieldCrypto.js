const crypto = require('crypto');

const ALGO = 'aes-256-gcm';

function keyFor(version) {
  const raw = process.env[`FIELD_ENC_KEY_V${version}`];
  if (!raw) throw new Error(`Missing FIELD_ENC_KEY_V${version}`);
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error(`FIELD_ENC_KEY_V${version} must be 32 bytes (base64)`);
  return key;
}

/** aad = tenantId:userId → الـ ciphertext مربوط بالسجل ومينفعش ينقل لموظف تاني */
function encrypt(plain, aad) {
  const version = Number(process.env.FIELD_ENC_CURRENT_VERSION || 1);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, keyFor(version), iv);
  cipher.setAAD(Buffer.from(String(aad)));
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return `v${version}:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${ct.toString('base64')}`;
}

function decrypt(payload, aad) {
  const [v, iv, tag, ct] = String(payload).split(':');
  const decipher = crypto.createDecipheriv(ALGO, keyFor(Number(v.slice(1))), Buffer.from(iv, 'base64'));
  decipher.setAAD(Buffer.from(String(aad)));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64')), decipher.final()]).toString('utf8');
}

module.exports = { encrypt, decrypt };