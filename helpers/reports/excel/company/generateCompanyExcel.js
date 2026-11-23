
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