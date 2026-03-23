

// /**
//  * ============================================================
//  * controllers/companyReportController.js
//  * ============================================================
//  *
//  * Handles company-level reports: monthly & annual.
//  * Supports: all company | by branch | by department
//  * Formats:  JSON (API) | Excel (.xlsx) | PDF (.pdf)
//  *
//  * Routes expected:
//  *   GET /api/reports/company/month
//  *   GET /api/reports/company/year
//  *
//  * Query params (both routes):
//  *   year        {Number}  required
//  *   month       {Number}  required for /month
//  *   branchId    {String}  optional — ObjectId or 'all'
//  *   departmentId{String}  optional — ObjectId or 'all'
//  *   format      {String}  'json' | 'excel' | 'pdf'  (default: 'json')
//  *   topLimit    {Number}  default 10
//  *   includeDays {Boolean} default false (Excel only)
//  *   mode        {String}  'readonly'|'smart'|'force'  (default: 'readonly')
//  */

// const path = require('path');
// const os   = require('os');
// const fs   = require('fs');

// const {
//   buildCompanyMonthReport,
//   buildCompanyYearReport
// } = require('../../helpers/reports/buildcompanyreports');

// const generateCompanyExcel = require('../../helpers/reports/generatecompanyexcel');
// const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');

// /* ============================================================
//    🛠️  SHARED HELPERS
// ============================================================ */

// /**
//  * Parse & validate shared query params.
//  * Throws with HTTP-friendly error if invalid.
//  */
// function parseCommonParams(query) {
//   const year  = Number(query.year);
//   const month = query.month ? Number(query.month) : null;

//   if (!Number.isInteger(year) || year < 2000 || year > 2100) {
//     const err = new Error('year is required and must be between 2000–2100');
//     err.status = 400;
//     throw err;
//   }

//   const format      = ['json','excel','pdf'].includes(query.format)
//     ? query.format : 'json';

//   const branchId     = query.branchId     && query.branchId     !== 'all'
//     ? query.branchId     : null;
//   const departmentId = query.departmentId && query.departmentId !== 'all'
//     ? query.departmentId : null;

//   const topLimit    = Math.min(Number(query.topLimit  || 10), 50);
//   const includeDays = query.includeDays === 'true' || query.includeDays === true;
//   const mode        = ['readonly','smart','force'].includes(query.mode)
//     ? query.mode : 'readonly';

//   return { year, month, format, branchId, departmentId, topLimit, includeDays, mode };
// }

// /**
//  * Send the report in the requested format.
//  * Streams files directly — no temp files left behind.
//  */
// async function sendReport(res, report, format, fileBaseName) {
//   if (format === 'json') {
//     return res.json({ success: true, data: report });
//   }

//   // ── Temp file ─────────────────────────────────────────────
//   const ext      = format === 'excel' ? 'xlsx' : 'pdf';
//   const tmpPath  = path.join(os.tmpdir(), `${fileBaseName}_${Date.now()}.${ext}`);
//   const mimeType = format === 'excel'
//     ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
//     : 'application/pdf';

//   try {
//     if (format === 'excel') {
//       await generateCompanyExcel(report, tmpPath);
//     } else {
//       await generateCompanyPdf(report, tmpPath);
//     }

//     res.setHeader('Content-Type', mimeType);
//     res.setHeader(
//       'Content-Disposition',
//       `attachment; filename="${fileBaseName}.${ext}"`
//     );

//     const stream = fs.createReadStream(tmpPath);
//     stream.pipe(res);
//     stream.on('end', () => {
//       fs.unlink(tmpPath, () => {}); // cleanup after stream
//     });
//     stream.on('error', (err) => {
//       fs.unlink(tmpPath, () => {});
//       throw err;
//     });

//   } catch (err) {
//     // cleanup on error
//     fs.unlink(tmpPath, () => {});
//     throw err;
//   }
// }

// /* ============================================================
//    📅  GET /api/reports/company/month
// ============================================================ */

// /**
//  * @route   GET /api/reports/company/month
//  * @access  Admin
//  * @query   year, month, branchId?, departmentId?, format?, topLimit?, includeDays?, mode?
//  */
// async function getCompanyMonthReport(req, res) {
//   try {
//     const params = parseCommonParams(req.query);

