

// /**
//  * ============================================================
//  * helpers/reports/generateCompanyExcel.js
//  * ============================================================
//  *
//  * Generates a professional multi-sheet Excel report for:
//  *   - buildCompanyMonthReport output  (report.period.month exists)
//  *   - buildCompanyYearReport output   (report.months array exists)
//  *
//  * Sheets produced:
//  *  [Month report]
//  *   1. Summary          — KPIs + totals
//  *   2. Employees        — one row per employee
//  *   3. Rankings         — top late / absent / committed / overtime
//  *   4. Day Breakdown    — (if includeDays=true) one row per employee/day
//  *
//  *  [Year report — same sheets + month breakdown]
//  *   1. Summary
//  *   2. Monthly Overview — one row per month
//  *   3. Employees        — annual totals per employee
//  *   4. Rankings
//  *   5. Day Breakdown    — (if includeDays=true)
//  */

// const { Workbook } = require('exceljs');

// /* ============================================================
//    🎨  THEME
// ============================================================ */
// const THEME = {
//   headerBg:     '1F3864',   // dark navy
//   headerFg:     'FFFFFF',
//   subHeaderBg:  '2F75B6',   // medium blue
//   subHeaderFg:  'FFFFFF',
//   accentBg:     'D6E4F7',   // light blue
//   altRowBg:     'F2F7FC',   // very light blue
//   totalBg:      'FFF2CC',   // yellow
//   totalFg:      '7F6000',
//   warningBg:    'FCE4D6',   // light red
//   goodBg:       'E2EFDA',   // light green
//   fontName:     'Arial',
//   titleSize:    16,
//   headerSize:   11,
//   bodySize:     10,
// };

// /* ============================================================
//    🛠️  OPENPYXL-STYLE HELPERS  (exceljs wrappers)
// ============================================================ */

// function headerStyle(bg = THEME.headerBg, fg = THEME.headerFg) {
//   return {
//     font:      { name: THEME.fontName, size: THEME.headerSize, bold: true, color: { argb: `FF${fg}` } },
//     fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } },
//     alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
//     border:    { bottom: { style: 'thin', color: { argb: 'FF000000' } } }
//   };
// }

// function bodyStyle(bg = null) {
//   return {
//     font:      { name: THEME.fontName, size: THEME.bodySize },
//     fill:      bg ? { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } } : undefined,
//     alignment: { vertical: 'middle' }
//   };
// }

// function numFmt(cell, fmt) { cell.numFmt = fmt; }

// function applyHeader(row, style) {
//   row.eachCell(cell => Object.assign(cell, style));
//   row.height = 28;
// }

// function autoWidth(sheet, minW = 10, maxW = 40) {
//   sheet.columns.forEach(col => {
//     let max = minW;
//     col.eachCell({ includeEmpty: false }, cell => {
//       const len = cell.value ? String(cell.value).length : 0;
//       if (len > max) max = len;
//     });
//     col.width = Math.min(max + 2, maxW);
//   });
// }

// function fmtMinutes(min) {
//   if (!min) return '0h 0m';
//   const h = Math.floor(min / 60);
//   const m = min % 60;
//   return `${h}h ${m}m`;
// }

// function periodLabel(report) {
//   if (report.period?.month) {
//     return `${String(report.period.month).padStart(2,'0')}/${report.period.year}`;
//   }
//   return `${report.period?.year}`;
// }

// /* ============================================================
//    📋  SHEET 1 — SUMMARY
// ============================================================ */

// function buildSummarySheet(wb, report) {
//   const ws = wb.addWorksheet('Summary');
//   const t  = report.totals || {};
//   const isYear = !!report.months;
//   const period = periodLabel(report);

//   // ── Title ─────────────────────────────────────────────────
//   ws.mergeCells('A1:F1');
//   const titleCell = ws.getCell('A1');
//   titleCell.value = isYear
//     ? `Annual Company Report — ${period}`
//     : `Monthly Company Report — ${period}`;
//   titleCell.font  = { name: THEME.fontName, size: THEME.titleSize, bold: true, color: { argb: 'FF1F3864' } };
//   titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
//   ws.getRow(1).height = 36;

//   ws.mergeCells('A2:F2');
//   ws.getCell('A2').value     = `Branch: ${report.branchId === 'all' ? 'All Branches' : report.branchId}`;
//   ws.getCell('A2').font      = { name: THEME.fontName, size: 10, italic: true, color: { argb: 'FF555555' } };
//   ws.getCell('A2').alignment = { horizontal: 'center' };

//   ws.addRow([]);

//   // ── KPI Cards (2 columns) ─────────────────────────────────
//   const kpis = [
//     ['👥 Total Employees',      report.meta?.totalUsersIncluded ?? report.employees?.length ?? 0],
//     ['✅ Working Days',          t.workingDays     ?? 0],
//     ['🏖️ Paid Leave Days',       t.paidLeaveDays   ?? 0],
//     ['📋 Unpaid Leave Days',     t.unpaidLeaveDays ?? 0],
//     ['❌ Absent Days',           t.absentDays      ?? 0],
//     ['🎌 Holiday Days',          t.holidayDays     ?? 0],
//     ['💻 Remote Work Days',      t.remoteWorkDays  ?? 0],
//     ['🏢 Onsite Work Days',      t.onsiteWorkDays  ?? 0],
//     ['⚠️ Invalid Records Days',  t.invalidDays     ?? 0],
//     ['⏰ Total Late (min)',       fmtMinutes(t.totalLateMinutes)],
//     ['🏃 Total Early Leave',     fmtMinutes(t.totalEarlyLeaveMinutes)],
//     ['🔄 Total Transit Ded.',    fmtMinutes(t.totalTransitDeductionMinutes)],
//   ];

