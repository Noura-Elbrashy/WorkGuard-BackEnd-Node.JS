



// /* ============================================================
//    controllers/reports/companyReportController.js
//    ✅ Multi-tenant SaaS — tenantId ممرر لكل الـ helpers
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const path = require('path');
// const os   = require('os');
// const fs   = require('fs');

// const scopeGuard = require('../../security/scopeGuard');

// const { buildCompanyMonthReport, buildCompanyYearReport } = require('../../helpers/reports/buildcompanyreports');
// const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');
// const generateCompanyExcel = require('../../helpers/reports/generatecompanyexcel');

// /* ── helpers ── */
// function parseCommonQuery(query) {
//   const {
//     year, month,
//     branchId, departmentId,
//     topLimit            = '10',
//     payrollApprovedOnly = 'true',
//     includeDays         = 'false',
//     format              = 'json',
//     page                = '1',
//     limit               = '50',
//   } = query;

//   return {
//     year:               parseInt(year,  10),
//     month:              month ? parseInt(month, 10) : undefined,
//     branchId:           branchId     || 'all',
//     departmentId:       departmentId || 'all',
//     topLimit:           parseInt(topLimit, 10) || 10,
//     payrollApprovedOnly:payrollApprovedOnly !== 'false',
//     includeDays:        includeDays === 'true',
//     format:             format.toLowerCase(),
//     page:               Math.max(parseInt(page,  10) || 1, 1),
//     limit:              Math.min(parseInt(limit, 10) || 50, 200),
//   };
// }

// function validateYearMonth(y, m, res) {
//   if (!y || isNaN(y) || y < 2000 || y > 2100) {
//     res.status(400).json({ success: false, message: 'Valid year is required (2000–2100)' });
//     return false;
//   }
//   if (m !== undefined && (isNaN(m) || m < 1 || m > 12)) {
//     res.status(400).json({ success: false, message: 'month must be 1–12' });
//     return false;
//   }
//   return true;
// }

// async function streamFile(res, tmpPath, mimeType, filename) {
//   res.setHeader('Content-Type', mimeType);
//   res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
//   const stream = fs.createReadStream(tmpPath);
//   stream.pipe(res);
//   stream.on('close', () => fs.unlink(tmpPath, () => {}));
//   stream.on('error', (err) => {
//     console.error('[companyReportController] stream error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent) res.status(500).json({ success: false, message: 'Stream error' });
//   });
// }


// /* ============================================================
//    GET /api/reports/company/month
// ============================================================ */
// async function getCompanyMonthReport(req, res) {
//   const p     = parseCommonQuery(req.query);
//   const admin = req.user || req.admin;

//   if (!admin) return res.status(401).json({ success: false, message: 'Unauthorized' });

//   if (!scopeGuard.isGlobalAdmin(admin)) {
//     const allowedBranches = admin.adminScope?.branches?.map(String) || [];
//     if (p.branchId !== 'all' && !allowedBranches.includes(String(p.branchId)))
//       return res.status(403).json({ success: false, message: 'You cannot access this branch' });
//   }

//   if (!validateYearMonth(p.year, p.month, res)) return;
//   if (!p.month)
//     return res.status(400).json({ success: false, message: 'month is required for monthly report' });
//   if (!['json', 'pdf', 'excel'].includes(p.format))
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

//   let report;
//   try {
//     // ✅ tenantId ممرر للـ helper
//     report = await buildCompanyMonthReport({
//       tenantId:           req.tenantId,
//       year:               p.year,
//       month:              p.month,
//       branchId:           p.branchId,
//       departmentId:       p.departmentId,
//       admin,
//       topLimit:           p.topLimit,
//       payrollApprovedOnly:p.payrollApprovedOnly,
//       includeDays:        p.includeDays,
//       page:               p.format === 'json' ? p.page  : 1,
//       limit:              p.format === 'json' ? p.limit : 9999,
//     });

    
//   } catch (err) {
//     console.error('[getCompanyMonthReport]', err);
//     return res.status(500).json({ success: false, message: err.message });
//   }

//   if (p.format === 'json') return res.json({ success: true, data: report });

//   const label   = `${p.year}_${String(p.month).padStart(2, '0')}`;
//   const base    = `company_month_${label}`;
//   const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
//   const tmpPath = path.join(os.tmpdir(), `${base}_${Date.now()}.${ext}`);

//   try {
//     if (p.format === 'pdf') {
//       await generateCompanyPdf(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
//     } else {
//       await generateCompanyExcel(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `${base}.xlsx`);
//     }
//   } catch (err) {
//     console.error('[getCompanyMonthReport] file error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }


// /* ============================================================
//    GET /api/reports/company/year
// ============================================================ */
// async function getCompanyYearReport(req, res) {
//   const p     = parseCommonQuery(req.query);
//   const admin = req.user || req.admin;

