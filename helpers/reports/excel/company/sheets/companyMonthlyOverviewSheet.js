// // excel/company/sheets/companyMonthlyOverviewSheet.js
// //
// // ✅ Break Deduction مضاف
// // ✅ Expected/Actual Work Days محذوفين (مش منطقيين جماعياً)
// // ✅ Generated At بـ tenant TZ

// const { NAVY, YELLOW, GREY, WHITE } = require('../constants');
// const { fill, hairBorder, thinBorder, center, titleRow, headerRow } = require('../styles');
// const { fmtNum, fmtMin } = require('../formatters');

// const MONTH_NAMES = [
//   '', 'January', 'February', 'March', 'April', 'May', 'June',
//   'July', 'August', 'September', 'October', 'November', 'December',
// ];

// module.exports = function buildCompanyMonthlyOverviewSheet(wb, report) {
//   if (!report.months) return;

//   const ws  = wb.addWorksheet('Monthly Overview');
//   const TZ  = report.meta?.timezone || 'UTC';  // ✅ tenant TZ

//   ws.columns = [
//     { width: 14 }, // Month
//     { width: 13 }, // Working Days
//     { width: 11 }, // Absent
//     { width: 12 }, // Paid Leave
//     { width: 13 }, // Unpaid Leave
//     { width: 11 }, // Invalid Days
//     { width: 13 }, // Late (min)
//     { width: 14 }, // Early Leave
//     { width: 13 }, // Transit
//     { width: 13 }, // Break Ded.  ✅
//     { width: 14 }, // Base Salary
//     { width: 14 }, // Deductions
//     { width: 12 }, // Overtime
//     { width: 13 }, // Net Salary
//     { width: 12 }, // Employees
//     { width: 10 }, // Skipped
//   ];

//   titleRow(ws, `Monthly Overview — ${report.period?.year}`, 16, NAVY, 13);

//   const hdr = headerRow(ws, [
//     'Month',
//     'Working\nDays', 'Absent', 'Paid\nLeave', 'Unpaid\nLeave', 'Invalid\nDays',
//     'Late\n(min)', 'Early Leave\n(min)', 'Transit\n(min)', 'Break Ded.\n(min)', // ✅
//     'Base\nSalary', 'Total\nDeductions', 'Overtime', 'Net\nSalary',
//     'Employees\nIncluded', 'Skipped',
//   ], NAVY);
//   hdr.height = 38;
//   hdr.eachCell(c => { c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });

//   ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: 16 } };
//   ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 2 }];

//   const CURRENCY_COLS = [11, 12, 13, 14];

//   report.months.forEach((m, i) => {
//     if (m.error) {
//       const eRow = ws.addRow([MONTH_NAMES[m.month] || `Month ${m.month}`, `ERROR: ${m.error}`]);
//       eRow.getCell(1).font = { bold: true, size: 9, name: 'Arial' };
//       eRow.getCell(2).font = { color: { argb: 'FFFF0000' }, size: 9, name: 'Arial' };
//       eRow.height = 18;
//       return;
//     }

//     const t = m.totals || {};

//     const row = ws.addRow([
//       MONTH_NAMES[m.month] || `Month ${m.month}`,
//       t.workingDays            ?? 0,
//       t.absentDays             ?? 0,
//       t.paidLeaveDays          ?? 0,
//       t.unpaidLeaveDays        ?? 0,
//       t.invalidDays            ?? 0,
//       t.totalLateMinutes       ?? 0,
//       t.totalEarlyLeaveMinutes ?? 0,
//       t.totalTransitDeductionMinutes ?? 0,
//       t.totalGapDeductionMinutes     ?? 0,   // ✅
//       t.baseSalary             ?? 0,
//       t.totalDeductions        ?? 0,
//       t.overtimeTotal          ?? 0,
//       t.netSalary              ?? 0,
//       m.meta?.totalUsersIncluded ?? '',
//       m.meta?.totalUsersSkipped  ?? '',
//     ]);

//     row.height = 20;
//     const bg = i % 2 === 0 ? WHITE : GREY;
//     row.eachCell({ includeEmpty: true }, cell => {
//       cell.fill      = fill(bg);
//       cell.font      = { size: 9, name: 'Arial' };
//       cell.alignment = center();
//       cell.border    = hairBorder();
//     });
//     row.getCell(1).font      = { bold: true, size: 9, name: 'Arial' };
//     row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

