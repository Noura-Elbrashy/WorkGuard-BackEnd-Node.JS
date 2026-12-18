const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Log = require('../models/Log');
const scopeGuard = require('../security/scopeGuard');
const { decrypt,encrypt } = require('../security/fieldCrypto');
const { normalizeCurrency } = require('../helpers/currency');
const EntityHistory = require('../models/EntityHistory');
const { buildHistoryDocs } = require('../helpers/history/trackedChanges');

const { NID_RE, normalizeNid, maskNid, nidAad } = require('../helpers/nationalId');


const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const noStore = (res) => res.set('Cache-Control', 'no-store, private');

const guard = async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) { res.status(400).json({ message: 'Invalid id' }); return false; }
  if (!scopeGuard.isGlobalAdmin(req.user)) { res.status(403).json({ message: 'Global Admin only' }); return false; }
  if (!(await scopeGuard.canAccessUser(req.user, id))) { res.sendStatus(404); return false; }
  return true;
};

/* GET /api/users/:id/payment → طريقة الدفع + IBAN مقنّع */
exports.getPayment = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    noStore(res);
    const u = await User.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .select('paymentMethod +ibanMasked +nationalIdMasked').lean();
    if (!u) return res.sendStatus(404);
    res.json({ 
      paymentMethod: u.paymentMethod || null,
       ibanMasked: u.ibanMasked || null, hasIban: !!u.ibanMasked ,
      nationalIdMasked: u.nationalIdMasked || null
    });
  } catch (err) {
    console.error('[getPayment]', err);
    res.status(500).json({ message: 'Failed to load payment info' });
  }
};

/* POST /api/users/:id/payment/reveal → IBAN كامل (بيتسجل في الـ Log قبل الرد) */
exports.revealIban = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    noStore(res);
    const { id } = req.params;
    const u = await User.findOne({ _id: id, tenantId: req.tenantId }).select('+ibanEnc').lean();
    if (!u?.ibanEnc) return res.status(404).json({ message: 'No IBAN on file' });

    // fail-closed: مفيش كشف من غير audit
    await Log.create({
      tenantId: req.tenantId, userId: req.user._id, action: 'revealIban', status: 'success',
      reason: 'IBAN revealed', metadata: { targetUserId: id },
    });
    res.json({ iban: decrypt(u.ibanEnc, `${req.tenantId}:${id}`) });
  } catch (err) {
    console.error('[revealIban]', err.message);
    res.status(500).json({ message: 'Failed to reveal IBAN' });
  }
};

/* GET / PUT /api/users/employee-code/settings */
const CODE_PREFIX_RE = /^[A-Z0-9_-]{0,10}$/;

exports.getCodeSettings = async (req, res) => {
  const t = await Tenant.findById(req.tenantId).select('employeeCodeSettings baseCurrency').lean();

  const { prefix = 'EMP-', padLength = 4, counter = 0 } = t?.employeeCodeSettings || {};
  res.json({ prefix, padLength, baseCurrency: t?.baseCurrency || null, next: `${prefix}${String(counter + 1).padStart(padLength, '0')}` });
};

exports.updateCodeSettings = async (req, res) => {
  try {
    if (!scopeGuard.isGlobalAdmin(req.user)) return res.status(403).json({ message: 'Global Admin only' });
    const prefix = String(req.body.prefix ?? '').trim().toUpperCase();
    if (!CODE_PREFIX_RE.test(prefix)) return res.status(400).json({ message: 'Invalid prefix (A-Z, 0-9, - _ ; max 10)' });

    await Tenant.updateOne({ _id: req.tenantId }, { $set: { 'employeeCodeSettings.prefix': prefix } });
    Log.create({
      tenantId: req.tenantId, userId: req.user._id, action: 'updateEmployeeCodePrefix',
      status: 'success', metadata: { prefix },
    }).catch(() => {});
    res.json({ prefix });
  } catch (err) {
    console.error('[updateCodeSettings]', err);
    res.status(500).json({ message: 'Failed to update settings' });
  }
};


exports.updateBaseCurrency = async (req, res) => {
  try {
    if (!scopeGuard.isGlobalAdmin(req.user)) return res.status(403).json({ message: 'Global Admin only' });
    const currency = normalizeCurrency(req.body.currency);
    if (!currency) return res.status(400).json({ message: 'Invalid currency (ISO 4217, e.g. EGP)' });
    await Tenant.updateOne({ _id: req.tenantId }, { $set: { baseCurrency: currency } });
    Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'updateBaseCurrency',
      status: 'success', metadata: { currency } }).catch(() => {});
    res.json({ baseCurrency: currency });   // الموظفين الحاليين ما بيتأثروش، دي افتراضي للجدد فقط
  } catch (err) {
    console.error('[updateBaseCurrency]', err);
    res.status(500).json({ message: 'Failed to update currency' });
  }
};



/* PUT /api/users/:id/national-id   body: { value: string | null } */
exports.setNationalId = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    noStore(res);
    const { id } = req.params;
    const raw = req.body?.value;

    const prev = await User.findOne({ _id: id, tenantId: req.tenantId }).select('+nationalIdMasked').lean();
    if (!prev) return res.sendStatus(404);

    let set;
    if (raw === null || raw === '') {
      if (!prev.nationalIdMasked) return res.json({ nationalIdMasked: null });   // مفيش حاجة تتمسح
      set = { nationalIdEnc: null, nationalIdMasked: null };
    } else {
      const v = normalizeNid(raw);
      if (!NID_RE.test(v)) return res.status(400).json({ message: 'Invalid ID number (5-30 letters/digits)' });
      set = { nationalIdEnc: encrypt(v, nidAad(req.tenantId, id)), nationalIdMasked: maskNid(v) };
    }
    await User.updateOne({ _id: id, tenantId: req.tenantId }, { $set: set });

    // هيستوري: القيم مقنّعة فقط
    EntityHistory.insertMany(buildHistoryDocs({
      tenantId: req.tenantId, entityType: 'user', entityId: id,
      changes: [{ field: 'nationalId', oldValue: prev.nationalIdMasked || null, newValue: set.nationalIdMasked }],
      actor: req.user, source: 'admin',
    })).catch((e) => console.error('[nationalId history]', e.message));

    Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'updateNationalId', status: 'success',
      metadata: { targetUserId: id, cleared: set.nationalIdEnc === null } }).catch(() => {});
    res.json({ nationalIdMasked: set.nationalIdMasked });
  } catch (e) {
    console.error('[setNationalId]', e.message);
    res.status(500).json({ message: 'Failed to save ID number' });
  }
};

/* POST /api/users/:id/national-id/reveal */
exports.revealNationalId = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    noStore(res);
    const { id } = req.params;
    const u = await User.findOne({ _id: id, tenantId: req.tenantId }).select('+nationalIdEnc').lean();
    if (!u?.nationalIdEnc) return res.status(404).json({ message: 'No ID number on file' });

    await Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'revealNationalId', status: 'success',
      metadata: { targetUserId: id } });                       // fail-closed
    res.json({ value: decrypt(u.nationalIdEnc, nidAad(req.tenantId, id)) });
  } catch (e) {
    console.error('[revealNationalId]', e.message);
    res.status(500).json({ message: 'Failed to reveal ID number' });
  }
};