//   if (!admin) return res.status(401).json({ success: false, message: 'Unauthorized' });

//   if (!scopeGuard.isGlobalAdmin(admin)) {
//     const allowedBranches = admin.adminScope?.branches?.map(String) || [];
//     if (p.branchId !== 'all' && !allowedBranches.includes(String(p.branchId)))
//       return res.status(403).json({ success: false, message: 'You cannot access this branch' });
//   }

//   if (!validateYearMonth(p.year, undefined, res)) return;
//   if (!['json', 'pdf', 'excel'].includes(p.format))
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

//   let report;
//   try {
//     // ✅ tenantId ممرر للـ helper
//     report = await buildCompanyYearReport({
//       tenantId:           req.tenantId,
//       year:               p.year,
//       branchId:           p.branchId,
//       departmentId:       p.departmentId,
//       admin,
//       topLimit:           p.topLimit,
//       payrollApprovedOnly:p.payrollApprovedOnly,
//       includeDays:        p.includeDays,
//       page:               p.format === 'json' ? p.page  : 1,
//       limit:              p.format === 'json' ? p.limit : 9999,
//     });
//   } catch (err) {
//     console.error('[getCompanyYearReport]', err);
//     return res.status(500).json({ success: false, message: err.message });
//   }

//   if (p.format === 'json') return res.json({ success: true, data: report });

//   const base    = `company_year_${p.year}`;
//   const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
//   const tmpPath = path.join(os.tmpdir(), `${base}_${Date.now()}.${ext}`);

//   try {
//     if (p.format === 'pdf') {
//       await generateCompanyPdf(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
//     } else {
//       await generateCompanyExcel(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `${base}.xlsx`);
//     }
//   } catch (err) {
//     console.error('[getCompanyYearReport] file error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }

// module.exports = { getCompanyMonthReport, getCompanyYearReport };






/* ══════════════════════════════════════════════════════════════
   companyReportController.js  —  v3 Professional
   
   ✅ Timezone resolved from req.tenant.timezone (Tenant model)
      → passed down to report builders
   ✅ No timezone logic in the report builders themselves
      (they call resolveReportTimezone internally)
══════════════════════════════════════════════════════════════ */

const path = require('path');
const os   = require('os');
const fs   = require('fs');

const scopeGuard = require('../../security/scopeGuard');

const { buildCompanyMonthReport, buildCompanyYearReport } =
  require('../../helpers/reports/builders/buildcompanyreports');
const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');
// const generateCompanyExcel = require('../../helpers/reports/generatecompanyexcel');

const generateCompanyExcel = require('../../helpers/reports/excel/company/generateCompanyExcel');

// const generateCompanyExcel = require('../../helpers/reports/excel/company/generateCompanyMonthExcel');
/* ──────────────────────────────────────────────────────────
   PARSE QUERY PARAMS
────────────────────────────────────────────────────────── */
function parseCommonQuery(query) {
  const {
    year,
    month,
    branchId,
    departmentId,
    topLimit            = '10',
    payrollApprovedOnly = 'true',
    includeDays         = 'false',
    format              = 'json',
    page                = '1',
    limit               = '50',
  } = query;

  return {
    year:               parseInt(year,  10),
    month:              month ? parseInt(month, 10) : undefined,
    branchId:           branchId     || 'all',
    departmentId:       departmentId || 'all',
    topLimit:           parseInt(topLimit, 10) || 10,
    payrollApprovedOnly:payrollApprovedOnly !== 'false',
    includeDays:        includeDays === 'true',
    format:             format.toLowerCase(),
    page:               Math.max(parseInt(page,  10) || 1, 1),
    limit:              Math.min(parseInt(limit, 10) || 50, 200),
  };
}

function validateYearMonth(y, m, res) {
  if (!y || isNaN(y) || y < 2000 || y > 2100) {
    res.status(400).json({ success: false, message: 'Valid year required (2000–2100)' });
    return false;
  }
  if (m !== undefined && (isNaN(m) || m < 1 || m > 12)) {
    res.status(400).json({ success: false, message: 'month must be 1–12' });
    return false;
  }
  return true;
}

