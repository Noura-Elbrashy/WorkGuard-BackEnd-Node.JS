//helper/bulkImport/validateEmployeeRows.js
const mongoose  = require('mongoose');
const User      = require('../../models/User');
const Branch    = require('../../models/Branch');
const Department = require('../../models/Department');
const Tenant    = require('../../models/Tenant');
const scopeGuard = require('../../security/scopeGuard');
const { isValidTimezone, resolveTimezone, localDateStringToUTC } = require('../normalizeDay');
const { parseBirthDate } = require('../history/trackedChanges');
const { normalizeCurrency } = require('../currency');
const { normalizeEmployeeCode } = require('../employeeCode');
const { NID_RE, normalizeNid, sealNid } = require('../nationalId');

// الرقم القومي ما يتخزّنش plain حتى في raw بتاع الصفوف الغلط
const scrubRaw = (r) => (r['National ID'] ? { ...r, 'National ID': '***' } : r);


const VALID_DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// ✅ حتى 5000 صف في الملف الواحد — أعلى من كده يفضل الشركة تقسّم الملف
// لملفين لسهولة المراجعة والتصحيح، مش قيد تقني بحت
const MAX_ROWS = Number(process.env.BULK_IMPORT_MAX_ROWS || 5000);

/* ── نفس فورمولا الفرونت بالظبط (calcWorkingHours في AddEmployee.jsx) ── */
function calcWorkingHours(start, end, isNightShift) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let s = sh * 60 + sm, e = eh * 60 + em;
  if (isNightShift && e <= s) e += 1440;
  return Math.max(0, (e - s) / 60);
}

function parseBool(val, def = false) {
  if (val === undefined || val === null || val === '') return def;
  const s = String(val).trim().toLowerCase();
  return ['yes', 'true', '1', 'y'].includes(s);
}

function parseListCell(val) {
  if (!val) return [];
  return String(val).split(',').map(s => s.trim()).filter(Boolean);
}

/* ── يلاقي فرع/قسم بالاسم (case-insensitive)، ويرفض لو الاسم غامض ── */
function matchByName(name, collection, labelSingular) {
  const target = name.trim().toLowerCase();
  const matches = collection.filter(c => c.name.trim().toLowerCase() === target);
  if (matches.length === 0) return { error: `${labelSingular} "${name}" not found` };
  if (matches.length > 1) return { error: `${labelSingular} "${name}" is ambiguous — multiple ${labelSingular.toLowerCase()}s share this name` };
  return { id: matches[0]._id };
}