//   const payKpis = [
//     ['💰 Total Base Salary',     t.baseSalary       ?? 0, true],
//     ['💵 Total Net Salary',      t.netSalary        ?? 0, true],
//     ['📉 Total Deductions',      t.totalDeductions  ?? 0, true],
//     ['  ↳ Absence Deduction',   t.absenceDeduction ?? 0, true],
//     ['  ↳ Late Deduction',      t.lateDeduction    ?? 0, true],
//     ['  ↳ Early Deduction',     t.earlyDeduction   ?? 0, true],
//     ['  ↳ Transit Deduction',   t.transitDeduction ?? 0, true],
//     ['⏱️ Total Overtime',        t.overtimeTotal    ?? 0, true],
//     ['🎁 Total Bonus',           t.bonusTotal       ?? 0, true],
//   ];

//   // Attendance section header
//   const attHdr = ws.addRow(['ATTENDANCE SUMMARY', '', '', 'PAYROLL SUMMARY', '', '']);
//   ws.mergeCells(`A${attHdr.number}:C${attHdr.number}`);
//   ws.mergeCells(`D${attHdr.number}:F${attHdr.number}`);
//   applyHeader(attHdr, headerStyle());

//   const maxRows = Math.max(kpis.length, payKpis.length);
//   for (let i = 0; i < maxRows; i++) {
//     const att = kpis[i]    || ['', ''];
//     const pay = payKpis[i] || ['', '', false];
//     const row = ws.addRow([att[0], att[1], '', pay[0], pay[1] ?? '', '']);
//     const bg  = i % 2 === 0 ? null : THEME.altRowBg;

//     row.getCell(1).font = { name: THEME.fontName, size: THEME.bodySize, bold: true };
//     row.getCell(4).font = { name: THEME.fontName, size: THEME.bodySize, bold: true };

//     [1,2,4,5].forEach(c => {
//       if (bg) row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } };
//     });

//     if (pay[2] && typeof pay[1] === 'number') {
//       row.getCell(5).numFmt = '#,##0.00';
//     }
//     row.height = 22;
//   }

//   // Total row
//   const totRow = ws.addRow(['', '', '', 'Net Payroll', t.netSalary ?? 0, '']);
//   totRow.getCell(4).font = { bold: true, name: THEME.fontName };
//   totRow.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.totalBg}` } };
//   totRow.getCell(5).font = { bold: true, color: { argb: `FF${THEME.totalFg}` }, name: THEME.fontName };
//   totRow.getCell(5).numFmt = '#,##0.00';

//   ws.addRow([]);
//   ws.addRow([`Generated at: ${new Date().toLocaleString('en-GB')}`])
//     .getCell(1).font = { italic: true, size: 9, name: THEME.fontName, color: { argb: 'FF888888' } };

//   ws.columns = [
//     { width: 28 }, { width: 18 }, { width: 4 },
//     { width: 28 }, { width: 18 }, { width: 4 }
//   ];

//   return ws;
// }

// /* ============================================================
//    📋  SHEET 2 (Year only) — MONTHLY OVERVIEW
// ============================================================ */

// function buildMonthlyOverviewSheet(wb, report) {
//   if (!report.months) return;

//   const ws = wb.addWorksheet('Monthly Overview');

//   const headers = [
//     'Month', 'Working Days', 'Absent Days', 'Paid Leave', 'Unpaid Leave',
//     'Late (min)', 'Early (min)', 'Base Salary', 'Deductions', 'Overtime', 'Net Salary'
//   ];

//   const hdr = ws.addRow(headers);
//   applyHeader(hdr, headerStyle());

//   report.months.forEach((m, i) => {
//     if (m.error) {
//       const row = ws.addRow([`Month ${m.month}`, 'ERROR: ' + m.error]);
//       row.getCell(2).font = { color: { argb: 'FFFF0000' } };
//       return;
//     }
//     const t = m.totals || {};
//     const row = ws.addRow([
//       new Date(report.period.year, m.month - 1, 1)
//         .toLocaleString('en-US', { month: 'long' }),
//       t.workingDays     ?? 0,
//       t.absentDays      ?? 0,
//       t.paidLeaveDays   ?? 0,
//       t.unpaidLeaveDays ?? 0,
//       t.totalLateMinutes             ?? 0,
//       t.totalEarlyLeaveMinutes       ?? 0,
//       t.baseSalary      ?? 0,
//       t.totalDeductions ?? 0,
//       t.overtimeTotal   ?? 0,
//       t.netSalary       ?? 0,
//     ]);

//     if (i % 2 === 0) {
//       row.eachCell(cell => {
//         cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.altRowBg}` } };
//       });
//     }
//     row.height = 20;