async function streamFile(res, tmpPath, mimeType, filename) {
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const stream = fs.createReadStream(tmpPath);
  stream.pipe(res);
  stream.on('close', () => fs.unlink(tmpPath, () => {}));
  stream.on('error', err => {
    console.error('[companyReportController] stream error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent)
      res.status(500).json({ success: false, message: 'Stream error' });
  });
}

/* ──────────────────────────────────────────────────────────
   GET /api/reports/company/month
────────────────────────────────────────────────────────── */
async function getCompanyMonthReport(req, res) {
  const p     = parseCommonQuery(req.query);
  const admin = req.user || req.admin;

  if (!admin) return res.status(401).json({ success: false, message: 'Unauthorized' });

  if (!scopeGuard.isGlobalAdmin(admin)) {
    const allowed = admin.adminScope?.branches?.map(String) || [];
    if (p.branchId !== 'all' && !allowed.includes(String(p.branchId)))
      return res.status(403).json({ success: false, message: 'You cannot access this branch' });
  }

  if (!validateYearMonth(p.year, p.month, res)) return;
  if (!p.month)
    return res.status(400).json({ success: false, message: 'month is required for monthly report' });
  if (!['json', 'pdf', 'excel'].includes(p.format))
    return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

  let report;
  try {
    report = await buildCompanyMonthReport({
      tenantId:            req.tenantId,
      year:                p.year,
      month:               p.month,
      branchId:            p.branchId,
      departmentId:        p.departmentId,
      admin,
  //      generatedBy: {
  //   name: req.user?.name,
  //   email: req.user?.email,
  //   id: req.user?._id,
  // },
generatedBy: {
  name: admin?.name,
  email: admin?.email,
  id: admin?._id,
},


      // timezone resolved inside buildCompanyMonthReport from Branch → Tenant → UTC
      // Pass nothing here — let the builder resolve it correctly
      payrollApprovedOnly: p.payrollApprovedOnly,
      includeDays:         p.includeDays,
      topLimit:            p.topLimit,
      page:                p.format === 'json' ? p.page  : 1,
      limit:               p.format === 'json' ? p.limit : 9999,
    });
  } catch (err) {
    console.error('[getCompanyMonthReport]', err);
    return res.status(500).json({ success: false, message: err.message });
  }

  if (p.format === 'json') return res.json({ success: true, data: report });

  const label   = `${p.year}_${String(p.month).padStart(2, '0')}`;
  const base    = `company_month_${label}`;
  const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
  const tmpPath = path.join(os.tmpdir(), `${base}_${Date.now()}.${ext}`);

  try {
    if (p.format === 'pdf') {
      await generateCompanyPdf(report, tmpPath);
      await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
    } else {
      await generateCompanyExcel(report, tmpPath);
      await streamFile(
        res, tmpPath,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        `${base}.xlsx`
      );
    }
  } catch (err) {
    console.error('[getCompanyMonthReport] file error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent)
      res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
  }
}

/* ──────────────────────────────────────────────────────────
   GET /api/reports/company/year
────────────────────────────────────────────────────────── */
async function getCompanyYearReport(req, res) {
  const p     = parseCommonQuery(req.query);
  const admin = req.user || req.admin;

  if (!admin) return res.status(401).json({ success: false, message: 'Unauthorized' });

  if (!scopeGuard.isGlobalAdmin(admin)) {
    const allowed = admin.adminScope?.branches?.map(String) || [];
    if (p.branchId !== 'all' && !allowed.includes(String(p.branchId)))
      return res.status(403).json({ success: false, message: 'You cannot access this branch' });
  }

  if (!validateYearMonth(p.year, undefined, res)) return;
  if (!['json', 'pdf', 'excel'].includes(p.format))
    return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

  let report;
  try {
    report = await buildCompanyYearReport({
      tenantId:            req.tenantId,
      year:                p.year,
      branchId:            p.branchId,
      departmentId:        p.departmentId,
      admin,
  //      generatedBy: {
  //   name: req.user?.name,
  //   email: req.user?.email,
  //   id: req.user?._id,
  // },

  generatedBy: {
  name: admin?.name,
  email: admin?.email,
  id: admin?._id,
}
,
      payrollApprovedOnly: p.payrollApprovedOnly,
      topLimit:            p.topLimit,
      includeDays:         false,
      page:                p.format === 'json' ? p.page  : 1,
      limit:               p.format === 'json' ? p.limit : 9999,
    });
  } catch (err) {
    console.error('[getCompanyYearReport]', err);
    return res.status(500).json({ success: false, message: err.message });
  }

  if (p.format === 'json') return res.json({ success: true, data: report });

  const base    = `company_year_${p.year}`;
  const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
  const tmpPath = path.join(os.tmpdir(), `${base}_${Date.now()}.${ext}`);

  try {
    if (p.format === 'pdf') {
      await generateCompanyPdf(report, tmpPath);
      await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
    } else {
      await generateCompanyExcel(report, tmpPath);
      await streamFile(
        res, tmpPath,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        `${base}.xlsx`
      );
    }
  } catch (err) {
    console.error('[getCompanyYearReport] file error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent)
      res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
  }
}

module.exports = { getCompanyMonthReport, getCompanyYearReport };