//     CURRENCY_COLS.forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });

//     if ((t.absentDays ?? 0) > 5) {
//       row.getCell(3).fill = fill('FCE4D6');
//       row.getCell(3).font = { bold: true, size: 9, name: 'Arial' };
//     }
//   });

//   /* ── Totals row ── */
//   ws.addRow([]);
//   const tot  = report.totals || {};
//   const tRow = ws.addRow([
//     'FULL YEAR TOTAL',
//     tot.workingDays            ?? 0,
//     tot.absentDays             ?? 0,
//     tot.paidLeaveDays          ?? 0,
//     tot.unpaidLeaveDays        ?? 0,
//     tot.invalidDays            ?? 0,
//     tot.totalLateMinutes       ?? 0,
//     tot.totalEarlyLeaveMinutes ?? 0,
//     tot.totalTransitDeductionMinutes ?? 0,
//     tot.totalGapDeductionMinutes     ?? 0,   // ✅
//     tot.baseSalary             ?? 0,
//     tot.totalDeductions        ?? 0,
//     tot.overtimeTotal          ?? 0,
//     tot.netSalary              ?? 0,
//     '', '',
//   ]);

//   tRow.height = 24;
//   tRow.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(YELLOW);
//     cell.font      = { bold: true, size: 9, name: 'Arial' };
//     cell.border    = thinBorder();
//     cell.alignment = center();
//   });
//   tRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   CURRENCY_COLS.forEach(c => { tRow.getCell(c).numFmt = '#,##0.00'; });
// };


// excel/company/sheets/companyMonthlyOverviewSheet.js
//
// ✅ Break Deduction column
// ✅ Uses shared helpers
// ✅ Trend indicators (↑ ↓ →) for key metrics vs previous month

// const {
//   NAVY, YELLOW, GREY, WHITE, RED, GREEN,
// } = require('../../shared/constants');

// const {
//   fill,
//   hairBorder,
//   thinBorder,
//   center,
// } = require('../../shared/styles');

// const {
//   titleRow,
//   headerRow,
// } = require('../../shared/sections');

// const {
//   fmtNum,
//   fmtMin,
//   periodLabel,
// } = require('../../shared/formatters');

// const {
//   createSheet,
// } = require('../../shared/worksheetHelpers');

// const MONTH_NAMES = [
//   '', 'January', 'February', 'March', 'April', 'May', 'June',
//   'July', 'August', 'September', 'October', 'November', 'December',
// ];

// function trendIcon(curr, prev, higherIsBad = true) {
//   if (prev == null || curr == null) return '';
//   if (curr > prev) return higherIsBad ? '↑🔴' : '↑🟢';
//   if (curr < prev) return higherIsBad ? '↓🟢' : '↓🔴';
//   return '→';
// }

// module.exports = function buildCompanyMonthlyOverviewSheet(wb, report) {
//   if (!report.months) return;

//   const ws  = createSheet(wb, 'Monthly Overview');
//   const COL = 17;

//   ws.columns = [
//     { width: 14 }, // Month
//     { width: 13 }, // Working Days
//     { width: 11 }, // Absent
//     { width: 12 }, // Paid Leave
//     { width: 13 }, // Unpaid Leave
//     { width: 11 }, // Invalid Days
//     { width: 13 }, // Late (min)
//     { width: 14 }, // Early Leave
//     { width: 13 }, // Transit
//     { width: 13 }, // Break Ded.
//     { width: 14 }, // Base Salary
//     { width: 14 }, // Deductions
//     { width: 12 }, // Overtime
//     { width: 13 }, // Net Salary
//     { width: 12 }, // Employees
//     { width: 10 }, // Skipped
//     { width: 10 }, // Trend
//   ];

//   titleRow(ws, `Monthly Overview — ${report.period?.year}`, COL, NAVY, 13);

//   const hdr = headerRow(ws, [
//     'Month',
//     'Working\nDays', 'Absent', 'Paid\nLeave', 'Unpaid\nLeave', 'Invalid\nDays',
//     'Late\n(min)', 'Early Leave\n(min)', 'Transit\n(min)', 'Break Ded.\n(min)',
//     'Base\nSalary', 'Total\nDeductions', 'Overtime', 'Net\nSalary',
//     'Employees\nIncluded', 'Skipped', 'Absent\nTrend',
//   ], NAVY);
//   hdr.height = 40;
//   hdr.eachCell(c => { c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });

//   ws.autoFilter = { from: { row: hdr.number, column: 1 }, to: { row: hdr.number, column: COL } };
//   ws.views = [{ state: 'frozen', xSplit: 0, ySplit: hdr.number }];

//   const CURRENCY_COLS = [11, 12, 13, 14];

//   let prevAbsent = null;

//   report.months.forEach((m, i) => {
//     if (m.error) {
//       const eRow = ws.addRow([MONTH_NAMES[m.month] || `Month ${m.month}`, `ERROR: ${m.error}`]);
//       eRow.getCell(1).font = { bold: true, size: 9, name: 'Arial' };
//       eRow.getCell(2).font = { color: { argb: 'FFDC2626' }, size: 9, name: 'Arial' };
//       eRow.height = 18;
//       return;
//     }

//     const t = m.totals || {};
//     const trend = trendIcon(t.absentDays ?? 0, prevAbsent, true);

//     const row = ws.addRow([
//       MONTH_NAMES[m.month] || `Month ${m.month}`,
//       t.workingDays                    ?? 0,
//       t.absentDays                     ?? 0,
//       t.paidLeaveDays                  ?? 0,
//       t.unpaidLeaveDays                ?? 0,
//       t.invalidDays                    ?? 0,
//       t.totalLateMinutes               ?? 0,
//       t.totalEarlyLeaveMinutes         ?? 0,
//       t.totalTransitDeductionMinutes   ?? 0,
//       t.totalGapDeductionMinutes       ?? 0,
//       t.baseSalary                     ?? 0,
//       t.totalDeductions                ?? 0,
//       t.overtimeTotal                  ?? 0,
//       t.netSalary                      ?? 0,
//       m.meta?.totalUsersIncluded       ?? '',
//       m.meta?.totalUsersSkipped        ?? '',
//       trend,
//     ]);

//     row.height = 20;
//     const bg = i % 2 === 0 ? WHITE : GREY;
//     row.eachCell({ includeEmpty: true }, cell => {
//       cell.fill      = fill(bg);
//       cell.font      = { size: 9, name: 'Arial' };
//       cell.alignment = center();
//       cell.border    = hairBorder();
//     });
//     row.getCell(1).font      = { bold: true, size: 9, name: 'Arial' };
//     row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

//     CURRENCY_COLS.forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });

//     // Highlight high absent months
//     if ((t.absentDays ?? 0) > 5) {
//       row.getCell(3).fill = fill('FEE2E2');
//       row.getCell(3).font = { bold: true, size: 9, name: 'Arial' };
//     }

//     prevAbsent = t.absentDays ?? 0;
//   });

//   /* ── Totals row ── */
//   ws.addRow([]);
//   const tot  = report.totals || {};
//   const tRow = ws.addRow([
//     'FULL YEAR TOTAL',
//     tot.workingDays                  ?? 0,
//     tot.absentDays                   ?? 0,
//     tot.paidLeaveDays                ?? 0,
//     tot.unpaidLeaveDays              ?? 0,
//     tot.invalidDays                  ?? 0,
//     tot.totalLateMinutes             ?? 0,
//     tot.totalEarlyLeaveMinutes       ?? 0,
//     tot.totalTransitDeductionMinutes ?? 0,
//     tot.totalGapDeductionMinutes     ?? 0,
//     tot.baseSalary                   ?? 0,
//     tot.totalDeductions              ?? 0,
//     tot.overtimeTotal                ?? 0,
//     tot.netSalary                    ?? 0,
//     '', '', '',
//   ]);

//   tRow.height = 24;
//   tRow.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(YELLOW);
//     cell.font      = { bold: true, size: 9, name: 'Arial' };
//     cell.border    = thinBorder();
//     cell.alignment = center();
//   });
//   tRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   CURRENCY_COLS.forEach(c => { tRow.getCell(c).numFmt = '#,##0.00'; });
// };

