//     // Currency formatting
//     [8,9,10,11].forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });
//   });

//   // Totals row
//   const t = report.totals || {};
//   const totRow = ws.addRow([
//     'TOTAL',
//     t.workingDays     ?? 0,
//     t.absentDays      ?? 0,
//     t.paidLeaveDays   ?? 0,
//     t.unpaidLeaveDays ?? 0,
//     t.totalLateMinutes             ?? 0,
//     t.totalEarlyLeaveMinutes       ?? 0,
//     t.baseSalary      ?? 0,
//     t.totalDeductions ?? 0,
//     t.overtimeTotal   ?? 0,
//     t.netSalary       ?? 0,
//   ]);
//   totRow.eachCell(cell => {
//     cell.font = { bold: true, name: THEME.fontName };
//     cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.totalBg}` } };
//   });
//   [8,9,10,11].forEach(c => { totRow.getCell(c).numFmt = '#,##0.00'; });

//   autoWidth(ws);
// }

// /* ============================================================
//    📋  SHEET — EMPLOYEES
// ============================================================ */

// function buildEmployeesSheet(wb, report) {
//   const ws = wb.addWorksheet('Employees');
//   const isYear = !!report.months;

//   const headers = [
//     '#', 'Name', 'Email', 'Branch',
//     'Working Days', 'Absent', 'Paid Leave', 'Unpaid Leave',
//     'Remote Days', 'Onsite Days', 'Invalid Days',
//     'Late (min)', 'Early (min)', 'Transit Ded.(min)',
//     'Base Salary', 'Deductions', 'Overtime', 'Bonus', 'Net Salary'
//   ];

//   const hdr = ws.addRow(headers);
//   applyHeader(hdr, headerStyle());
//   ws.getRow(1).height = 30;

//   const employees = report.employees || [];

//   employees.forEach((emp, idx) => {
//     const m = emp.metrics || {};
//     const p = emp.payroll || {};
//     const branches = (emp.branches || []).map(b => b.name).join(', ');

//     const deducTotal = p.deductions?.total
//       ?? (p.deductions?.absence + p.deductions?.late + p.deductions?.earlyLeave + p.deductions?.transit)
//       ?? 0;

//     const row = ws.addRow([
//       idx + 1,
//       emp.name  || '',
//       emp.email || '',
//       branches,
//       m.workingDays     ?? 0,
//       m.absentDays      ?? 0,
//       m.paidLeaveDays   ?? 0,
//       m.unpaidLeaveDays ?? 0,
//       m.remoteWorkDays  ?? 0,
//       m.onsiteWorkDays  ?? 0,
//       m.invalidDays     ?? 0,
//       m.totalLateMinutes             ?? 0,
//       m.totalEarlyLeaveMinutes       ?? 0,
//       m.totalTransitDeductionMinutes ?? 0,
//       p.baseSalary      ?? 0,
//       deducTotal,
//       p.overtime?.total ?? p.overtimeTotal ?? 0,
//       p.bonus?.total    ?? p.bonusTotal    ?? 0,
//       p.netSalary       ?? 0,
//     ]);

//     const bg = idx % 2 === 0 ? null : THEME.altRowBg;
//     if (bg) {
//       row.eachCell(cell => {
//         cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } };
//       });
//     }

//     // Highlight high absenteeism
//     if ((m.absentDays ?? 0) >= 3) {
//       row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.warningBg}` } };
//     }

//     // Currency
//     [15,16,17,18,19].forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });
//     row.height = 20;
//   });

//   // Freeze top row
//   ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];
//   ws.autoFilter = { from: 'A1', to: `S1` };

//   autoWidth(ws);
// }

// /* ============================================================
//    📋  SHEET — RANKINGS
// ============================================================ */

// function buildRankingsSheet(wb, report) {
//   const ws = wb.addWorksheet('Rankings');
//   const r  = report.rankings || {};

//   let currentRow = 1;

//   function writeRankingTable(title, rows, columns) {
//     const titleRow = ws.getRow(currentRow);
//     ws.mergeCells(`A${currentRow}:${String.fromCharCode(64 + columns.length)}${currentRow}`);
//     titleRow.getCell(1).value = title;
//     titleRow.getCell(1).font = {
//       name: THEME.fontName, size: 12, bold: true, color: { argb: `FF${THEME.subHeaderFg}` }
//     };
//     titleRow.getCell(1).fill = {
//       type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.subHeaderBg}` }
//     };
//     titleRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
//     titleRow.height = 26;
//     currentRow++;

//     const hdrRow = ws.getRow(currentRow);
//     columns.forEach((col, i) => {
//       const cell = hdrRow.getCell(i + 1);
//       cell.value = col.header;
//       Object.assign(cell, headerStyle(THEME.accentBg, '1F3864'));
//     });
//     hdrRow.height = 22;
//     currentRow++;

//     rows.forEach((item, idx) => {
//       const dataRow = ws.getRow(currentRow);
//       columns.forEach((col, i) => {
//         const cell = dataRow.getCell(i + 1);
//         cell.value = i === 0 ? idx + 1 : item[col.key];
//         cell.font  = { name: THEME.fontName, size: THEME.bodySize };
//         if (col.numFmt) cell.numFmt = col.numFmt;
//         if (idx % 2 === 0) {
//           cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.altRowBg}` } };
//         }
//         if (idx === 0 && i > 1) {
//           cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF0AA' } };
//         }
//       });
//       dataRow.height = 20;
//       currentRow++;
//     });