//     if (!params.month || params.month < 1 || params.month > 12) {
//       return res.status(400).json({
//         success: false,
//         message: 'month is required (1–12)'
//       });
//     }

//     const report = await buildCompanyMonthReport({
//       year:         params.year,
//       month:        params.month,
//       branchId:     params.branchId,
//       departmentId: params.departmentId,
//       topLimit:     params.topLimit,
//       includeDays:  params.includeDays,
//       mode:         params.mode
//     });

//     const pad  = (n) => String(n).padStart(2, '0');
//     const base = `company_report_${params.year}-${pad(params.month)}` +
//       (params.branchId     ? `_branch-${params.branchId}`     : '') +
//       (params.departmentId ? `_dept-${params.departmentId}`   : '');

//     await sendReport(res, report, params.format, base);

//   } catch (err) {
//     console.error('[getCompanyMonthReport]', err.message);
//     const status = err.status || 500;
//     res.status(status).json({ success: false, message: err.message });
//   }
// }

// /* ============================================================
//    📆  GET /api/reports/company/year
// ============================================================ */

// /**
//  * @route   GET /api/reports/company/year
//  * @access  Admin
//  * @query   year, branchId?, departmentId?, format?, topLimit?, includeDays?, mode?
//  */
// async function getCompanyYearReport(req, res) {
//   try {
//     const params = parseCommonParams(req.query);

//     const report = await buildCompanyYearReport({
//       year:         params.year,
//       branchId:     params.branchId,
//       departmentId: params.departmentId,
//       topLimit:     params.topLimit,
//       includeDays:  params.includeDays,
//       mode:         params.mode
//     });

//     const base = `company_report_${params.year}` +
//       (params.branchId     ? `_branch-${params.branchId}`   : '') +
//       (params.departmentId ? `_dept-${params.departmentId}` : '');

//     await sendReport(res, report, params.format, base);

//   } catch (err) {
//     console.error('[getCompanyYearReport]', err.message);
//     const status = err.status || 500;
//     res.status(status).json({ success: false, message: err.message });
//   }
// }

// /* ============================================================
//    📤  EXPORTS
// ============================================================ */
// module.exports = {
//   getCompanyMonthReport,
//   getCompanyYearReport
// };


// 'use strict';
// /**
//  * ============================================================
//  * controllers/companyReportController.js
//  * ============================================================
//  *
//  * Routes:
//  *   GET /api/reports/company/month
//  *   GET /api/reports/company/year
//  *
//  * Query params:
//  *   year, month, branchId?, departmentId?,
//  *   format (json|excel|pdf), topLimit, includeDays, mode
//  */

// const path = require('path');
// const os   = require('os');
// const fs   = require('fs');

// // ✅ FIX: case-correct require paths (Linux is case-sensitive)
// const {
//   buildCompanyMonthReport,
//   buildCompanyYearReport
// } = require('../../helpers/reports/buildCompanyReports');

// const generateCompanyExcel = require('../../helpers/reports/generateCompanyExcel');
// const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');

// /* ============================================================
//    🛠️  SHARED HELPERS
// ============================================================ */
// function parseCommonParams(query) {
//   const year  = Number(query.year);
//   const month = query.month ? Number(query.month) : null;

//   if (!Number.isInteger(year) || year < 2000 || year > 2100) {
//     const err = new Error('year is required and must be between 2000–2100');
//     err.status = 400;
//     throw err;
//   }

//   const format = ['json','excel','pdf'].includes(query.format)
//     ? query.format : 'json';

//   const branchId     = query.branchId     && query.branchId     !== 'all' ? query.branchId     : null;
//   const departmentId = query.departmentId && query.departmentId !== 'all' ? query.departmentId : null;

//   const topLimit    = Math.min(Number(query.topLimit  || 10), 50);
//   const includeDays = query.includeDays === 'true' || query.includeDays === true;
//   const mode        = ['readonly','smart','force'].includes(query.mode)
//     ? query.mode : 'readonly';

//   return { year, month, format, branchId, departmentId, topLimit, includeDays, mode };
// }

