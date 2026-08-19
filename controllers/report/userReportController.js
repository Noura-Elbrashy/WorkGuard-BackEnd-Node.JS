
// /**
//  * controllers/userReportController.js
//  * ─────────────────────────────────────────────────────────────
//  * GET /api/reports/user/:userId/month
//  *   ?year=2025&month=3
//  *   &format=json|pdf|excel
//  *   &requireApprovedPayroll=true|false   (default: true)
//  *   &includeLeaves=true|false            (default: true)
//  *   &includeOvertime=true|false          (default: true)
//  *   &includeLeaveBalance=true|false      (default: true)
//  */

// const path = require('path');
// const os   = require('os');
// const fs   = require('fs');

// const scopeGuard = require('../../security/scopeGuard');
// const buildUserReport = require('../../helpers/reports/builduserreportdata');
// const generateUserPdf = require('../../helpers/reports/generateUserPdf');
// const generateUserExcel = require('../../helpers/reports/generateUserExcel');

// async function getUserMonthReport(req, res) {
//   const { userId } = req.params;
//   const {
//     year, month,
//     format                 = 'json',
//     requireApprovedPayroll = 'true',
//     includeLeaves          = 'true',
//     includeOvertime        = 'true',
//     includeLeaveBalance    = 'true',
//   } = req.query;

//   /* ── validation ─────────────────────────────── */
//   const y = parseInt(year,  10);
//   const m = parseInt(month, 10);
//   if (!year || !month || isNaN(y) || isNaN(m) || m < 1 || m > 12) {
//     return res.status(400).json({ success: false, message: 'year and month (1–12) are required' });
//   }
//   const fmt = format.toLowerCase();
//   if (!['json','pdf','excel'].includes(fmt)) {
//     return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });
//   }


// //
//   if (y < 2000 || y > 2100) {
//   return res.status(400).json({
//     success: false,
//     message: 'Invalid year'
//   });
// }
//   /* ── scope check ─────────────────────────────── */
//   try {
//     const canAccess = await scopeGuard.canAccessUser(req.user, userId);
//     if (!canAccess) {
//       return res.status(403).json({ success: false, message: 'Access denied to this employee' });
//     }
//   } catch (err) {
//     return res.status(500).json({ success: false, message: 'Scope check failed', error: err.message });
//   }

//   /* ── build ───────────────────────────────────── */
//   let report;
//   try {
//     report = await buildUserReport(userId, y, m, {
//       requireApprovedPayroll: requireApprovedPayroll !== 'false',
//       includeLeaves:          includeLeaves          !== 'false',
//       includeOvertime:        includeOvertime        !== 'false',
//       includeLeaveBalance:    includeLeaveBalance    !== 'false',
//     });
//   } catch (err) {
//     const status = err.statusCode || 500;
//     return res.status(status).json({
//       success: false,
//       message: err.message,
//       ...(err.payrollStatus      && { payrollStatus:      err.payrollStatus }),
//       ...(err.noApprovedPayroll  && { noApprovedPayroll:  true }),
//       ...(err.employmentStatus   && { employmentStatus:   err.employmentStatus }),
//     });
//   }

//   /* ── JSON ────────────────────────────────────── */
//   if (fmt === 'json') return res.json({ success: true, data: report });

//   /* ── FILE ────────────────────────────────────── */
//   const uName   = (report.userBasic?.name || 'employee').replace(/[^a-zA-Z0-9]/g, '_');
//   // const base    = `report_${uName}_${y}_${String(m).padStart(2,'0')}`;
// const base = `employee_report_${uName}_${y}_${String(m).padStart(2,'0')}`;

//   const ext = fmt === 'pdf' ? 'pdf' : 'xlsx';
//   const tmpPath = path.join(os.tmpdir(), `${base}.${ext}`);

//   try {
//     if (fmt === 'pdf') {
//       await generateUserPdf(report, tmpPath);
//       res.setHeader('Content-Type', 'application/pdf');
//     } else {
//       await generateUserExcel(report, tmpPath);
//       res.setHeader('Content-Type',
//         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
//     }
//     res.setHeader('Content-Disposition', `attachment; filename="${base}.${ext}"`);

//     // const stream = fs.createReadStream(tmpPath);
//     // stream.pipe(res);
//     // stream.on('close', () => fs.unlink(tmpPath, () => {}));
//     // stream.on('error', err => {
//     //   console.error('[userReportController] stream error:', err);
//     //   fs.unlink(tmpPath, () => {});
//     //   if (!res.headersSent)
//     //     res.status(500).json({ success: false, message: 'Stream error' });
//     // });

//     const stream = fs.createReadStream(tmpPath);
// stream.pipe(res);