//     currentRow += 2; // gap between tables
//   }

//   writeRankingTable('🏆 Top Late Employees', r.topLate || [], [
//     { header: '#',           key: '_rank'            },
//     { header: 'Name',        key: 'name'             },
//     { header: 'Late (min)',  key: 'totalLateMinutes' },
//   ]);

//   writeRankingTable('❌ Top Absent Employees', r.topAbsent || [], [
//     { header: '#',           key: '_rank'      },
//     { header: 'Name',        key: 'name'       },
//     { header: 'Absent Days', key: 'absentDays' },
//   ]);

//   writeRankingTable('⭐ Most Committed Employees', r.topCommitted || [], [
//     { header: '#',            key: '_rank'       },
//     { header: 'Name',         key: 'name'        },
//     { header: 'Working Days', key: 'workingDays' },
//     { header: 'Score',        key: 'score', numFmt: '0.00' },
//   ]);

//   writeRankingTable('⏱️ Top Overtime Employees', r.topOvertime || [], [
//     { header: '#',             key: '_rank'        },
//     { header: 'Name',          key: 'name'         },
//     { header: 'OT Amount',     key: 'overtimeTotal', numFmt: '#,##0.00' },
//   ]);

//   writeRankingTable('🎁 Top Bonus Receivers', r.topBonus || [], [
//     { header: '#',           key: '_rank'     },
//     { header: 'Name',        key: 'name'      },
//     { header: 'Bonus',       key: 'bonusTotal', numFmt: '#,##0.00' },
//   ]);

//   ws.columns = [{ width: 5 }, { width: 30 }, { width: 20 }, { width: 15 }];
// }

// /* ============================================================
//    📋  SHEET — DAY BREAKDOWN  (optional, heavy)
// ============================================================ */

// function buildDayBreakdownSheet(wb, report) {
//   const employees = report.employees || [];
//   const hasDays   = employees.some(e => e.days && e.days.length > 0);
//   if (!hasDays) return;

//   const ws = wb.addWorksheet('Day Breakdown');

//   const headers = [
//     'Employee', 'Date', 'Weekday', 'Decision', 'Day Status',
//     'Work Mode', 'Check In', 'Check Out',
//     'Late (min)', 'Early (min)', 'Transit Ded.(min)',
//     'OT Arrival', 'OT Departure', 'Notes'
//   ];

//   const hdr = ws.addRow(headers);
//   applyHeader(hdr, headerStyle());

//   const STATUS_COLORS = {
//     WORKING_DAY:          THEME.goodBg,
//     ABSENT_NO_PERMISSION: THEME.warningBg,
//     LEAVE_PAID:           'D9EAD3',
//     LEAVE_UNPAID:         'FCE4D6',
//     NON_WORKING_DAY:      'EFEFEF',
//   };

//   employees.forEach(emp => {
//     (emp.days || []).forEach(d => {
//       const bg = STATUS_COLORS[d.decisionType] || null;

//       const row = ws.addRow([
//         emp.name,
//         d.date,
//         d.weekday,
//         d.decisionType || '',
//         d.dayStatus    || '',
//         d.workMode     || '',
//         d.firstCheckInTime  ? new Date(d.firstCheckInTime).toLocaleTimeString('en-GB')  : '',
//         d.lastCheckOutTime  ? new Date(d.lastCheckOutTime).toLocaleTimeString('en-GB')  : '',
//         d.lateMinutes             ?? 0,
//         d.earlyLeaveMinutes       ?? 0,
//         d.transitDeductionMinutes ?? 0,
//         d.earlyArrivalMinutes     ?? 0,
//         d.lateDepartureMinutes    ?? 0,
//         (d.adminNotes || []).join(' | '),
//       ]);

//       if (bg) {
//         row.eachCell(cell => {
//           cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } };
//         });
//       }
//       row.height = 18;
//     });
//   });

//   ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];
//   ws.autoFilter = { from: 'A1', to: 'N1' };
//   autoWidth(ws, 8, 35);
// }

// /* ============================================================
//    🚀  MAIN EXPORT
// ============================================================ */

// /**
//  * Generates the Excel file and writes it to `outputPath`.
//  * Caller is responsible for streaming / cleanup.
//  *
//  * @param {Object} report  — output of buildCompanyMonthReport or buildCompanyYearReport
//  * @param {String} outputPath
//  */
// async function generateCompanyExcel(report, outputPath) {
//   const wb = new Workbook();
//   wb.creator  = 'HR System';
//   wb.created  = new Date();
//   wb.modified = new Date();

//   // ── Sheets ────────────────────────────────────────────────
//   buildSummarySheet(wb, report);

//   if (report.months) {
//     // Year report
//     buildMonthlyOverviewSheet(wb, report);
//   }

//   buildEmployeesSheet(wb, report);
//   buildRankingsSheet(wb, report);
//   buildDayBreakdownSheet(wb, report);   // skipped if no days

