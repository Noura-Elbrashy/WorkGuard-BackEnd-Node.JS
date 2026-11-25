// controllers/allowance.controller.js
// رفيع: validate → service → response. tenantId دايماً من req.tenantId (السيرفر) مش من الـ body.
const mongoose = require('mongoose');
const svc = require('../services/allowance.service');
const v   = require('../validators/allowance.validator');
const { AllowanceError } = svc;

const isId = (id) => mongoose.Types.ObjectId.isValid(id);

const handle = (name, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof AllowanceError)
      return res.status(err.status).json({ code: err.code, message: err.message, ...err.extra });
    if (err?.code === 11000)
      return res.status(409).json({ code: 'DUPLICATE', message: 'A record with the same key already exists' });
    if (err?.name === 'ValidationError')
      return res.status(400).json({ code: 'VALIDATION', message: err.message });
    console.error(`[Allowance] ${name} error:`, err);
    res.status(500).json({ message: `Failed to ${name}` });
  }
};

const bad = (res, error) => res.status(400).json({ code: 'VALIDATION', message: error });
const ctx = (req) => ({ tenantId: req.tenantId, actor: req.user });

/* ───────── Types ───────── */
exports.listTypes = handle('list allowance types', async (req, res) => {
  const data = await svc.listTypes({ tenantId: req.tenantId, includeInactive: req.query.includeInactive === 'true' });
  res.json({ data });
});

exports.createType = handle('create allowance type', async (req, res) => {
  const { error, value } = v.validateTypeCreate(req.body);
  if (error) return bad(res, error);
  res.status(201).json({ data: await svc.createType({ ...ctx(req), data: value }) });
});

exports.updateType = handle('update allowance type', async (req, res) => {
  if (!isId(req.params.id)) return bad(res, 'Invalid id');
  const { error, value } = v.validateTypeUpdate(req.body);
  if (error) return bad(res, error);
  res.json({ data: await svc.updateType({ ...ctx(req), id: req.params.id, data: value }) });
});

/* ───────── Assignments ───────── */
exports.listAssignments = handle('list allowances', async (req, res) => {
  res.json(await svc.listAssignments({ ...ctx(req), filters: req.query }));
});

exports.createAssignment = handle('create allowance', async (req, res) => {
  const { error, value } = v.validateAssignmentCreate(req.body);
  if (error) return bad(res, error);
  res.status(201).json({ data: await svc.createAssignment({ ...ctx(req), data: value }) });
});

exports.reviseAssignment = handle('revise allowance', async (req, res) => {
  if (!isId(req.params.id)) return bad(res, 'Invalid id');
  const { error, value } = v.validateRevise(req.body);
  if (error) return bad(res, error);
  res.json({ data: await svc.reviseAssignment({ ...ctx(req), id: req.params.id, data: value }) });
});

exports.endAssignment = handle('end allowance', async (req, res) => {
  if (!isId(req.params.id)) return bad(res, 'Invalid id');
  const { error, value } = v.validateEnd(req.body);
  if (error) return bad(res, error);
  res.json({ data: await svc.endAssignment({ ...ctx(req), id: req.params.id, toYM: value.toYM }) });
});

exports.history = handle('load allowance history', async (req, res) => {
  if (!isId(req.params.id)) return bad(res, 'Invalid id');
  res.json({ data: await svc.getHistory({ ...ctx(req), id: req.params.id }) });
});

exports.bulkPreview = handle('preview bulk allowance', async (req, res) => {
  const { error, value } = v.validateBulk(req.body);
  if (error) return bad(res, error);
  res.json(await svc.previewBulk({ ...ctx(req), data: value }));
});

exports.bulkCreate = handle('bulk create allowances', async (req, res) => {
  const { error, value } = v.validateBulk(req.body);
  if (error) return bad(res, error);
  res.status(201).json(await svc.bulkCreate({ ...ctx(req), data: value }));
});

exports.effective = handle('load effective allowances', async (req, res) => {
  const { userId } = req.query;
  const year = Number(req.query.year), month = Number(req.query.month);
  if (!isId(userId)) return bad(res, 'Invalid userId');
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return bad(res, 'Invalid year or month');
  res.json(await svc.effectivePreview({ ...ctx(req), userId, year, month }));
});