// excel/company/sheets/companyMonthlyOverviewSheet.js
//
// Sheet 1 — Overview
//
// Sections (always):
//   A. Report meta         — period, scope, timezone, filter settings
//   B. Headcount snapshot  — matched / eligible / included / skipped / multi-branch
//   C. Payroll KPIs        — base, net, deductions breakdown, OT, bonus (card grid)
//   D. Attendance KPIs     — working days, absent, late, breaks, invalid (card grid)
//
// Section E (year reports only):
//   E. Monthly trend table — 12 rows × key columns with ↑↓→ trend arrows
//
// Design decisions:
//   • KPI cards use a 3-column grid with label row + value row pairs
//   • No separate "Executive Dashboard" sheet — this IS the executive view
//   • Trend table replaces the old companyMonthlyOverviewSheet entirely
//   • No raw row data here — managers read KPIs, not tables

const {
  NAVY, BLUE, GREEN, RED, YELLOW, GREY, WHITE, LBLUE,
} = require('../../shared/constants');

const { fill, hairBorder, thinBorder } = require('../../shared/styles');
const { titleRow, sectionRow, kvRow }  = require('../../shared/sections');
const { fmtNum, fmtMin, fmtDateTime, periodLabel } = require('../../shared/formatters');
const { createSheet } = require('../../shared/worksheetHelpers');

const MONTH_NAMES = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/* ─────────────────────────────────────────────
   KPI CARD GRID
   Writes cards in rows of 3.
   Each card = 2 rows: label (italic, small) + value (bold, large).
   col = 1-based column index for the first card in each slot.
   Slots: col 1, col 3, col 5  (width 2 each, 6 total)
───────────────────────────────────────────── */
function writeCardGrid(ws, cards, COL) {
  for (let i = 0; i < cards.length; i += 3) {
    const slice = cards.slice(i, i + 3);

    const lblRowNum = ws.rowCount + 1;
    const lblRow    = ws.addRow([]);
    lblRow.height   = 20;

    const valRowNum = ws.rowCount + 1;
    const valRow    = ws.addRow([]);
    valRow.height   = 36;

    ws.addRow([]).height = 4;

    slice.forEach((card, ci) => {
      const col    = 1 + ci * 2;
      const colEnd = col + 1;

      ws.mergeCells(lblRowNum, col, lblRowNum, colEnd);
      const lc     = ws.getCell(lblRowNum, col);
      lc.value     = card.label;
      lc.fill      = fill(card.color || LBLUE);
      lc.font      = { size: 8.5, name: 'Arial', italic: true, color: { argb: 'FF374151' } };
      lc.alignment = { horizontal: 'center', vertical: 'middle' };
      lc.border    = hairBorder();

      ws.mergeCells(valRowNum, col, valRowNum, colEnd);
      const vc     = ws.getCell(valRowNum, col);
      vc.value     = card.value;
      vc.fill      = fill(card.color || LBLUE);
      vc.font      = { bold: true, size: 15, name: 'Arial', color: { argb: 'FF1F3864' } };
      vc.alignment = { horizontal: 'center', vertical: 'middle' };
      vc.border    = thinBorder();
    });
  }
}

/* ─────────────────────────────────────────────
   SCOPE LABEL — resolves branch/dept name from meta
───────────────────────────────────────────── */
function buildScopeLabel(report) {
  const branchPart = (report.branchId && report.branchId !== 'all')
    ? (report.meta?.branchName || `Branch: ${report.branchId}`)
    : 'All Branches';

  const deptPart = (report.deptId && report.deptId !== 'all')
    ? (report.meta?.deptName || `Dept: ${report.deptId}`)
    : 'All Departments';

  return `${branchPart} — ${deptPart}`;
}

/* ─────────────────────────────────────────────
   TREND ARROW (for month-by-month table)
   higherIsBad=true  → higher is red (absences)
   higherIsBad=false → higher is green (working days)
───────────────────────────────────────────── */
function trend(curr, prev, higherIsBad = true) {
  if (prev == null || curr == null) return '';
  if (curr > prev) return higherIsBad ? '↑' : '↑';
  if (curr < prev) return higherIsBad ? '↓' : '↓';
  return '→';
}