//   await wb.xlsx.writeFile(outputPath);
// }

// module.exports = generateCompanyExcel;


'use strict';
/**
 * ============================================================
 * helpers/reports/generateCompanyExcel.js
 * ============================================================
 * Generates a professional multi-sheet Excel report.
 *
 * Sheets:
 *  [Month]  Summary | Employees | Rankings | Day Breakdown
 *  [Year]   Summary | Monthly Overview | Employees | Rankings | Day Breakdown
 */

const { Workbook } = require('exceljs');

/* ============================================================
   🎨  THEME
============================================================ */
const THEME = {
  headerBg:    '1F3864',
  headerFg:    'FFFFFF',
  subHeaderBg: '2F75B6',
  subHeaderFg: 'FFFFFF',
  accentBg:    'D6E4F7',
  altRowBg:    'F2F7FC',
  totalBg:     'FFF2CC',
  totalFg:     '7F6000',
  warningBg:   'FCE4D6',
  goodBg:      'E2EFDA',
  fontName:    'Arial',
  titleSize:   16,
  headerSize:  11,
  bodySize:    10,
};

/* ============================================================
   🛠️  HELPERS
============================================================ */
function headerStyle(bg = THEME.headerBg, fg = THEME.headerFg) {
  return {
    font:      { name: THEME.fontName, size: THEME.headerSize, bold: true, color: { argb: `FF${fg}` } },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } },
    alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
    border:    { bottom: { style: 'thin', color: { argb: 'FF000000' } } }
  };
}

function applyHeader(row, style) {
  row.eachCell(cell => Object.assign(cell, style));
  row.height = 28;
}

function autoWidth(sheet, minW = 10, maxW = 40) {
  sheet.columns.forEach(col => {
    let max = minW;
    col.eachCell({ includeEmpty: false }, cell => {
      const len = cell.value ? String(cell.value).length : 0;
      if (len > max) max = len;
    });
    col.width = Math.min(max + 2, maxW);
  });
}

function fmtMinutes(min) {
  if (!min) return '0h 0m';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m}m`;
}

function periodLabel(report) {
  if (report.period?.month) {
    return `${String(report.period.month).padStart(2,'0')}/${report.period.year}`;
  }
  return `${report.period?.year}`;
}


function formatPayrollStatus(status) {
  switch (status) {
    case 'approved': return 'APPROVED';
    case 'draft': return 'DRAFT';
    case 'not_generated': return 'NOT GENERATED';
    default: return status;
  }
}
/* ============================================================
   📋  SHEET 1 — SUMMARY
============================================================ */
function buildSummarySheet(wb, report) {
  const ws = wb.addWorksheet('Summary');
  const t  = report.totals || {};
  const isYear = !!report.months;
  const period = periodLabel(report);

  ws.mergeCells('A1:F1');
  const titleCell = ws.getCell('A1');
  titleCell.value = isYear
    ? `Annual Company Report — ${period}`
    : `Monthly Company Report — ${period}`;
  titleCell.font      = { name: THEME.fontName, size: THEME.titleSize, bold: true, color: { argb: 'FF1F3864' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 36;

  ws.mergeCells('A2:F2');
  ws.getCell('A2').value     = `Branch: ${report.branchId === 'all' ? 'All Branches' : report.branchId}`;
  ws.getCell('A2').font      = { name: THEME.fontName, size: 10, italic: true, color: { argb: 'FF555555' } };
  ws.getCell('A2').alignment = { horizontal: 'center' };
  ws.addRow([]);

  const kpis = [
    ['👥 Total Employees',     report.meta?.totalUsersIncluded ?? report.employees?.length ?? 0],
    ['✅ Working Days',         t.workingDays     ?? 0],
    ['🏖️ Paid Leave Days',      t.paidLeaveDays   ?? 0],
    ['📋 Unpaid Leave Days',    t.unpaidLeaveDays ?? 0],
    ['❌ Absent Days',          t.absentDays      ?? 0],
    ['🎌 Holiday Days',         t.holidayDays     ?? 0],
    ['💻 Remote Work Days',     t.remoteWorkDays  ?? 0],
    ['🏢 Onsite Work Days',     t.onsiteWorkDays  ?? 0],
    // ['⚠️ Invalid Records Days', t.invalidDays     ?? 0],
    ['⏰ Total Late',           fmtMinutes(t.totalLateMinutes)],
    ['🏃 Total Early Leave',    fmtMinutes(t.totalEarlyLeaveMinutes)],
    ['🔄 Transit Deductions',   fmtMinutes(t.totalTransitDeductionMinutes)],
  ];

  const payKpis = [
    ['💰 Total Base Salary',    t.baseSalary       ?? 0, true],
    ['💵 Total Net Salary',     t.netSalary        ?? 0, true],
    ['📉 Total Deductions',     t.totalDeductions  ?? 0, true],
    ['  ↳ Absence',            t.absenceDeduction ?? 0, true],
    ['  ↳ Late',               t.lateDeduction    ?? 0, true],
    ['  ↳ Early Leave',        t.earlyDeduction   ?? 0, true],
    ['  ↳ Transit',            t.transitDeduction ?? 0, true],
    ['⏱️ Total Overtime',       t.overtimeTotal    ?? 0, true],
    ['🎁 Total Bonus',          t.bonusTotal       ?? 0, true],
  ];

  const attHdr = ws.addRow(['ATTENDANCE SUMMARY', '', '', 'PAYROLL SUMMARY', '', '']);
  ws.mergeCells(`A${attHdr.number}:C${attHdr.number}`);
  ws.mergeCells(`D${attHdr.number}:F${attHdr.number}`);
  applyHeader(attHdr, headerStyle());

  const maxRows = Math.max(kpis.length, payKpis.length);
  for (let i = 0; i < maxRows; i++) {
    const att = kpis[i]    || ['', ''];
    const pay = payKpis[i] || ['', '', false];
    const row = ws.addRow([att[0], att[1], '', pay[0], pay[1] ?? '', '']);
    const bg  = i % 2 === 0 ? null : THEME.altRowBg;

    row.getCell(1).font = { name: THEME.fontName, size: THEME.bodySize, bold: true };
    row.getCell(4).font = { name: THEME.fontName, size: THEME.bodySize, bold: true };

    [1,2,4,5].forEach(c => {
      if (bg) row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } };
    });

    if (pay[2] && typeof pay[1] === 'number') row.getCell(5).numFmt = '#,##0.00';
    row.height = 22;
  }

  const totRow = ws.addRow(['', '', '', 'Net Payroll', t.netSalary ?? 0, '']);
  totRow.getCell(4).font  = { bold: true, name: THEME.fontName };
  totRow.getCell(5).fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.totalBg}` } };
  totRow.getCell(5).font  = { bold: true, color: { argb: `FF${THEME.totalFg}` }, name: THEME.fontName };
  totRow.getCell(5).numFmt = '#,##0.00';

  ws.addRow([]);
  ws.addRow([`Generated at: ${new Date().toLocaleString('en-GB')}`])
    .getCell(1).font = { italic: true, size: 9, name: THEME.fontName, color: { argb: 'FF888888' } };

  ws.columns = [
    { width: 28 }, { width: 18 }, { width: 4 },
    { width: 28 }, { width: 18 }, { width: 4 }
  ];
}