// /**
//  * Stream file to response and cleanup temp file.
//  */
// async function sendReport(res, report, format, fileBaseName) {
//   if (format === 'json') {
//     return res.json({ success: true, data: report });
//   }

//   const ext     = format === 'excel' ? 'xlsx' : 'pdf';
//   const tmpPath = path.join(os.tmpdir(), `${fileBaseName}_${Date.now()}.${ext}`);
//   const mimeType = format === 'excel'
//     ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
//     : 'application/pdf';

//   try {
//     if (format === 'excel') {
//       await generateCompanyExcel(report, tmpPath);
//     } else {
//       await generateCompanyPdf(report, tmpPath);
//     }

//     res.setHeader('Content-Type', mimeType);
//     res.setHeader('Content-Disposition', `attachment; filename="${fileBaseName}.${ext}"`);

//     const stream = fs.createReadStream(tmpPath);
//     stream.pipe(res);

//     // ✅ FIX: 'close' بدل 'end' — يضمن cleanup بعد ما الـ pipe يخلص فعلاً
//     stream.on('close', () => { fs.unlink(tmpPath, () => {}); });
//     stream.on('error', (err) => {
//       fs.unlink(tmpPath, () => {});
//       // Headers already sent — can't send error response
//       console.error('[sendReport] stream error:', err.message);
//     });

//   } catch (err) {
//     fs.unlink(tmpPath, () => {});
//     throw err;
//   }
// }

// /* ============================================================
//    📅  GET /api/reports/company/month
// ============================================================ */
// async function getCompanyMonthReport(req, res) {
//   try {
//     const params = parseCommonParams(req.query);

//     if (!params.month || params.month < 1 || params.month > 12) {
//       return res.status(400).json({ success: false, message: 'month is required (1–12)' });
//     }

//     const report = await buildCompanyMonthReport({
//       year:         params.year,
//       month:        params.month,
//       branchId:     params.branchId,
//       departmentId: params.departmentId,
//       topLimit:     params.topLimit,
//       includeDays:  params.includeDays,
//       mode:         params.mode
//     });

//     const pad  = n => String(n).padStart(2, '0');
//     const base = `company_report_${params.year}-${pad(params.month)}` +
//       (params.branchId     ? `_branch-${params.branchId}`   : '') +
//       (params.departmentId ? `_dept-${params.departmentId}` : '');

//     await sendReport(res, report, params.format, base);

//   } catch (err) {
//     console.error('[getCompanyMonthReport]', err.message);
//     if (!res.headersSent) {
//       res.status(err.status || 500).json({ success: false, message: err.message });
//     }
//   }
// }

// /* ============================================================
//    📆  GET /api/reports/company/year
// ============================================================ */
// async function getCompanyYearReport(req, res) {
//   try {
//     const params = parseCommonParams(req.query);

//     const report = await buildCompanyYearReport({
//       year:         params.year,
//       branchId:     params.branchId,
//       departmentId: params.departmentId,
//       topLimit:     params.topLimit,
//       includeDays:  params.includeDays,
//       mode:         params.mode
//     });

//     const base = `company_report_${params.year}` +
//       (params.branchId     ? `_branch-${params.branchId}`   : '') +
//       (params.departmentId ? `_dept-${params.departmentId}` : '');

//     await sendReport(res, report, params.format, base);

//   } catch (err) {
//     console.error('[getCompanyYearReport]', err.message);
//     if (!res.headersSent) {
//       res.status(err.status || 500).json({ success: false, message: err.message });
//     }
//   }
// }

// module.exports = { getCompanyMonthReport, getCompanyYearReport };



// //============================== good one=========================================
// 'use strict';
// /**
//  * controllers/companyReportController.js
//  * ─────────────────────────────────────────────────────────────
//  * Company-wide monthly + annual reports
//  *
//  * SECURITY:
//  *  • auth + scopeFilterMiddleware applied on router
//  *  • branchId / departmentId validated against req.scopeFilter
//  *  • payrollApprovedOnly = true by default
//  */

// const path = require('path');
// const os   = require('os');
// const fs   = require('fs');

// const { buildCompanyMonthReport, buildCompanyYearReport } = require('../../helpers/reports/buildCompanyReports');
// const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');
// const generateCompanyExcel = require('../../helpers/reports/generateCompanyExcel');