// res.on('finish', () => {
//   fs.unlink(tmpPath, () => {});
// });

// stream.on('error', err => {
//   console.error('[userReportController] stream error:', err);
//   fs.unlink(tmpPath, () => {});
//   if (!res.headersSent)
//     res.status(500).json({ success: false, message: 'Stream error' });
// });
//   } catch (err) {
//     console.error('[userReportController] gen error:', err);
//     fs.unlink(tmpPath, () => {});
//     if (!res.headersSent)
//       res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
//   }
// }

// module.exports = { getUserMonthReport };

//------------------------------------------------------------------------------------------------------














/* ============================================================
   controllers/reports/userReportController.js
   ✅ tenantId ممرر لـ buildUserReport
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const path = require('path');
const os   = require('os');
const fs   = require('fs');
const crypto = require('crypto');

const scopeGuard      = require('../../security/scopeGuard');
const buildUserReport = require('../../helpers/reports/builders/builduserreportdata');
const generateUserPdf = require('../../helpers/reports/generateUserPdf');
const generateUserExcel = require('../../helpers/reports/excel/user/generateUserExcel');

async function getUserMonthReport(req, res) {
  const { userId } = req.params;
  const {
    year, month,
    format                 = 'json',
    requireApprovedPayroll = 'true',
    includeLeaves          = 'true',
    includeOvertime        = 'true',
    includeLeaveBalance    = 'true',
  } = req.query;

  const y = parseInt(year,  10);
  const m = parseInt(month, 10);

  if (!year || !month || isNaN(y) || isNaN(m) || m < 1 || m > 12)
    return res.status(400).json({ success: false, message: 'year and month (1–12) are required' });

  const fmt = format.toLowerCase();
  if (!['json', 'pdf', 'excel'].includes(fmt))
    return res.status(400).json({ success: false, message: 'format must be json, pdf, or excel' });

  if (y < 2000 || y > 2100)
    return res.status(400).json({ success: false, message: 'Invalid year' });

  try {
    const canAccess = await scopeGuard.canAccessUser(req.user, userId);
    if (!canAccess)
      return res.status(403).json({ success: false, message: 'Access denied to this employee' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Scope check failed', error: err.message });
  }

  let report;
  try {
    // ✅ tenantId ممرر للـ helper
    report = await buildUserReport(userId, y, m, {
      tenantId:               req.tenantId,
      timezone: req.tenant?.timezone,
      requireApprovedPayroll: requireApprovedPayroll !== 'false',
      includeLeaves:          includeLeaves          !== 'false',
      includeOvertime:        includeOvertime        !== 'false',
      includeLeaveBalance:    includeLeaveBalance    !== 'false',
      allowInactiveEmployee: true,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.message,
      ...(err.payrollStatus     && { payrollStatus:     err.payrollStatus }),
      ...(err.noApprovedPayroll && { noApprovedPayroll: true }),
      ...(err.employmentStatus  && { employmentStatus:  err.employmentStatus }),
    });
  }

  if (fmt === 'json') return res.json({ success: true, data: report });
const employeeName = (report.userBasic?.name || 'employee')
  .trim()
  .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
  .replace(/\s+/g, '_');

const base =
  `${employeeName}_${y}-${String(m).padStart(2, '0')}`;
  // const uName   = (report.userBasic?.name || 'employee').replace(/[^a-zA-Z0-9]/g, '_');
  // const base    = `employee_report_${uName}_${y}_${String(m).padStart(2, '0')}`;
  const ext     = fmt === 'pdf' ? 'pdf' : 'xlsx';

  

const tmpPath = path.join(
  os.tmpdir(),
  `${base}_${crypto.randomUUID()}.${ext}`
);

  // const tmpPath = path.join(os.tmpdir(), `${base}.${ext}`);

  try {
    if (fmt === 'pdf') {
      await generateUserPdf(report, tmpPath);
      res.setHeader('Content-Type', 'application/pdf');
    } else {
      await generateUserExcel(report, tmpPath);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
    res.setHeader('Content-Disposition', `attachment; filename="${base}.${ext}"`);

    const stream = fs.createReadStream(tmpPath);
    stream.pipe(res);
    res.on('finish', () => fs.unlink(tmpPath, () => {}));
    stream.on('error', err => {
      console.error('[userReportController] stream error:', err);
      fs.unlink(tmpPath, () => {});
      if (!res.headersSent) res.status(500).json({ success: false, message: 'Stream error' });
    });

  } catch (err) {
    console.error('[userReportController] gen error:', err);
    fs.unlink(tmpPath, () => {});
    if (!res.headersSent)
      res.status(500).json({ success: false, message: 'File generation failed', error: err.message });
  }
}

module.exports = { getUserMonthReport };