/* ============================================================
   📋  SHEET 2 (Year) — MONTHLY OVERVIEW
============================================================ */
function buildMonthlyOverviewSheet(wb, report) {
  if (!report.months) return;
  const ws = wb.addWorksheet('Monthly Overview');

  const headers = [
    'Month','Working Days','Absent Days','Paid Leave','Unpaid Leave',
    'Late (min)','Early (min)','Base Salary','Deductions','Overtime','Net Salary'
  ];
  applyHeader(ws.addRow(headers), headerStyle());

  report.months.forEach((m, i) => {
    if (m.error) {
      const row = ws.addRow([`Month ${m.month}`, 'ERROR: ' + m.error]);
      row.getCell(2).font = { color: { argb: 'FFFF0000' } };
      return;
    }
    const t = m.totals || {};
    const row = ws.addRow([
      new Date(report.period.year, m.month - 1, 1).toLocaleString('en-US', { month: 'long' }),
      t.workingDays ?? 0, t.absentDays ?? 0, t.paidLeaveDays ?? 0,
      t.unpaidLeaveDays ?? 0, t.totalLateMinutes ?? 0,
      t.totalEarlyLeaveMinutes ?? 0, t.baseSalary ?? 0,
      t.totalDeductions ?? 0, t.overtimeTotal ?? 0, t.netSalary ?? 0,
    ]);
    if (i % 2 === 0) {
      row.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.altRowBg}` } };
      });
    }
    row.height = 20;
    [8,9,10,11].forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });
  });

  const t = report.totals || {};
  const totRow = ws.addRow([
    'TOTAL', t.workingDays ?? 0, t.absentDays ?? 0,
    t.paidLeaveDays ?? 0, t.unpaidLeaveDays ?? 0,
    t.totalLateMinutes ?? 0, t.totalEarlyLeaveMinutes ?? 0,
    t.baseSalary ?? 0, t.totalDeductions ?? 0,
    t.overtimeTotal ?? 0, t.netSalary ?? 0,
  ]);
  totRow.eachCell(cell => {
    cell.font = { bold: true, name: THEME.fontName };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.totalBg}` } };
  });
  [8,9,10,11].forEach(c => { totRow.getCell(c).numFmt = '#,##0.00'; });
  autoWidth(ws);
}