// /* ══════════════════════════════════════════════════════════════
//    HELPERS
// ══════════════════════════════════════════════════════════════ */
// function parseCommonQuery(query) {
//   const {
//     year, month,
//     branchId, departmentId,
//     topLimit            = '10',
//     payrollApprovedOnly = 'true',
//     includeDays         = 'false',
//     format              = 'json',
//   } = query;

//   return {
//     year:                parseInt(year,  10),
//     month:               month ? parseInt(month, 10) : undefined,
//     branchId:            branchId     || 'all',
//     departmentId:        departmentId || 'all',
//     topLimit:            parseInt(topLimit, 10) || 10,
//     payrollApprovedOnly: payrollApprovedOnly !== 'false',
//     includeDays:         includeDays === 'true',
//     format:              format.toLowerCase(),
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

// /* ══════════════════════════════════════════════════════════════
//    GET /api/reports/company/month
// ══════════════════════════════════════════════════════════════ */
// async function getCompanyMonthReport(req, res) {
//   const p = parseCommonQuery(req.query);

//   if (!validateYearMonth(p.year, p.month, res)) return;
//   if (!p.month) {
//     return res.status(400).json({ success: false, message: 'month is required for monthly report' });
//   }
//   if (!['json','pdf','excel'].includes(p.format)) {
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });
//   }

//   let report;
//   try {
//     report = await buildCompanyMonthReport({
//       year:               p.year,
//       month:              p.month,
//       branchId:           p.branchId,
//       departmentId:       p.departmentId,
//       topLimit:           p.topLimit,
//       payrollApprovedOnly:p.payrollApprovedOnly,
//       includeDays:        p.includeDays,
//     });
//   } catch (err) {
//     console.error('[getCompanyMonthReport]', err);
//     return res.status(500).json({ success: false, message: err.message });
//   }

//   if (p.format === 'json') return res.json({ success: true, data: report });

//   const label   = `${p.year}_${String(p.month).padStart(2,'0')}`;
//   const branch  = p.branchId !== 'all' ? `_br${p.branchId}` : '';
//   const base    = `company_month_${label}${branch}`;
//   const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
//   const tmpPath = path.join(os.tmpdir(), `${base}.${ext}`);

//   try {
//     if (p.format === 'pdf') {
//       await generateCompanyPdf(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
//     } else {
//       await generateCompanyExcel(report, tmpPath);
//       await streamFile(res, tmpPath,
//         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//         `${base}.xlsx`);
//     }
//   } catch (err) {
//     console.error('[getCompanyMonthReport] file error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }

// /* ══════════════════════════════════════════════════════════════
//    GET /api/reports/company/year
// ══════════════════════════════════════════════════════════════ */
// async function getCompanyYearReport(req, res) {
//   const p = parseCommonQuery(req.query);

//   if (!validateYearMonth(p.year, undefined, res)) return;
//   if (!['json','pdf','excel'].includes(p.format)) {
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });
//   }

//   let report;
//   try {
//     report = await buildCompanyYearReport({
//       year:               p.year,
//       branchId:           p.branchId,
//       departmentId:       p.departmentId,
//       topLimit:           p.topLimit,
//       payrollApprovedOnly:p.payrollApprovedOnly,
//       includeDays:        p.includeDays,
//     });
//   } catch (err) {
//     console.error('[getCompanyYearReport]', err);
//     return res.status(500).json({ success: false, message: err.message });
//   }

//   if (p.format === 'json') return res.json({ success: true, data: report });

//   const base    = `company_year_${p.year}`;
//   const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
//   const tmpPath = path.join(os.tmpdir(), `${base}.${ext}`);

//   try {
//     if (p.format === 'pdf') {
//       await generateCompanyPdf(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
//     } else {
//       await generateCompanyExcel(report, tmpPath);
//       await streamFile(res, tmpPath,
//         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//         `${base}.xlsx`);
//     }
//   } catch (err) {
//     console.error('[getCompanyYearReport] file error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }

// module.exports = { getCompanyMonthReport, getCompanyYearReport };




//=============================================================================================================================================


// /**
//  * controllers/companyReportController.js
//  * ✅ Pass page/limit to buildCompanyReport
//  */
// const path = require('path');
// const os   = require('os');
// const fs   = require('fs');

