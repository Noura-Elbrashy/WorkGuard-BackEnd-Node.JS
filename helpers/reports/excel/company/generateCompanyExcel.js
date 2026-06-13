// // excel/company/generateCompanyExcel.js
// //
// // Usage:
// //   const generateCompanyExcel = require('./generateCompanyExcel');
// //   await generateCompanyExcel(report, '/tmp/company-report.xlsx');
// //
// // `report` is the object returned by buildCompanyMonthReport or buildCompanyYearReport.
// // Both are fully supported — isYear is auto-detected from report.months.

// const ExcelJS = require('exceljs');

// const buildCompanySummarySheet        = require('./sheets/companySummarySheet');
// const buildCompanyEmployeesSheet      = require('./sheets/companyEmployeesSheet');
// const buildCompanyRankingsSheet       = require('./sheets/companyRankingsSheet');
// const buildCompanyMonthlyOverviewSheet = require('./sheets/companyMonthlyOverviewSheet');
// const buildCompanySkippedSheet        = require('./sheets/companySkippedSheet');
// const buildCompanyDayBreakdownSheet   = require('./sheets/companyDayBreakdownSheet');

// /**
//  * Generate a company Excel report.
//  *
//  * @param {Object} report       - Output of buildCompanyMonthReport or buildCompanyYearReport
//  * @param {string} outputPath   - Absolute path where the .xlsx file will be written
//  */
// async function generateCompanyExcel(report, outputPath) {
//   if (!report)      throw new Error('generateCompanyExcel: report is required');
//   if (!outputPath)  throw new Error('generateCompanyExcel: outputPath is required');

//   const wb = new ExcelJS.Workbook();
//   wb.creator  = 'HR System';
//   wb.created  = new Date();
//   wb.modified = new Date();

//   /* ── Sheet order ──────────────────────────────────────────
//      1. Summary          — KPIs, headcount, payroll, attendance totals
//      2. Monthly Overview — (year reports only) month-by-month table
//      3. Employees        — one row per employee, all metrics
//      4. Rankings         — top late / absent / committed / OT / bonus
//      5. Day Breakdown    — (when includeDays=true) per-day per-employee
//      6. Skipped          — employees excluded due to no approved payroll
//   ────────────────────────────────────────────────────────── */
//   buildCompanySummarySheet(wb, report);
//   buildCompanyMonthlyOverviewSheet(wb, report);   // no-op for month reports
//   buildCompanyEmployeesSheet(wb, report);
//   buildCompanyRankingsSheet(wb, report);
//   buildCompanyDayBreakdownSheet(wb, report);      // no-op if includeDays=false
//   buildCompanySkippedSheet(wb, report);           // no-op if no skipped employees

//   await wb.xlsx.writeFile(outputPath);
// }

// module.exports = generateCompanyExcel;

// excel/company/generateCompanyExcel.js
//
// ✅ Professional company-level Excel report
// ✅ Mirrors user report architecture
// ✅ Uses shared helpers throughout
// ✅ Multi-branch employees shown separately in Employees sheet

const ExcelJS = require('exceljs');

const buildCompanySummarySheet       = require('./sheets/companySummarySheet');
const buildCompanyEmployeesSheet     = require('./sheets/companyEmployeesSheet');
const buildCompanyRankingsSheet      = require('./sheets/companyRankingsSheet');
const buildCompanyMonthlyOverviewSheet = require('./sheets/companyMonthlyOverviewSheet');
// const buildCompanyDayBreakdownSheet  = require('./sheets/companyDayBreakdownSheet');
const buildCompanySkippedSheet       = require('./sheets/companySkippedSheet');
// const buildCompanyViolationsSheet    = require('./sheets/companyViolationsSheet');
const buildCompanyExecutiveDashboard = require('./sheets/companyExecutiveDashboard');

async function generateCompanyExcel(report, outputPath) {
  const wb = new ExcelJS.Workbook();

  wb.creator  = 'HR System';
  wb.created  = new Date();
  wb.modified = new Date();

  // Sheet order mirrors importance for management
  buildCompanyExecutiveDashboard(wb, report);
  buildCompanySummarySheet(wb, report);
  buildCompanyEmployeesSheet(wb, report);
  buildCompanyRankingsSheet(wb, report);
  // buildCompanyViolationsSheet(wb, report);


  
  if (report.months) {
    buildCompanyMonthlyOverviewSheet(wb, report);
  }

  // buildCompanyDayBreakdownSheet(wb, report);
  buildCompanySkippedSheet(wb, report);

  await wb.xlsx.writeFile(outputPath);
}

module.exports = generateCompanyExcel;