/* ============================================================
   📋  SHEET — EMPLOYEES
============================================================ */
function buildEmployeesSheet(wb, report) {
  const ws = wb.addWorksheet('Employees');

  // const headers = [
  //   '#','Name','Email','Branch',
  //   'Working Days','Absent','Paid Leave','Unpaid Leave',
  //   'Remote Days','Onsite Days','Invalid Days',
  //   'Late (min)','Early (min)','Transit Ded.(min)',
  //   'Base Salary','Deductions','Overtime','Bonus','Net Salary'
  // ];
const headers = [
 '#','Name','Email','Department','Branch',
 'Working Days','Absent','Paid Leave','Unpaid Leave',
 'Remote Days','Onsite Days',
 //'Invalid Days',

 'Late (min)','Early (min)','Late Days','Transit (min)',

 'Base Salary',
 'Daily Salary',
 'Hourly Rate',

 'Absence Deduction',
 'Late Deduction',
 'Early Deduction',
 'Transit Deduction',
 'Total Deductions',

 'Overtime',
 'Bonus',
 'Net Salary',
 'Payroll Status'
];
  applyHeader(ws.addRow(headers), headerStyle());
  ws.getRow(1).height = 30;

  (report.employees || []).forEach((emp, idx) => {
    const m = emp.metrics || {};
    // const p = emp.payroll  || {};
    const p = emp.payroll || {
  baseSalary: 0,
  deductions: {
    absence: 0,
    late: 0,
    earlyLeave: 0,
    transit: 0,
    total: 0
  },
  overtime: { total: 0 },
  bonus: { total: 0 },
  details: {}
};

const departments = (emp.departments || []).map(d => d.name).join(', ');


    const branches  = (emp.branches || []).map(b => b.name).join(', ');
    

    const lateDedDays = p.details?.lateDeductionDays ?? 0;
    const absenceDeduction = p.deductions?.absence ?? 0;

const lateDeduction   = p.deductions?.late ?? 0;
const earlyDeduction  = p.deductions?.earlyLeave ?? 0;

const transitDeduction = p.deductions?.transit ?? 0;
const deducTotal = p.deductions?.total ?? 0;
const dailySalary = p.dailySalary ?? 0;
const hourlyRate  = p.hourlySalary ?? 0;

    // const row = ws.addRow([
    //   idx + 1, emp.name || '', emp.email || '', branches,
    //   m.workingDays ?? 0, m.absentDays ?? 0,
    //   m.paidLeaveDays ?? 0, m.unpaidLeaveDays ?? 0,
    //   m.remoteWorkDays ?? 0, m.onsiteWorkDays ?? 0, m.invalidDays ?? 0,
    //   m.totalLateMinutes ?? 0, m.totalEarlyLeaveMinutes ?? 0,
    //   m.totalTransitDeductionMinutes ?? 0,
    //   p.baseSalary ?? 0, deducTotal,
    //    transitDeduction,

    //   p.overtime?.total ?? 0, p.bonus?.total ?? 0, p.netSalary ?? 0,
    // ]);
const row = ws.addRow([
  idx + 1,
  emp.name || '',
  emp.email || '',
  departments,
  branches,

  m.workingDays ?? 0,
  m.absentDays ?? 0,
  m.paidLeaveDays ?? 0,
  m.unpaidLeaveDays ?? 0,

  m.remoteWorkDays ?? 0,
  m.onsiteWorkDays ?? 0,
  //m.invalidDays ?? 0,

  // lateDedDays,
  m.totalLateMinutes ?? 0,
  m.totalEarlyLeaveMinutes ?? 0,
  lateDedDays,
  m.totalTransitDeductionMinutes ?? 0,

  p.baseSalary ?? 0,
  dailySalary,
  hourlyRate,
absenceDeduction,
//  p.deductions?.late ?? 0,
//  p.deductions?.earlyLeave ?? 0,
//  p.deductions?.transit ?? 0,
//  p.deductions?.total ?? 0,

  lateDeduction,
  earlyDeduction,
  transitDeduction,
  deducTotal,

  p.overtime?.total ?? 0,
  p.bonus?.total ?? 0,
  Number(p.netSalary ?? 0),
  // p.netSalary ?? 0,
  // emp.payrollStatus || 'not_generated'
  formatPayrollStatus(emp.payrollStatus)
]);




//

    if (idx % 2 !== 0) {
      row.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.altRowBg}` } };
      });
    }

    const statusCell = row.getCell(26);

switch (emp.payrollStatus) {
  case 'approved':
    statusCell.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFE2EFDA' }};
    break;

  case 'draft':
    statusCell.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFFFF2CC' }};
    break;

  default:
    statusCell.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFFCE4D6' }};
}

//
    if ((m.absentDays ?? 0) >= 3) {
      row.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.warningBg}` } };
    }
    // [15,16,17,18,19].forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });
[15,16,17,18,19,20,21,22,23,24,25].forEach(c => {
  row.getCell(c).numFmt = '#,##0.00';
});
    row.height = 20;
  });

  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];
  // ✅ FIX: autoFilter syntax — string range instead of object

  //ws.autoFilter = 'A1:S1';
 ws.autoFilter = 'A1:Z1';
  autoWidth(ws);
}