/* ============================================================
   validateEmployeeRows
   rawRows: [{ Name, Email, Role, ... }]  (مباشرة من الإكسل، مفاتيح = عناوين الأعمدة)
   importer: req.user (اللي بيعمل الاستيراد)
   tenantId, req.tenantTimezone
============================================================ */
async function validateEmployeeRows(rawRows, { tenantId, importer, tenantTimezone }) {
  if (!Array.isArray(rawRows) || !rawRows.length) {
    throw Object.assign(new Error('File contains no rows'), { statusCode: 400 });
  }
  if (rawRows.length > MAX_ROWS) {
    throw Object.assign(new Error(`File exceeds maximum of ${MAX_ROWS} rows per import`), { statusCode: 400 });
  }

  const isImporterGlobalAdmin = scopeGuard.isGlobalAdmin(importer);

  // ✅ نجيب كل الفروع/الأقسام/الموظفين الحاليين مرة واحدة (batch) بدل query لكل صف
  const [branches, departments, existingUsers, tenantDoc] = await Promise.all([
    Branch.find({ tenantId }).select('name timezone').lean(),
    Department.find({ tenantId }).select('name').lean(),
    User.find({ tenantId }).select('email employeeCode').lean(),
    Tenant.findById(tenantId).select('timezone baseCurrency').lean(),
  ]);

  const existingEmails = new Set(existingUsers.map(u => u.email.toLowerCase()));

  const seenEmailsInFile = new Set();

const existingCodes = new Set(existingUsers.map((u) => u.employeeCode).filter(Boolean));
const seenCodesInFile = new Set();

  const results = [];
  let adminCountInFile = 0;

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // +2 لأن صف 1 هو الـ header في الإكسل
    const errors = [];
    const push = (field, message) => errors.push({ field, message });

    const name  = String(raw['Name'] || '').trim();
    const email = String(raw['Email'] || '').trim().toLowerCase();
    const role  = String(raw['Role'] || 'staff').trim().toLowerCase() || 'staff';

    if (!name) push('Name', 'Name is required');
    if (!email) push('Email', 'Email is required');
    else if (!/.+@.+\..+/.test(email)) push('Email', 'Invalid email format');
    else {
      if (existingEmails.has(email)) push('Email', 'Email already exists in this company');
      if (seenEmailsInFile.has(email)) push('Email', 'Duplicate email within this file');
      seenEmailsInFile.add(email);
    }

    if (!['staff', 'admin'].includes(role)) push('Role', 'Role must be "staff" or "admin"');

    // ✅ قاعدة جديدة: بس Global Admin يقدر يستورد صفوف Role=admin
    if (role === 'admin') {
      adminCountInFile++;
      if (!isImporterGlobalAdmin) {
        push('Role', 'Only a Global Admin can import employees with Role = admin');
      }
    }

    // ── Branches ──
    const branchNames = parseListCell(raw['Branch(es)']);
    const branchIds = [];
    if (!branchNames.length) {
      push('Branch(es)', 'At least one branch is required');
    } else {
      for (const bn of branchNames) {
        const r = matchByName(bn, branches, 'Branch');
        if (r.error) push('Branch(es)', r.error);
        else branchIds.push(r.id);
      }
    }

    // ✅ لو المستورِد مش Global Admin، لازم كل الفروع تكون داخل نطاقه
    if (!isImporterGlobalAdmin && branchIds.length) {
      const allowed = (importer.adminScope?.branches || []).map(String);
      const outside = branchIds.filter(id => !allowed.includes(String(id)));
      if (outside.length) push('Branch(es)', 'One or more branches are outside your admin scope');
    }

    // ── Departments (اختياري) ──
    const deptNames = parseListCell(raw['Department(s)']);
    const deptIds = [];
    for (const dn of deptNames) {
      const r = matchByName(dn, departments, 'Department');
      if (r.error) push('Department(s)', r.error);
      else deptIds.push(r.id);
    }

    // ── Workforce Participation ──
    let workforceParticipation = String(raw['Workforce Participation'] || 'INCLUDED').trim().toUpperCase();
    if (!['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
      push('Workforce Participation', 'Must be INCLUDED or VIEW_CONTROL');
    }
    if (workforceParticipation === 'VIEW_CONTROL') {
      if (!isImporterGlobalAdmin) push('Workforce Participation', 'Only a Global Admin can import VIEW_CONTROL accounts');
      if (role !== 'admin') push('Workforce Participation', 'VIEW_CONTROL is only applicable to admin accounts');
    }
    const isViewControl = workforceParticipation === 'VIEW_CONTROL';

    // ── Admin Scope (لو Role=admin) ──
    let adminScope = { type: null, branches: [] };
    if (role === 'admin') {
      const scopeType = String(raw['Admin Scope Type'] || '').trim().toUpperCase();
      if (!['GLOBAL', 'BRANCH'].includes(scopeType)) {
        push('Admin Scope Type', 'Required — must be GLOBAL or BRANCH when Role = admin');
      } else if (scopeType === 'BRANCH') {
        const scopeBranchNames = parseListCell(raw['Admin Scope Branches']);
        const scopeBranchIds = [];
        if (!scopeBranchNames.length) {
          push('Admin Scope Branches', 'Required when Admin Scope Type = BRANCH');
        } else {
          for (const bn of scopeBranchNames) {
            const r = matchByName(bn, branches, 'Branch');
            if (r.error) push('Admin Scope Branches', r.error);
            else scopeBranchIds.push(r.id);
          }
        }
        adminScope = { type: 'BRANCH', branches: scopeBranchIds };
      } else {
        adminScope = { type: 'GLOBAL', branches: [] };
      }
    }

    // ── Work Schedule (مش مطلوب لو VIEW_CONTROL) ──
    let salary = 0, workStartTime = '09:00', workEndTime = '17:00';
    let workingDaysNames = [], workingHoursPerDay = 8, requiredWorkingDays = 0;

    if (!isViewControl) {
      salary = Number(raw['Salary']);
      if (!raw['Salary'] || isNaN(salary) || salary <= 0) push('Salary', 'Salary is required and must be > 0');

      workStartTime = String(raw['Work Start Time'] || '').trim();
      workEndTime   = String(raw['Work End Time']   || '').trim();
      const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!timeRe.test(workStartTime)) push('Work Start Time', 'Required — format HH:MM');
      if (!timeRe.test(workEndTime))   push('Work End Time', 'Required — format HH:MM');

      const isNightShift = parseBool(raw['Is Night Shift']);
      if (timeRe.test(workStartTime) && timeRe.test(workEndTime)) {
        workingHoursPerDay = calcWorkingHours(workStartTime, workEndTime, isNightShift);
        if (workingHoursPerDay <= 0) push('Work End Time', 'End time must be after start time (check Is Night Shift)');
      }

      workingDaysNames = parseListCell(raw['Working Days']);
      if (!workingDaysNames.length) {
        push('Working Days', 'At least one working day is required');
      } else {
        const invalidDays = workingDaysNames.filter(d => !VALID_DAYS.includes(d));
        if (invalidDays.length) push('Working Days', `Invalid day name(s): ${invalidDays.join(', ')}`);
      }
      requiredWorkingDays = workingDaysNames.length; // ✅ auto — نفس منطق الفرونت
    }

    // ── Work Timezone (اختياري، لازم IANA صحيح لو موجود) ──
    const workTimezoneRaw = String(raw['Work Timezone'] || '').trim();
    if (workTimezoneRaw && !isValidTimezone(workTimezoneRaw)) {
      push('Work Timezone', 'Invalid timezone — must be a valid IANA timezone (e.g. Africa/Cairo)');
    }

    // ── Birth Date (اختياري) ──
const birth = parseBirthDate(String(raw['Birth Date'] ?? '').trim());
if (birth.error) push('Birth Date', birth.error);


// ── Employee Code (اختياري، فاضي = تلقائي) ──
const codeInput = normalizeEmployeeCode(String(raw['Employee Code'] ?? ''));
if (codeInput === false) push('Employee Code', 'Invalid code (A-Z, 0-9, . _ / - ; max 30)');
else if (codeInput) {
  if (isViewControl) push('Employee Code', 'View & Control accounts cannot have an employee code');   // NEW
  if (!isImporterGlobalAdmin) push('Employee Code', 'Only a Global Admin can set custom employee codes');
  if (existingCodes.has(codeInput)) push('Employee Code', 'Code already exists in this company');
  if (seenCodesInFile.has(codeInput)) push('Employee Code', 'Duplicate code within this file');
  seenCodesInFile.add(codeInput);
}

// ── Currency (اختياري، فاضي = عملة الشركة) ──
const curInput = normalizeCurrency(String(raw['Currency'] ?? ''));
if (curInput === false) push('Currency', 'Invalid ISO 4217 code (e.g. EGP, AED, USD)');
else if (curInput && isViewControl) push('Currency', 'View & Control accounts have no currency');
const currency = isViewControl ? null : (curInput || tenantDoc?.baseCurrency || null);
if (!isViewControl && !currency) push('Currency', 'Company currency is not set: fill this column or set it in settings');



    // ── National ID (اختياري، Global Admin فقط، بيتشفّر تحت) ──
    const nidRaw = String(raw['National ID'] ?? '').trim();
    if (nidRaw) {
      if (!isImporterGlobalAdmin) push('National ID', 'Only a Global Admin can import national ID numbers');
      else if (isViewControl) push('National ID', 'View & Control accounts cannot have a national ID');
      else if (!NID_RE.test(normalizeNid(nidRaw))) push('National ID', 'Invalid ID number (5-30 letters/digits)');
    }


    // ── Employment Dates ──
    const isSingleBranchForTZ = branchIds.length === 1;
    const branchDocForTZ = isSingleBranchForTZ ? branches.find(b => String(b._id) === String(branchIds[0])) : null;
    const effectiveTZ = (workTimezoneRaw && isValidTimezone(workTimezoneRaw))
      ? workTimezoneRaw
      : resolveTimezone(branchDocForTZ, tenantDoc);

    let employmentStartDate = new Date();
    const empStartRaw = String(raw['Employment Start Date'] || '').trim();
    if (empStartRaw) {
      const parsed = localDateStringToUTC(empStartRaw, effectiveTZ);
      if (!parsed || isNaN(parsed.getTime())) push('Employment Start Date', 'Invalid date — use YYYY-MM-DD');
      else employmentStartDate = parsed;
    }

    let originalEmploymentStartDate = employmentStartDate;
    const origStartRaw = String(raw['Original Employment Start Date'] || '').trim();
    if (origStartRaw) {
      const parsedOrig = localDateStringToUTC(origStartRaw, effectiveTZ);
      if (!parsedOrig || isNaN(parsedOrig.getTime())) {
        push('Original Employment Start Date', 'Invalid date — use YYYY-MM-DD');
      } else if (parsedOrig.getTime() > employmentStartDate.getTime()) {
        push('Original Employment Start Date', 'Cannot be after Employment Start Date');
      } else {
        originalEmploymentStartDate = parsedOrig;
      }
    }

        const userId = errors.length ? null : new mongoose.Types.ObjectId();
    const sealed = userId && nidRaw ? sealNid(nidRaw, tenantId, userId) : null;


    const normalized = errors.length ? null : {
      name, email, role,currency,
      employeeCode: isViewControl ? null : (codeInput || null),
      branches: branchIds,
      departments: deptIds,
      phone: String(raw['Phone'] || '').trim() || undefined,
      address: String(raw['Address'] || '').trim() || undefined,
      salary,
      birthDate: birth.value,
      workStartTime, workEndTime,
      workingDaysNames,
      workingHoursPerDay,     //  auto-computed
      requiredWorkingDays,    // auto-computed
      isNightShift: parseBool(raw['Is Night Shift']),
      // ✅ Allow Remote Absence و Allowed Transit Minutes مش متاحين من الاستيراد —
      // إعدادات دقيقة على مستوى الفرد، الأدمن يعدّلهم بعد كده من Edit Employee لو محتاج
      workTimezone: workTimezoneRaw || null,
      employmentStartDate,
      originalEmploymentStartDate,
      workforceParticipation,
      adminScope,
      effectiveTZ,
            userId,
      nationalIdEnc: sealed?.nationalIdEnc ?? null,
      nationalIdMasked: sealed?.nationalIdMasked ?? null,

    };

    results.push({
      rowNumber,
      raw: scrubRaw(raw),
      normalized,
      status: errors.length ? 'invalid' : 'valid',
      errors,
    });
  });

  return {
    rows: results,
    totalRows: results.length,
    validRows: results.filter(r => r.status === 'valid').length,
    invalidRows: results.filter(r => r.status === 'invalid').length,
  };
}

module.exports = { validateEmployeeRows, MAX_ROWS };