/* ─────────────────────────────────────────────
   MAIN
───────────────────────────────────────────── */
module.exports = function buildOverviewSheet(wb, report) {
  const ws     = createSheet(wb, 'Overview');
  const TZ     = report.meta?.timezone || 'UTC';
  const t      = report.totals || {};
  const m      = report.meta  || {};
  const isYear = !!report.months;
  const COL    = 6;


  
ws.columns = [
  { width: 22 }, // Month
  { width: 18 }, // Employees
  { width: 18 }, // Base
  { width: 18 }, // Net
  { width: 18 }, // Net %
  { width: 18 }, // Total Ded.
  { width: 18 }, // OT
  { width: 18 }, // Bonus
  { width: 18 }, // Working
  { width: 18 }, // Absent
];

  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 3 }];

  // ── Title ──────────────────────────────────
  titleRow(
    ws,
    `${isYear ? 'Annual' : 'Monthly'} Report — ${periodLabel(report)}`,
    COL, NAVY, 14
  );

  const subNum  = ws.rowCount + 1;
  ws.mergeCells(subNum, 1, subNum, COL);
  const subCell     = ws.getCell(subNum, 1);
  subCell.value     = buildScopeLabel(report);
  subCell.font      = { italic: true, size: 10, name: 'Arial', color: { argb: 'FF555555' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(subNum).height = 18;

  ws.addRow([]);

  // ── A. Report Meta ─────────────────────────
  sectionRow(ws, 'A · Report Details', COL, NAVY);

  const metaRows = [
    ['Period',          periodLabel(report),                           'Scope',           buildScopeLabel(report)],
    ['Report Timezone', TZ,                                            'Generated At',  
      
     // fmtDateTime(new Date(), TZ)
    fmtDateTime(
  m.generatedAt,
  TZ
)
    ],


    [
       'Generated By',
    m.generatedBy?.name ||
    m.generatedBy?.email ||
    m.generatedBy ||
    'System',


      'Payroll Filter',  m.payrollApprovedOnly ? 'Approved Only' : 'All (incl. draft)', '', ''],


  ];
  metaRows.forEach((row, i) =>
    kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
  );

  ws.addRow([]);

  // ── B. Headcount Snapshot ──────────────────
  sectionRow(ws, 'B · Headcount', COL, BLUE);

  // const totalEligible  = m.totalUsersEligible  ?? 0;
  const totalIncluded  = m.totalUsersIncluded  ?? 0;
  const totalSkipped   = m.totalUsersSkipped   ?? 0;
  const totalMulti     = m.multibranchEmployees ?? 0;

  const headRows = [
    // ['Employees Matched',       fmtNum(m.totalUsersMatched ?? 0, 0), 'Employed This Period', fmtNum(totalEligible,  0)],
    ['Included in Report',      fmtNum(totalIncluded,              0), 'Skipped (no payroll)', fmtNum(totalSkipped,  0)],
    ['Multi-Branch Employees',  fmtNum(totalMulti,                 0), 'Payroll Filter',       m.payrollApprovedOnly ? 'Approved Only' : 'All'],
  ];
  headRows.forEach((row, i) =>
    kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
  );

  // Multi-branch note (only if relevant)
  if (totalMulti > 0) {
    const noteNum  = ws.rowCount + 1;
    ws.mergeCells(noteNum, 1, noteNum, COL);
    const nc       = ws.getCell(noteNum, 1);
    nc.value       = `ℹ️ ${totalMulti} multi-branch employee(s) counted ONCE in all totals. See Employees sheet for the breakdown.`;
    nc.font        = { italic: true, size: 8.5, name: 'Arial', color: { argb: 'FF1F3864' } };
    nc.fill        = fill('EEF4FB');
    nc.border      = hairBorder();
    nc.alignment   = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
    ws.getRow(noteNum).height = 20;
  }

  ws.addRow([]);

  // ── C. Payroll KPIs ────────────────────────
  sectionRow(ws, 'C · Payroll Summary', COL, NAVY);
  ws.addRow([]);

  const totalEmployees  = totalIncluded || 1; // avoid /0
  // const avgNet          = fmtNum((t.netSalary ?? 0) / totalEmployees);
// const divisor =
//   isYear
//     ? (totalEmployees || 1)
//     : (totalEmployees || 1);

const netPayrollPercent =
  t.baseSalary > 0
    ? `${(
        (t.netSalary / t.baseSalary) * 100
      ).toFixed(1)}%`
    : '—';

const deductionsPercent =
  t.baseSalary > 0
    ? `${(
        (t.totalDeductions / t.baseSalary) * 100
      ).toFixed(1)}%`
    : '—';



  writeCardGrid(ws, [
  {
    label: 'Total Base Salary',
    value: fmtNum(t.baseSalary ?? 0),
    color: 'DBEAFE',
  },

  {
    label: 'Total Net Salary',
    value: fmtNum(t.netSalary ?? 0),
    color: 'D1FAE5',
  },

  {
    label: 'Net Payroll %',
    value: netPayrollPercent,
    color: 'EDE9FE',
  },

  {
    label: 'Total Deductions',
    value: fmtNum(t.totalDeductions ?? 0),
    color: 'FEE2E2',
  },

  {
    label: 'Deductions %',
    value: deductionsPercent,
    color: 'FEE2E2',
  },

  {
    label: 'Total Overtime',
    value: fmtNum(t.overtimeTotal ?? 0),
    color: 'FEF3C7',
  },

  {
    label: 'Total Bonus',
    value: fmtNum(t.bonusTotal ?? 0),
    color: 'FEF3C7',
  },
], COL);

  ws.addRow([]);
  sectionRow(ws, 'C · Deduction breakdown', COL, BLUE);

  const dedRows = [
    ['↳ Absence',     fmtNum(t.absenceDeduction ?? 0), '↳ Late',        fmtNum(t.lateDeduction    ?? 0)],
    ['↳ Early Leave', fmtNum(t.earlyDeduction   ?? 0), '↳ Transit',     fmtNum(t.transitDeduction ?? 0)],
    ['↳ Break',       fmtNum(t.gapDeduction     ?? 0), '↳ Not Employed', fmtNum(t.notEmployedDeduction ?? 0)],
    ['Total Ded.',    fmtNum(t.totalDeductions  ?? 0), '',              ''],
  ];
  dedRows.forEach((row, i) => {
    const r = kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY);
    // Highlight total row
    if (i === 3) {
      [1, 2].forEach(ci => {
        r.getCell(ci).fill = fill(YELLOW);
        r.getCell(ci).font = { bold: true, size: 9, name: 'Arial' };
      });
    }
  });

  ws.addRow([]);

  // ── D. Year Highlights ─────────────────────


  
  const validMonths =
  isYear && report.months
    ? report.months.filter(m => !m.error)
    : [];

const highestNet =
  [...validMonths]
    .sort(
      (a,b) =>
        (b.totals?.netSalary || 0) -
        (a.totals?.netSalary || 0)
    )[0];

const lowestNet =
  [...validMonths]
    .sort(
      (a,b) =>
        (a.totals?.netSalary || 0) -
        (b.totals?.netSalary || 0)
    )[0];

const highestAbsent =
  [...validMonths]
    .sort(
      (a,b) =>
        (b.totals?.absentDays || 0) -
        (a.totals?.absentDays || 0)
    )[0];

const highestOT =
  [...validMonths]
    .sort(
      (a,b) =>
        (b.totals?.overtimeTotal || 0) -
        (a.totals?.overtimeTotal || 0)
    )[0];

 const highestBonus =
  [...validMonths]
    .sort(
      (a,b) =>
        (b.totals?.bonusTotal || 0) -
        (a.totals?.bonusTotal || 0)
    )[0];
    
    const highestDeduction =
  [...validMonths]
    .sort(
      (a,b) =>
        (b.totals?.totalDeductions || 0) -
        (a.totals?.totalDeductions || 0)
    )[0];



  if (isYear && report.months) {
 sectionRow(
  ws,
  'D · Year Highlights',
  COL,
  NAVY
);
  ws.addRow([]);






  kvRow(
  ws,
  'Highest Net Salary Month',
 
  `${MONTH_NAMES[highestNet?.month]} (${fmtNum(highestNet?.totals?.netSalary || 0)})`,

  'Lowest Net Salary Month',
  `${MONTH_NAMES[lowestNet?.month]} (${fmtNum(lowestNet?.totals?.netSalary || 0)})`,

  WHITE
);

kvRow(
  ws,
  'Highest Overtime Month',
  `${MONTH_NAMES[highestOT?.month]} (${fmtNum(highestOT?.totals?.overtimeTotal || 0)})`,

  'Highest Absence Month',
  `${MONTH_NAMES[highestAbsent?.month]} (${fmtNum(highestAbsent?.totals?.absentDays || 0)})`,

  GREY
);





const highlightRow = kvRow(
  ws,
  'Highest Bonus Month',
  `${MONTH_NAMES[highestBonus?.month]} (${fmtNum(highestBonus?.totals?.bonusTotal || 0)})`,
  'Highest Deduction Month',
  `${MONTH_NAMES[highestDeduction?.month]} (${fmtNum(highestDeduction?.totals?.totalDeductions || 0)})`,
  WHITE
);

highlightRow.getCell(2).fill = fill('D1FAE5');
highlightRow.getCell(5).fill = fill('FEE2E2');



}

  ws.addRow([]);



  // ── E. Monthly Trend (year only) ───────────

 


  if (isYear && report.months) {
    ws.addRow([]);
    sectionRow(ws, 'E · Monthly Trend', COL, NAVY);

    // Mini header — squeeze into 6 cols
 const hdr = ws.addRow([
  'Month',
  'Employees',
  'Base Salary',
  'Net Salary',
  'Net %',
  'Total Ded.',
  'Overtime',
  'Bonus',
  'Working Days',
  'Absent Days',
]);
    hdr.height = 18;
    hdr.eachCell({ includeEmpty: true }, cell => {
      cell.fill      = fill(NAVY);
      cell.font      = { bold: true, size: 9, name: 'Arial', color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border    = thinBorder();
    });
    hdr.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

    let prevAbsent = null;

    report.months.forEach((mo, i) => {
      if (mo.error) {
        const er = ws.addRow([MONTH_NAMES[mo.month] || `M${mo.month}`, `Error: ${mo.error}`]);
        er.getCell(1).font = { italic: true, size: 9, name: 'Arial' };
        er.getCell(2).font = { color: { argb: 'FFDC2626' }, size: 9, name: 'Arial' };
        er.height = 16;
        return;
      }

      const mt      = mo.totals || {};
      // const tArrow  = trend(mt.absentDays ?? 0, prevAbsent, true);
      // const absentDisplay = tArrow
      //   ? `${fmtNum(mt.absentDays ?? 0, 0)} ${tArrow}`
      //   : fmtNum(mt.absentDays ?? 0, 0);


      const netPercent =
  mt.baseSalary > 0
    ? `${((mt.netSalary / mt.baseSalary) * 100).toFixed(1)}%`
    : '—';


     const row = ws.addRow([
  MONTH_NAMES[mo.month],

  fmtNum(
    mo.meta?.totalUsersIncluded ?? 0,
    0
  ),

  fmtNum(mt.baseSalary ?? 0),

  fmtNum(mt.netSalary ?? 0),

netPercent,

fmtNum(mt.totalDeductions ?? 0),

  fmtNum(mt.overtimeTotal ?? 0),

  fmtNum(mt.bonusTotal ?? 0),

  fmtNum(mt.workingDays ?? 0, 0),

  fmtNum(mt.absentDays ?? 0, 0),
]);

 const netPct =
  mt.baseSalary > 0
    ? (mt.netSalary / mt.baseSalary) * 100
    : 0;




      row.height = 17;


      const bg = i % 2 === 0 ? WHITE : GREY;
      row.eachCell({ includeEmpty: true }, cell => {
        cell.fill      = fill(bg);
        cell.font      = { size: 9, name: 'Arial' };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border    = hairBorder();
      });


      if (netPct >= 80) {
  row.getCell(5).fill = fill('D1FAE5');
}

if (netPct < 60) {
  row.getCell(5).fill = fill('FEE2E2');
}


      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

// row.getCell(5).alignment = {
//   horizontal: 'left',
//   vertical: 'middle',
//   wrapText: true,
// };

// row.height = 65;


      row.getCell(1).font      = { bold: true, size: 9, name: 'Arial' };
      row.getCell(6).numFmt    = '#,##0.00';


   // Highlight best/worst months in key metrics   
if (
  highestNet &&
  mo.month === highestNet.month
) {
  row.getCell(4).fill =
    fill('D1FAE5'); 
}

if (
  lowestNet &&
  mo.month === lowestNet.month
) {
  row.getCell(4).fill =
    fill('FEE2E2');
}
// Note: OT and Bonus highlights use the same color since they often go together
if (
  highestOT &&
  mo.month === highestOT.month
) {
  row.getCell(7).fill =
    fill('FEF3C7');
}

if (
  highestBonus &&
  mo.month === highestBonus.month
) {
  row.getCell(8).fill =
    fill('FEF3C7');
}

if (
  highestAbsent &&
  mo.month === highestAbsent.month
) {
  row.getCell(10).fill =
    fill('FEE2E2');
}


      // Highlight high-absence months
      if ((mt.absentDays ?? 0) > 5) {
        row.getCell(10).fill = fill('FEE2E2');
        row.getCell(3).font = { bold: true, size: 9, name: 'Arial' };
      }

      prevAbsent = mt.absentDays ?? 0;
    });

    // Year totals row
    ws.addRow([]);

    const yearNetPercent =
  t.baseSalary > 0
    ? `${((t.netSalary / t.baseSalary) * 100).toFixed(1)}%`
    : '—';


    const totRow = ws.addRow([
  'Full Year Total',

  '',

  fmtNum(t.baseSalary ?? 0),

  fmtNum(t.netSalary ?? 0),

  yearNetPercent,

  fmtNum(t.totalDeductions ?? 0),

  fmtNum(t.overtimeTotal ?? 0),

  fmtNum(t.bonusTotal ?? 0),

  fmtNum(t.workingDays ?? 0, 0),

  fmtNum(t.absentDays ?? 0, 0),
]);



    totRow.height = 20;
    totRow.eachCell({ includeEmpty: true }, cell => {
      cell.fill      = fill(YELLOW);
      cell.font      = { bold: true, size: 9, name: 'Arial' };
      cell.border    = thinBorder();
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });


    totRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };


    totRow.getCell(6).numFmt    = '#,##0.00';





/*Monthly Deduction Breakdown*/
  ws.addRow([]);
sectionRow(
  ws,
  'F · Monthly Deduction Breakdown',
  COL,
  BLUE
);

const dedHdr = ws.addRow([
  'Month',
  'Absence',
  'Late',
  'Early Leave',
  'Transit',
  'Break',
  'Not Employed',
  'Total'
]);

dedHdr.height = 18;

dedHdr.eachCell({ includeEmpty: true }, cell => {
  cell.fill = fill(NAVY);
  cell.font = {
    bold: true,
    size: 9,
    name: 'Arial',
    color: { argb: 'FFFFFFFF' },
  };
  cell.alignment = {
    horizontal: 'center',
    vertical: 'middle',
  };
  cell.border = thinBorder();
});



report.months.forEach(mo => {
  const mt = mo.totals || {};

 const row = ws.addRow([
  MONTH_NAMES[mo.month],

  fmtNum(mt.absenceDeduction ?? 0),
  fmtNum(mt.lateDeduction ?? 0),
  fmtNum(mt.earlyDeduction ?? 0),
  fmtNum(mt.transitDeduction ?? 0),
  fmtNum(mt.gapDeduction ?? 0),
  fmtNum(mt.notEmployedDeduction ?? 0),
  fmtNum(mt.totalDeductions ?? 0),
]);

const bg = mo.month % 2 === 0 ? GREY : WHITE;

row.eachCell({ includeEmpty: true }, cell => {
  cell.fill = fill(bg);
  cell.font = { size: 9, name: 'Arial' };
  cell.border = hairBorder();
  cell.alignment = {
    horizontal: 'center',
    vertical: 'middle',
  };
});

row.getCell(1).alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
};

row.getCell(1).font = {
  bold: true,
  size: 9,
  name: 'Arial',
};
});

ws.addRow([]);

const dedTotal = ws.addRow([
  'Full Year Total',

  fmtNum(t.absenceDeduction ?? 0),
  fmtNum(t.lateDeduction ?? 0),
  fmtNum(t.earlyDeduction ?? 0),
  fmtNum(t.transitDeduction ?? 0),
  fmtNum(t.gapDeduction ?? 0),
  fmtNum(t.notEmployedDeduction ?? 0),
  fmtNum(t.totalDeductions ?? 0),
]);

dedTotal.eachCell({ includeEmpty: true }, cell => {
  cell.fill = fill(YELLOW);
  cell.font = {
    bold: true,
    size: 9,
    name: 'Arial',
  };
  cell.border = thinBorder();
  cell.alignment = {
    horizontal: 'center',
    vertical: 'middle',
  };
});



dedTotal.getCell(8).fill =
  fill(RED);

dedTotal.getCell(8).font = {
  bold: true,
  size: 9,
  color: { argb: 'FFFFFFFF' },
};

 }

};