/* ============================================================
   📋  SHEET — RANKINGS
============================================================ */
function buildRankingsSheet(wb, report) {
  const ws = wb.addWorksheet('Rankings');
  const r  = report.rankings || {};
  let currentRow = 1;

  function writeRankingTable(title, rows, columns) {
    const colCount = columns.length;
    const lastCol  = String.fromCharCode(64 + colCount);

    ws.mergeCells(`A${currentRow}:${lastCol}${currentRow}`);
    const titleCell = ws.getRow(currentRow).getCell(1);
    titleCell.value = title;
    titleCell.font  = { name: THEME.fontName, size: 12, bold: true, color: { argb: `FF${THEME.subHeaderFg}` } };
    titleCell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.subHeaderBg}` } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(currentRow).height = 26;
    currentRow++;

    const hdrRow = ws.getRow(currentRow);
    columns.forEach((col, i) => {
      const cell = hdrRow.getCell(i + 1);
      cell.value = col.header;
      Object.assign(cell, headerStyle(THEME.accentBg, '1F3864'));
    });
    hdrRow.height = 22;
    currentRow++;

    rows.forEach((item, idx) => {
      const dataRow = ws.getRow(currentRow);
      columns.forEach((col, i) => {
        const cell = dataRow.getCell(i + 1);
        cell.value = i === 0 ? idx + 1 : item[col.key];
        cell.font  = { name: THEME.fontName, size: THEME.bodySize };
        if (col.numFmt) cell.numFmt = col.numFmt;
        if (idx % 2 === 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${THEME.altRowBg}` } };
        }
      });
      ws.getRow(currentRow).height = 20;
      currentRow++;
    });
    currentRow += 2;
  }

  writeRankingTable('🏆 Top Late Employees',        r.topLate     || [], [
    { header: '#', key: '_rank' }, { header: 'Name', key: 'name' },
    { header: 'Late (min)', key: 'totalLateMinutes' }
  ]);
  writeRankingTable('❌ Top Absent Employees',        r.topAbsent   || [], [
    { header: '#', key: '_rank' }, { header: 'Name', key: 'name' },
    { header: 'Absent Days', key: 'absentDays' }
  ]);
  writeRankingTable('⭐ Most Committed Employees',    r.topCommitted || [], [
    { header: '#', key: '_rank' }, { header: 'Name', key: 'name' },
    { header: 'Working Days', key: 'workingDays' },
    { header: 'Score', key: 'score', numFmt: '0.00' }
  ]);
  writeRankingTable('⏱️ Top Overtime Employees',     r.topOvertime || [], [
    { header: '#', key: '_rank' }, { header: 'Name', key: 'name' },
    { header: 'OT Amount', key: 'overtimeTotal', numFmt: '#,##0.00' }
  ]);
  writeRankingTable('🎁 Top Bonus Receivers',         r.topBonus    || [], [
    { header: '#', key: '_rank' }, { header: 'Name', key: 'name' },
    { header: 'Bonus', key: 'bonusTotal', numFmt: '#,##0.00' }
  ]);

  ws.columns = [{ width: 5 }, { width: 30 }, { width: 20 }, { width: 15 }];
}

/* ============================================================
   📋  SHEET — DAY BREAKDOWN (optional)
============================================================ */
function buildDayBreakdownSheet(wb, report) {
  const employees = report.employees || [];
  const hasDays   = employees.some(e => e.days && e.days.length > 0);
  if (!hasDays) return;

  const ws = wb.addWorksheet('Day Breakdown');

  applyHeader(ws.addRow([
    'Employee','Date','Weekday','Decision','Day Status',
    'Work Mode','Check In','Check Out',
    'Late (min)','Early (min)','Transit Ded.(min)',
    'OT Arrival','OT Departure','Notes'
  ]), headerStyle());

  const STATUS_COLORS = {
    WORKING_DAY:          THEME.goodBg,
    ABSENT_NO_PERMISSION: THEME.warningBg,
    LEAVE_PAID:           'D9EAD3',
    LEAVE_UNPAID:         'FCE4D6',
    NON_WORKING_DAY:      'EFEFEF',
  };

  employees.forEach(emp => {
    (emp.days || []).forEach(d => {
      const bg  = STATUS_COLORS[d.decisionType] || null;
      const row = ws.addRow([
        emp.name, d.date, d.weekday,
        d.decisionType || '', d.dayStatus || '', d.workMode || '',
        d.firstCheckInTime  ? new Date(d.firstCheckInTime).toLocaleTimeString('en-GB')  : '',
        d.lastCheckOutTime  ? new Date(d.lastCheckOutTime).toLocaleTimeString('en-GB')  : '',


        // d.lateMinutes ?? 0, 
        // d.earlyLeaveMinutes ?? 0,
        // d.transitDeductionMinutes ?? 0,
        d.totalLateMinutes ?? 0,
d.totalEarlyLeaveMinutes ?? 0,
d.totalTransitDeductionMinutes ?? 0,
        d.earlyArrivalMinutes ?? 0, d.lateDepartureMinutes ?? 0,
        (d.adminNotes || []).join(' | '),
      ]);
      if (bg) {
        row.eachCell(cell => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg}` } };
        });
      }
      row.height = 18;
    });
  });

  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];
  // ✅ FIX: string range syntax
  ws.autoFilter = 'A1:N1';
  autoWidth(ws, 8, 35);
}

/* ============================================================
   🚀  MAIN EXPORT
============================================================ */
async function generateCompanyExcel(report, outputPath) {
  const wb = new Workbook();
  wb.creator  = 'HR System';
  wb.created  = new Date();
  wb.modified = new Date();

  buildSummarySheet(wb, report);
  if (report.months) buildMonthlyOverviewSheet(wb, report);
  buildEmployeesSheet(wb, report);
  buildRankingsSheet(wb, report);
  buildDayBreakdownSheet(wb, report);

  await wb.xlsx.writeFile(outputPath);
}

module.exports = generateCompanyExcel;