// const scopeGuard = require('../../security/scopeGuard');

// const { buildCompanyMonthReport, buildCompanyYearReport } = require('../../helpers/reports/buildcompanyreports');
// const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');
// const generateCompanyExcel = require('../../helpers/reports/generateUserExcel');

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

// /* ══════════════════════════════════════════════════════════════
//    GET /api/reports/company/month
// ══════════════════════════════════════════════════════════════ */
// async function getCompanyMonthReport(req, res) {
//   const p = parseCommonQuery(req.query);

// const admin = req.user || req.admin;

// if (!admin) {
//   return res.status(401).json({
//     success:false,
//     message:'Unauthorized'
//   });
// }

// if (!scopeGuard.isGlobalAdmin(admin)) {

//   const allowedBranches =
//     admin.adminScope?.branches?.map(String) || [];

//   if (
//     p.branchId !== 'all' &&
//     !allowedBranches.includes(String(p.branchId))
//   ) {
//     return res.status(403).json({
//       success:false,
//       message:'You cannot access this branch'
//     });
//   }

// }
  
//   if (!validateYearMonth(p.year, p.month, res)) return;
//   if (!p.month) {
//     return res.status(400).json({ success: false, message: 'month is required for monthly report' });
//   }
//   if (!['json','pdf','excel'].includes(p.format)) {
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });
//   }

//   let report;
//   try {
//     report = await buildCompanyMonthReport({
//       year:               p.year,
//       month:              p.month,
//       branchId:           p.branchId,
//       departmentId:       p.departmentId,
//      admin: admin, 
//       topLimit:           p.topLimit,
//       payrollApprovedOnly:p.payrollApprovedOnly,
//       includeDays:        p.includeDays,
//       page:               p.format === 'json' ? p.page  : 1,
//       limit:              p.format === 'json' ? p.limit : 9999, // PDF/Excel = all
//     });
//   } catch (err) {
//     console.error('[getCompanyMonthReport]', err);
//     return res.status(500).json({ success: false, message: err.message });
//   }

//   if (p.format === 'json') return res.json({ success: true, data: report });

//   const label   = `${p.year}_${String(p.month).padStart(2,'0')}`;
//   const base    = `company_month_${label}`;
//   const ext     = p.format === 'pdf' ? 'pdf' : 'xlsx';
//   const tmpPath = path.join(os.tmpdir(), `${base}_${Date.now()}.${ext}`);

//   try {
//     if (p.format === 'pdf') {
//       await generateCompanyPdf(report, tmpPath);
//       await streamFile(res, tmpPath, 'application/pdf', `${base}.pdf`);
//     } else {
//       await generateCompanyExcel(report, tmpPath);
//       await streamFile(res, tmpPath,
//         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//         `${base}.xlsx`);
//     }
//   } catch (err) {
//     console.error('[getCompanyMonthReport] file error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }

// /* ══════════════════════════════════════════════════════════════
//    GET /api/reports/company/year
// ══════════════════════════════════════════════════════════════ */
// async function getCompanyYearReport(req, res) {
//   const p = parseCommonQuery(req.query);



//  const admin = req.user || req.admin; 
// if (!admin) {
//   return res.status(401).json({
//     success:false,
//     message:'Unauthorized'
//   });
// }


// if (!scopeGuard.isGlobalAdmin(admin)) {

//   const allowedBranches =
//     admin.adminScope?.branches?.map(String) || [];

//   if (
//     p.branchId !== 'all' &&
//     !allowedBranches.includes(String(p.branchId))
//   ) {
//     return res.status(403).json({
//       success:false,
//       message:'You cannot access this branch'
//     });
//   }

// }

//   if (!validateYearMonth(p.year, undefined, res)) return;
//   if (!['json','pdf','excel'].includes(p.format)) {
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });
//   }

//   let report;
//   try {
//     report = await buildCompanyYearReport({
//       year:               p.year,
//       branchId:           p.branchId,
//       departmentId:       p.departmentId,
//       admin: admin,  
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
//       await streamFile(res, tmpPath,
//         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//         `${base}.xlsx`);
//     }
//   } catch (err) {
//     console.error('[getCompanyYearReport] file error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }

// module.exports = { getCompanyMonthReport, getCompanyYearReport };

//-------------------------------------------------------------------------------------------------------------





/* ============================================================
   controllers/reports/companyReportController.js
   ✅ Multi-tenant SaaS — tenantId ممرر لكل الـ helpers
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const path = require('path');
const os   = require('os');
const fs   = require('fs');

const scopeGuard = require('../../security/scopeGuard');

const { buildCompanyMonthReport, buildCompanyYearReport } = require('../../helpers/reports/buildcompanyreports');
const generateCompanyPdf   = require('../../helpers/reports/generateCompanyPdf');
const generateCompanyExcel = require('../../helpers/reports/generatecompanyexcel');

/* ── helpers ── */
function parseCommonQuery(query) {
  const {
    year, month,
    branchId, departmentId,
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
    res.status(400).json({ success: false, message: 'Valid year is required (2000–2100)' });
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
  stream.on('error', (err) => {
    console.error('[companyReportController] stream error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent) res.status(500).json({ success: false, message: 'Stream error' });
  });
}


/* ============================================================
   GET /api/reports/company/month
============================================================ */
async function getCompanyMonthReport(req, res) {
  const p     = parseCommonQuery(req.query);
  const admin = req.user || req.admin;

  if (!admin) return res.status(401).json({ success: false, message: 'Unauthorized' });

  if (!scopeGuard.isGlobalAdmin(admin)) {
    const allowedBranches = admin.adminScope?.branches?.map(String) || [];
    if (p.branchId !== 'all' && !allowedBranches.includes(String(p.branchId)))
      return res.status(403).json({ success: false, message: 'You cannot access this branch' });
  }

  if (!validateYearMonth(p.year, p.month, res)) return;
  if (!p.month)
    return res.status(400).json({ success: false, message: 'month is required for monthly report' });
  if (!['json', 'pdf', 'excel'].includes(p.format))
    return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

  let report;
  try {
    // ✅ tenantId ممرر للـ helper
    report = await buildCompanyMonthReport({
      tenantId:           req.tenantId,
      year:               p.year,
      month:              p.month,
      branchId:           p.branchId,
      departmentId:       p.departmentId,
      admin,
      topLimit:           p.topLimit,
      payrollApprovedOnly:p.payrollApprovedOnly,
      includeDays:        p.includeDays,
      page:               p.format === 'json' ? p.page  : 1,
      limit:              p.format === 'json' ? p.limit : 9999,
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
      await streamFile(res, tmpPath, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `${base}.xlsx`);
    }
  } catch (err) {
    console.error('[getCompanyMonthReport] file error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent)
      res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
  }
}


/* ============================================================
   GET /api/reports/company/year
============================================================ */
async function getCompanyYearReport(req, res) {
  const p     = parseCommonQuery(req.query);
  const admin = req.user || req.admin;

  if (!admin) return res.status(401).json({ success: false, message: 'Unauthorized' });

  if (!scopeGuard.isGlobalAdmin(admin)) {
    const allowedBranches = admin.adminScope?.branches?.map(String) || [];
    if (p.branchId !== 'all' && !allowedBranches.includes(String(p.branchId)))
      return res.status(403).json({ success: false, message: 'You cannot access this branch' });
  }

  if (!validateYearMonth(p.year, undefined, res)) return;
  if (!['json', 'pdf', 'excel'].includes(p.format))
    return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

  let report;
  try {
    // ✅ tenantId ممرر للـ helper
    report = await buildCompanyYearReport({
      tenantId:           req.tenantId,
      year:               p.year,
      branchId:           p.branchId,
      departmentId:       p.departmentId,
      admin,
      topLimit:           p.topLimit,
      payrollApprovedOnly:p.payrollApprovedOnly,
      includeDays:        p.includeDays,
      page:               p.format === 'json' ? p.page  : 1,
      limit:              p.format === 'json' ? p.limit : 9999,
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
      await streamFile(res, tmpPath, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `${base}.xlsx`);
    }
  } catch (err) {
    console.error('[getCompanyYearReport] file error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent)
      res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
  }
}

module.exports = { getCompanyMonthReport, getCompanyYearReport };





