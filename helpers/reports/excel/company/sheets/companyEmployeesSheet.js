
// // excel/company/sheets/companyEmployeesSheet.js
// //
// // ✅ TWO TABLES: Single-Branch employees + Multi-Branch employees (separate)
// //    → Prevents double-counting when running reports for multiple branches
// // ✅ Break / Gap columns (attendance + payroll)
// // ✅ Attendance insights columns (perfect days, daysWithLate, etc.)
// // ✅ Conditional formatting: absent, late, break violations
// // ✅ Uses shared helpers throughout

// const {
//   NAVY, BLUE, GREEN, RED, YELLOW, GREY, WHITE, DGREY, AMBER, PURPLE,
//   PAYROLL_FILL, PAYROLL_LBL,
// } = require('../../shared/constants');

// const {
//   fill,
//   hairBorder,
//   thinBorder,
//   center,
// } = require('../../shared/styles');

// const {
//   titleRow,
//   sectionRow,
//   headerRow,
// } = require('../../shared/sections');

// const {
//   fmtNum,
//   fmtMin,
//   fmtDate,
//   periodLabel,
// } = require('../../shared/formatters');

// const {
//   createSheet,
//   applyAutoFilter,
// } = require('../../shared/worksheetHelpers');



// function getPeriodActivity(emp, report) {

//   const period = report.period || {};

//   const reportStart = period.month
//     ? new Date(
//         Date.UTC(
//           period.year,
//           period.month - 1,
//           1
//         )
//       )
//     : new Date(
//         Date.UTC(period.year, 0, 1)
//       );

//   const reportEnd = period.month
//     ? new Date(
//         Date.UTC(
//           period.year,
//           period.month,
//           0,
//           23,
//           59,
//           59
//         )
//       )
//     : new Date(
//         Date.UTC(
//           period.year,
//           11,
//           31,
//           23,
//           59,
//           59
//         )
//       );

//   const history =
//     emp.employmentHistory || [];

//   if (!history.length)
//     return 'Full Period';


// const joinedEvents = history
//   .filter(h =>
//     ['active', 'suspended']
//       .includes(h.status) &&
//     h.startDate &&
//     new Date(h.startDate) >= reportStart &&
//     new Date(h.startDate) <= reportEnd
//   )
//   .sort(
//     (a, b) =>
//       new Date(b.startDate) -
//       new Date(a.startDate)
//   );

// const joined = joinedEvents[0] || null;


 

// const leftEvents = history
//   .filter(h =>
//     ['terminated', 'resigned']
//       .includes(h.status) &&
//     h.startDate &&
//     new Date(h.startDate) >= reportStart &&
//     new Date(h.startDate) <= reportEnd
//   )
//   .sort(
//     (a, b) =>
//       new Date(b.startDate) -
//       new Date(a.startDate)
//   );

// const left = leftEvents[0] || null;


//  const joinedDate = joined?.startDate
//   ? fmtDate(
//       joined.startDate,
//       report.meta?.timezone
//     )
//   : '';

//   const leftDate = left?.startDate
//   ? fmtDate(
//       left.startDate,
//       report.meta?.timezone
//     )
//   : '';

//   if (joined && left) {
//     return `Joined & Left\n${leftDate}`;
//   }

//   if (joined) {
//     return `Joined\n${joinedDate}`;
//   }

//   if (left) {
//     return `Left\n${leftDate}`;
//   }

//   return 'Full Period';
// }



// /* ── Row background ── */
// // function rowBg(emp, idx) {
// //   if (['terminated', 'resigned'].includes(emp.employmentStatus)) return DGREY;
// //   if (emp.employmentStatus === 'suspended')                      return AMBER;
// //   return idx % 2 === 0 ? WHITE : GREY;
// // }
// function rowBg(emp, idx) {

//   if (
//     [
//       'terminated',
//       'resigned'
//     ].includes(emp.employmentStatus)
//   ) {
//     return 'EAEAEA';
//   }

//   if (emp.employmentStatus === 'suspended') {
//     return AMBER;
//   }

//   return idx % 2 === 0
//     ? WHITE
//     : GREY;
// }

// /* ── Column definitions ──
//    Same columns for both tables, width array shared
//    ─────────────────────────────────────────────────
//    1   #
//    2   Name
//    3   Email
//    4   Department(s)
//    5   Branch(es)
//    6   timezone
//    7   Emp. Status
//     8   Period Activity (Joined/Left during period + dates)
//    ── Attendance ──
//    9   Working Days
//    10  Absent
//    11  Paid Leave
//    12  Unpaid Leave
//    13  Days w/ Invalid Records
//    14  Late (min)
//    15  Early Leave (min)
//    16  Transit (min)
//    17  Break Time (min)
//    18  Break Ded. (min)
//    19  OT Arrival (min)
//    20  Late Dep. (min)
//    21  Clean Days
//    22  Days w/ Late
//    23  Days w/ Early Leave
//    24  Days w/ Break Viol.
//    ── Payroll ──
//    25  Base Salary
//    26  Absence Ded.
//    27  Late Ded.
//    28  Early Ded.
//    29  Transit Ded.
//    30  Break Ded.
//    31  Total Ded.
//    32  Overtime
//    33  Bonus
//    34  Net Salary
//    35  Payroll Status
//    ── Info ──
//    36  Remote Days
//    37  Onsite Days
// */

// const HEADERS = [
//   '#', 'Name', 'Email', 'Department(s)', 'Branch(es)','Work\nTimezone', 'Emp.\nStatus', 'Period\nActivity',
//   // attendance
//   'Working\nDays', 'Absent', 'Paid\nLeave', 'Unpaid\nLeave',
//   'Days\nw/ Invalid\nRecords',
//   'Late\n(min)', 'Early\nLeave\n(min)', 'Transit\n(min)',
//   'Break\nTime\n(min)', 'Break\nDed.\n(min)',
//   'OT\nArrival\n(min)', 'Late\nDep.\n(min)',
//   'Days\nWithout\nInvalid\nRecords', 'Days\nw/ Late', 'Days\nw/ Early Leave', 'Days\nw/ Break\nViolations',
//   // payroll
//   'Base\nSalary',
//   'Absence\nDed.', 'Late\nDed.', 'Early\nDed.',
//   'Transit\nDed.', 'Break\nDed.',
//   'Total\nDed.', 'Overtime', 'Bonus', 'Net\nSalary',
//   'Payroll\nStatus',
//   // info
//   'Remote\nDays', 'Onsite\nDays',
// ];

// const COL_WIDTHS = [
//   5, 26, 26, 20, 26,14,14,18,
//   12, 10, 11, 12,
//   11,
//   11, 14, 13,
//   14, 13,
//   12, 13,
//   12, 11, 11, 11,
//   14,
//   14, 11, 14,
//   14, 13,
//   13, 12, 10, 14,
//   16,
//   11, 11,
// ];

// const COL = HEADERS.length; // 36
// // const CURRENCY_COLS =[23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
// const CURRENCY_COLS = [
//   24, // Base Salary
//   25, // Absence Ded.
//   26, // Late Ded.
//   27, // Early Ded.
//   28, // Transit Ded.
//   29, // Break Ded.
//   30, // Total Ded.
//   31, // Overtime
//   32, // Bonus
//   33, // Net Salary
// ];
// /* ── Build one data row ── */
// function buildDataRow(ws, emp, idx) {
//   const met = emp.metrics    || {};
//   const pay = emp.payroll    || {};
//   const ded = pay.deductions || {};

//   const branches    = (emp.branches    || []).map(b => b.name).join(' | ');
//   const departments = (emp.departments || []).map(d => d.name).join(', ');

//   const activity =
//   getPeriodActivity(
//     emp,
//     ws.reportContext
//   );

//   const row = ws.addRow([
//     idx + 1,
//     emp.name  || '',
//     emp.email || '',
//     departments,
//     branches,
//     emp.workTimezone ,
//    emp.employmentStatusLabel || '',
// activity,


//     // attendance
//     met.workingDays                  ?? 0,
//     met.absentDays                   ?? 0,
//     met.paidLeaveDays                ?? 0,
//     met.unpaidLeaveDays              ?? 0,
//     met.daysWithInvalidRecords                  ?? 0,
//     met.totalLateMinutes             ?? 0,
//     met.totalEarlyLeaveMinutes       ?? 0,
//     met.totalTransitDeductionMinutes ?? 0,
//     met.totalGapMinutes              ?? 0,
//     met.totalGapDeductionMinutes     ?? 0,
//     met.totalEarlyArrivalMinutes     ?? 0,
//     met.totalLateDepartureMinutes    ?? 0,
//   met.daysWithNoViolations ?? 0,
//     met.daysWithLate                 ?? 0,
//     met.daysWithEarlyLeave           ?? 0,
//     met.daysWithBreakViolations      ?? 0,

//     // payroll
//     pay.baseSalary      ?? 0,
//     ded.absence         ?? 0,
//     ded.late            ?? 0,
//     ded.earlyLeave      ?? 0,
//     ded.transit         ?? 0,
//     ded.gap             ?? 0,
//     ded.total           ?? 0,
//     pay.overtime?.total ?? 0,
//     pay.bonus?.total    ?? 0,
//     pay.netSalary       ?? 0,
//     PAYROLL_LBL[emp.payrollStatus] || emp.payrollStatus || '—',

//     // info
//     met.remoteWorkDays ?? 0,
//     met.onsiteWorkDays ?? 0,
//   ]);

//   row.height = 28;

//   const bg = rowBg(emp, idx);
//   row.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(bg);
//     cell.font      = { size: 8.5, name: 'Arial' };
//     cell.alignment = center();
//     cell.border    = hairBorder();
//   });

//   // Italic grey for terminated/resigned
//   if (['terminated', 'resigned'].includes(emp.employmentStatus))
//      {
//     row.getCell(2).font = { italic: true, size: 8.5, color: { argb: 'FF888888' }, name: 'Arial' };
//   }

//   // Absent ≥ 3 → orange
//   if ((met.absentDays ?? 0) >= 3) {
//     row.getCell(9).fill = fill('FCE4D6');
//     row.getCell(9).font = { bold: true, size: 8.5, name: 'Arial' };
//   }

//   // Late > 120 min → yellow
//   if ((met.totalLateMinutes ?? 0) > 120) {
//     row.getCell(13).fill = fill('FFF2CC');
//     row.getCell(13).font = { bold: true, size: 8.5, name: 'Arial' };
//   }

//   // Break deduction exists → yellow
//   if ((met.totalGapDeductionMinutes ?? 0) > 0) {
//     row.getCell(17).fill = fill('FFF2CC');
//   }


//   if (emp.payrollStatus === 'not_generated') {

//   row.eachCell(cell => {

//     cell.font = {
//       ...cell.font,
//       italic: true,
//       color: { argb: 'FF777777' },
//     };

//   });

// }

//   // Perfect days > 0 → green
// if (
//   (met.daysWithNoViolations ?? 0) > 0 &&
//   (met.daysWithNoViolations ?? 0) ===
//   (met.workingDays ?? 0)
// ) {
//   row.getCell(20).fill = fill('E2EFDA');

//   row.getCell(20).font = {
//     bold: true,
//     size: 8.5,
//     name: 'Arial',
//   };
// }

//   CURRENCY_COLS.forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });

//   // Payroll status cell
//  const statusColor =
//   PAYROLL_FILL[emp.payrollStatus] || WHITE;

// const statusArgb = statusColor.startsWith('FF')
//   ? statusColor
//   : `FF${statusColor}`;

//   //row.getCell(34)
  
//   row.getCell(34).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusArgb } };
//   //row.getCell(34)
//   row.getCell(34).font = { bold: true, size: 8.5, name: 'Arial' };

//   // Left-align text columns
//   [2, 3, 4, 5,6,8].forEach(c => {
//     row.getCell(c).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
//   });

//   return row;
// }

// /* ── Build totals row ── */
// function buildTotalsRow(ws, employees) {
//   // Sum metrics manually for this group
//   const sum = (key) => employees.reduce((s, e) => s + (e.metrics?.[key] ?? 0), 0);
//   const paySum = (key) => employees.reduce((s, e) => s + (e.payroll?.[key] ?? 0), 0);
//   const dedSum = (key) => employees.reduce((s, e) => s + (e.payroll?.deductions?.[key] ?? 0), 0);
//   const otSum  = () => employees.reduce((s, e) => s + (e.payroll?.overtime?.total ?? 0), 0);
//   const bonSum = () => employees.reduce((s, e) => s + (e.payroll?.bonus?.total    ?? 0), 0);

//   ws.addRow([]);

//   const tRow = ws.addRow([
//     '', 'TOTALS', '', '','', '', '','',
//     fmtNum(sum('workingDays'),                  0),
//     fmtNum(sum('absentDays'),                   0),
//     fmtNum(sum('paidLeaveDays'),                0),
//     fmtNum(sum('unpaidLeaveDays'),              0),
//     fmtNum(sum('daysWithInvalidRecords'),                  0),
//     fmtMin(sum('totalLateMinutes')),
//     fmtMin(sum('totalEarlyLeaveMinutes'),),
//     fmtMin(sum('totalTransitDeductionMinutes')),
//     fmtMin(sum('totalGapMinutes')),
//     fmtMin(sum('totalGapDeductionMinutes')),
//     fmtMin(sum('totalEarlyArrivalMinutes')),
//     fmtMin(sum('totalLateDepartureMinutes')),
//    fmtNum(sum('daysWithNoViolations'), 0),
//     fmtNum(sum('daysWithLate'),                 0),
//     fmtNum(sum('daysWithEarlyLeave'),           0),
//     fmtNum(sum('daysWithBreakViolations'),      0),
//     fmtNum(paySum('baseSalary')),
//     fmtNum(dedSum('absence')),
//     fmtNum(dedSum('late')),
//     fmtNum(dedSum('earlyLeave')),
//     fmtNum(dedSum('transit')),
//     fmtNum(dedSum('gap')),
//     fmtNum(dedSum('total')),
//     fmtNum(otSum()),
//     fmtNum(bonSum()),
//     fmtNum(paySum('netSalary')),
//     '',
//     fmtNum(sum('remoteWorkDays'), 0),
//     fmtNum(sum('onsiteWorkDays'), 0),
//   ]);

//   tRow.height = 24;
//   tRow.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(YELLOW);
//     cell.font      = { bold: true, size: 9.5, name: 'Arial' };
//     cell.border    = thinBorder();
//     cell.alignment = center();
//   });

//   tRow.getCell(2).alignment = {
//   horizontal: 'left',
//   vertical: 'middle',
//   indent: 1,
// };

//   CURRENCY_COLS.forEach(c => { tRow.getCell(c).numFmt = '#,##0.00'; });

//   return tRow;
// }

// /* ── Header row for the table ── */
// function buildHeaderRow(ws) {
//   const hRow = ws.addRow(HEADERS);
//   hRow.height = 56;
//   hRow.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(NAVY);
//     cell.font      = { bold: true, size: 8.5, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
//     cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
//     cell.border    = thinBorder();
//   });
//   // Attendance columns (9-22) → slightly lighter
//  for (let c = 9; c <= 22; c++) {
//   hRow.getCell(c).fill = fill('2E5FA3');
// }
//   // Info columns (34-36) → grey-navy
//  for (let c = 34; c <= 36; c++) hRow.getCell(c).fill = fill('5B6E8C');
//   return hRow;
// }

// module.exports = function buildCompanyEmployeesSheet(wb, report) {
//   const ws = createSheet(wb, 'Employees');
//   ws.reportContext = report;

//   const TZ = report.meta?.timezone || 'UTC';

//   // ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 0 }];

//   // Set column widths
//   ws.columns = COL_WIDTHS.map(w => ({ width: w }));



//   const period = report.period || {};
// const isYearReport = !period.month;

// // const reportStart = isYearReport
// //   ? new Date(Date.UTC(period.year, 0, 1))
// //   : new Date(Date.UTC(period.year, period.month - 1, 1));



// // const reportEnd = period.month
// //   ? new Date(
// //       Date.UTC(period.year, period.month, 0, 23, 59, 59)
// //     )
// //   : new Date(
// //       Date.UTC(period.year, 11, 31, 23, 59, 59)
// //     );

// // function wasActiveDuringPeriod(emp) {

// //   const start = emp.employmentStartDate
// //     ? new Date(emp.employmentStartDate)
// //     : null;

// //   // آخر تاريخ employment change
// //   const history = Array.isArray(emp.employmentHistory)
// //     ? emp.employmentHistory
// //     : [];

// //   const latestHistory =
// //   history.length > 0
// //     ? [...history].sort(
// //         (a, b) =>
// //           new Date(b.startDate) -
// //           new Date(a.startDate)
// //       )[0]
// //     : null;

// //   const status =
// //     emp.currentEmploymentStatus ||
// //     emp.employmentStatus;


// //     console.log({
// //   name: emp.name,
// //   status,
// //   latestHistory,
// // });

// //   let effectiveEnd = null;

// //   // لو terminated/resigned
// //   // ناخد تاريخ آخر status change
// //   if (
// //     ['terminated', 'resigned']
// //       .includes(status)
// //   ) {

// //     effectiveEnd =
// //       latestHistory?.startDate
// //         ? new Date(
// //             latestHistory.startDate
// //           )
// //         : null;
// //   }

// //   // بدأ بعد نهاية الفترة
// //   if (start && start > reportEnd) {
// //     return false;
// //   }

// //   // انتهى قبل بداية الفترة
// //   if (
// //     effectiveEnd &&
// //     effectiveEnd < reportStart
// //   ) {
// //     return false;
// //   }

// //   return true;
// // }

//  const STATUS_ORDER = {
//   active: 1,
//   suspended: 2,
//   resigned: 3,
//   terminated: 4,
// };

// const allEmployees =
//   [...(report.employees || [])]

//     .sort((a, b) => {

//       const sa =
//         STATUS_ORDER[a.employmentStatus] || 99;

//       const sb =
//         STATUS_ORDER[b.employmentStatus] || 99;

//       if (sa !== sb)
//         return sa - sb;

//       return a.name.localeCompare(b.name);
//     });
//     // .filter(wasActiveDuringPeriod);

//   // Split into single-branch and multi-branch
//   const singleBranch = allEmployees.filter(e => !e.isMultiBranch);
//   const multiBranch  = allEmployees.filter(e => e.isMultiBranch);

//   /* ══════════════════════════════════
//      TITLE
//   ══════════════════════════════════ */
//  const reportTitle = isYearReport
//   ? `Employees — Full Year ${period.year}`
//   : `Employees — ${periodLabel(report)}`;

// titleRow(
//   ws,
//   reportTitle,
//   COL,
//   NAVY,
//   13
// );

// const generatedBy =
//   report.meta?.generatedBy?.name ||
//   report.meta?.generatedBy?.email ||
//   'System';

// const generatedAt =
//   report.meta?.generatedAt
//     ? fmtDate(
//         report.meta.generatedAt,
//         TZ
//       )
//     : fmtDate(
//         new Date(),
//         TZ
//       );

// const metaRow = ws.addRow([
//   `Exported By: ${generatedBy}  |  Exported At: ${generatedAt}  |  Timezone: ${TZ}`
// ]);

// ws.mergeCells(
//   metaRow.number,
//   1,
//   metaRow.number,
//   COL
// );

// metaRow.height = 20;

// metaRow.getCell(1).font = {
//   italic: true,
//   size: 8.5,
//   color: { argb: 'FF666666' },
//   name: 'Arial',
// };

// metaRow.getCell(1).fill =
//   fill('F5F5F5');

// metaRow.getCell(1).border =
//   hairBorder();

// metaRow.getCell(1).alignment = {
//   horizontal: 'left',
//   vertical: 'middle',
//   indent: 1,
// };

// ws.addRow([]);


  

//   /* ══════════════════════════════════
//      TABLE 1 — SINGLE BRANCH EMPLOYEES
//   ══════════════════════════════════ */
//   sectionRow(
//     ws,
//     `👤 Single-Branch Employees (${singleBranch.length})`,
//     COL, NAVY
//   );

//   const noteNum1 = ws.rowCount + 1;
//   ws.mergeCells(noteNum1, 1, noteNum1, COL);
//   const n1 = ws.getCell(noteNum1, 1);
//   n1.value     = 'These employees belong to one branch only. Their payroll and attendance are counted fully in any branch-level report.';
//   n1.font      = { italic: true, size: 8.5, color: { argb: 'FF1F3864' }, name: 'Arial' };
//   n1.fill      = fill('EEF4FB');
//   n1.border    = hairBorder();
//   n1.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
//   ws.getRow(noteNum1).height = 22;

//   ws.addRow([]);

//   const hRow1 = buildHeaderRow(ws);
//   applyAutoFilter(ws, hRow1.number, COL);
// ws.views = [
//   {
//     state: 'frozen',
//     ySplit: hRow1.number,
//     xSplit: 2,
//   },
// ];
//   if (singleBranch.length) {
//     singleBranch.forEach((emp, idx) => buildDataRow(ws, emp, idx));
//     buildTotalsRow(ws, singleBranch);
//   } else {
//     const empty = ws.addRow(['No single-branch employees in this report']);
//     empty.getCell(1).font      = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
//     empty.getCell(1).fill      = fill(GREY);
//     empty.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   }

//   ws.addRow([]);
//   ws.addRow([]);

//   /* ══════════════════════════════════
//      TABLE 2 — MULTI-BRANCH EMPLOYEES
//   ══════════════════════════════════ */
//   sectionRow(
//     ws,
//     `🌿 Multi-Branch Employees (${multiBranch.length}) — Counted ONCE in All Totals`,
//     COL, BLUE
//   );

//   const noteNum2 = ws.rowCount + 1;
//   ws.mergeCells(noteNum2, 1, noteNum2, COL);
//   const n2 = ws.getCell(noteNum2, 1);
//   n2.value     = '⚠️ These employees work across multiple branches. They are listed here for transparency, but their salaries and deductions are counted ONLY ONCE in all company totals — regardless of how many branch reports they appear in. Do not add their figures to single-branch totals to avoid double-counting.';
//   n2.font      = { italic: true, size: 8.5, color: { argb: 'FF6B2D8B' }, name: 'Arial' };
//   n2.fill      = fill('F3E8FF');
//   n2.border    = hairBorder();
//   n2.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
//   ws.getRow(noteNum2).height = 36;

//   ws.addRow([]);

//   const hRow2 = buildHeaderRow(ws);

//   if (multiBranch.length) {
//     multiBranch.forEach((emp, idx) => {
//       const row = buildDataRow(ws, emp, idx);
//       // Override background to purple tint for multi-branch
//      if (
//   ![
//     'terminated',
//     'resigned',
//     'suspended'
//   ].includes(
//     emp.employmentStatus
//   )
// ) {
//         row.eachCell({ includeEmpty: true }, cell => {
//           cell.fill = fill(idx % 2 === 0 ? 'F3E8FF' : 'E8D5FF');
//         });
//       }
//     });
//     buildTotalsRow(ws, multiBranch);
//   } else {
//     const empty = ws.addRow(['No multi-branch employees in this report']);
//     empty.getCell(1).font      = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
//     empty.getCell(1).fill      = fill(GREY);
//     empty.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   }

//   /* ══════════════════════════════════
//      LEGEND
//   ══════════════════════════════════ */
//   ws.addRow([]);
//   const legNum  = ws.rowCount + 1;
//   ws.mergeCells(legNum, 1, legNum, COL);
//   const legCell     = ws.getCell(legNum, 1);
//   legCell.value     = '🌿 Purple = Multi-Branch (counted ONCE)  |  Grey italic = Resigned/Terminated  |  Amber = Suspended  |  Orange cell = ≥3 absent days  |  Yellow = Excessive lateness or break deductions  | Green = Employee had no invalid attendance records during the whole period';
//   legCell.font      = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
//   ws.getRow(legNum).height = 16;

//   ws.addRow([]);

// const tzRow = ws.addRow([
//   `Report Timezone: ${TZ}`
// ]);

// ws.mergeCells(
//   tzRow.number,
//   1,
//   tzRow.number,
//   COL
// );

// tzRow.getCell(1).font = {
//   italic: true,
//   size: 8.5,
//   color: { argb: 'FF666666' },
//   name: 'Arial',
// };
// };


// excel/company/sheets/companyEmployeesSheet.js
//
// ✅ TWO TABLES: Single-Branch + Multi-Branch (separate — no double-counting)
// ✅ Merged "Attendance Issues" column (Late / Early / Transit as text)
// ✅ Merged "Deductions" column (Absence / Late / Early / Transit / Break as text)
// ✅ Period Activity column (Joined/Left during period)
// ✅ Conditional formatting throughout
// ✅ Sorted: active → suspended → resigned → terminated, then by name
//
// COLUMN MAP (27 total):
//   1   #
//   2   Name
//   3   Email
//   4   Department(s)
//   5   Branch(es)
//   6   Work Timezone
//   7   Emp. Status
//   8   Period Activity
//   ── Attendance (9–17) ──
//   9   Working Days
//   10  Absent
//   11  Paid Leave
//   12  Unpaid Leave
//   13  Attendance Issues   ← Late / Early / Transit merged
//   14  Break Time (min)
//   15  Break Ded. (min)
//   16  OT Arrival (min)
//   17  Late Dep. (min)
//   ── Payroll (18–22) ──
//   18  Base Salary
//   19  Deductions          ← all deductions merged
//   20  Total Ded.
//   21  Overtime
//   22  Bonus
//   23  Net Salary
//   24  Payroll Status
//   ── Info (25–27) ──
//   25  Holiday Days
//   26  Remote Days
//   27  Onsite Days

const {
  NAVY, BLUE, YELLOW, GREY, WHITE, AMBER,
  PAYROLL_FILL, PAYROLL_LBL,
} = require('../../shared/constants');

const {
  fill,
  hairBorder,
  thinBorder,
  center,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtMin,
  fmtDate,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
  applyAutoFilter,
} = require('../../shared/worksheetHelpers');

/* ─────────────────────────────────────────────
   PERIOD ACTIVITY
   Shows whether the employee joined or left
   during the report period.
───────────────────────────────────────────── */
// function getPeriodActivity(emp, report) {
//   const period = report.period || {};

//   const reportStart = period.month
//     ? new Date(Date.UTC(period.year, period.month - 1, 1))
//     : new Date(Date.UTC(period.year, 0, 1));

//   const reportEnd = period.month
//     ? new Date(Date.UTC(period.year, period.month, 0, 23, 59, 59))
//     : new Date(Date.UTC(period.year, 11, 31, 23, 59, 59));

//   const history = emp.employmentHistory || [];
//   if (!history.length) return 'Full Period';

//   const tz = report.meta?.timezone;


//   const isYearReport =
//   !report.period?.month;

//   const joinedEvents = history
//     .filter(h =>
//       ['active', 'suspended'].includes(h.status) &&
//       h.startDate &&
//       new Date(h.startDate) >= reportStart &&
//       new Date(h.startDate) <= reportEnd
//     )
//     .sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

//   const leftEvents = history
//     .filter(h =>
//       ['terminated', 'resigned'].includes(h.status) &&
//       h.startDate &&
//       new Date(h.startDate) >= reportStart &&
//       new Date(h.startDate) <= reportEnd
//     )
//     .sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

//   const joined = joinedEvents[0] || null;
//   const left   = leftEvents[0]   || null;

//   const joinedDate = joined?.startDate ? fmtDate(joined.startDate, tz) : '';
//   const leftDate   = left?.startDate   ? fmtDate(left.startDate,   tz) : '';

//   if (joined && left) return `Joined & Left\n${leftDate}`;
//   if (joined)         return `Joined\n${joinedDate}`;
//   if (left)           return `Left\n${leftDate}`;
//   return 'Full Period';
// }

/* ─────────────────────────────────────────────
   هل حدث "الانضمام" ده فعليًا بداية تتبع WorkGuard
   لموظف قديم (migration)، مش موظف جديد فعلًا؟
───────────────────────────────────────────── */
function isWorkGuardTrackingStartEvent(emp, joinEntry) {
  if (!emp.originalEmploymentStartDate || !joinEntry?.startDate) return false;
  const entryTs   = new Date(joinEntry.startDate).getTime();
  const empStartTs = emp.employmentStartDate ? new Date(emp.employmentStartDate).getTime() : null;
  const origTs     = new Date(emp.originalEmploymentStartDate).getTime();
  // ✅ لازم يكون ده أول سجل توظيف فعلي (يطابق employmentStartDate)،
  // ومفيش فايدة من التمييز إلا لو فيه فجوة حقيقية بين التاريخين
  return empStartTs === entryTs && origTs < empStartTs;
}

// function getPeriodActivity(emp, report) {
//   const period = report.period || {};

//   const reportStart = period.month
//     ? new Date(Date.UTC(period.year, period.month - 1, 1))
//     : new Date(Date.UTC(period.year, 0, 1));

//   const reportEnd = period.month
//     ? new Date(Date.UTC(period.year, period.month, 0, 23, 59, 59))
//     : new Date(Date.UTC(period.year, 11, 31, 23, 59, 59));

//   const history = emp.employmentHistory || [];

//   const isYearReport = !period.month;
//   const tz = report.meta?.timezone;


function getPeriodActivity(emp, report) {
  const period = report.period || {};

  const reportStart = period.month
    ? new Date(Date.UTC(period.year, period.month - 1, 1))
    : new Date(Date.UTC(period.year, 0, 1));

  const reportEnd = period.month
    ? new Date(Date.UTC(period.year, period.month, 0, 23, 59, 59))
    : new Date(Date.UTC(period.year, 11, 31, 23, 59, 59));

  const history = emp.employmentHistory || [];

  const isYearReport = !period.month;
  // ✅ fallback بس — كل تاريخ فعلي هيستخدم الـ snapshot الخاص بيه لو موجود،
  // مش تايم زون التقرير. ده بيحافظ على "18 أغسطس" ثابتة بصريًا في كل تقرير
  const reportTz = report.meta?.timezone;

  if (!history.length) {
    return isYearReport ? 'Full Year' : 'Full Period';
  }

  const changes = history.filter(h => {
    if (!h.startDate) return false;
    const date = new Date(h.startDate);
    return date >= reportStart && date <= reportEnd;
  });

  const joinEvents  = changes.filter(h => ['active'].includes(h.status));
  const leaveEvents = changes.filter(h => ['terminated', 'resigned'].includes(h.status));

  const joinCount  = joinEvents.length;
  const leaveCount = leaveEvents.length;

  if (joinCount === 0 && leaveCount === 0) {
    return isYearReport ? 'Full Year' : 'Full Period';
  }

  if (joinCount >= 2 && leaveCount >= 1 && emp.currentEmploymentStatus === 'active') {
    return isYearReport ? 'Rejoined During Year' : 'Rejoined';
  }

  if (joinCount + leaveCount >= 3) {
    return 'Multiple Changes';
  }

  const firstJoin  = joinEvents.sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];
  const firstLeave = leaveEvents.sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];

  // // ✅ التمييز الجديد — لو الحدث ده فعليًا بداية تتبع WorkGuard لموظف قديم
  // const isMigration = firstJoin && isWorkGuardTrackingStartEvent(emp, firstJoin);
  // const joinLabel    = isMigration ? 'WorkGuard Started' : 'Joined';
  // const joinNote     = isMigration
  //   ? ` (hired ${fmtDate(emp.originalEmploymentStartDate, tz)})`
  //   : '';

  // if (joinCount >= 1 && leaveCount >= 1) {
  //   if (isYearReport) {
  //     return isMigration ? 'WorkGuard Started & Left During Year' : 'Joined & Left During Year';
  //   }
  //   return `${joinLabel} ${fmtDate(firstJoin.startDate, tz)}${joinNote}\nLeft ${fmtDate(firstLeave.startDate, tz)}`;
  // }

  // if (joinCount >= 1) {
  //   if (isYearReport) {
  //     return isMigration ? 'WorkGuard Started During Year' : 'Joined During Year';
  //   }
  //   return `${joinLabel}\n${fmtDate(firstJoin.startDate, tz)}${joinNote}`;
  // }

  // if (leaveCount >= 1) {
  //   if (isYearReport) return 'Left During Year';
  //   return `Left\n${fmtDate(firstLeave.startDate, tz)}`;
  // }

// ✅ كل تاريخ بالـ snapshot الخاص بسجله — مش تايم زون التقرير
  const firstJoinTz  = firstJoin?.startTimezoneSnapshot  || emp.workTimezone || reportTz;
  const firstLeaveTz = firstLeave?.startTimezoneSnapshot || emp.workTimezone || reportTz;
  const hireTz        = emp.employmentHistory?.[0]?.startTimezoneSnapshot || emp.workTimezone || reportTz;

  // ✅ التمييز الجديد — لو الحدث ده فعليًا بداية تتبع WorkGuard لموظف قديم
  const isMigration = firstJoin && isWorkGuardTrackingStartEvent(emp, firstJoin);
  const joinLabel    = isMigration ? 'WorkGuard Started' : 'Joined';
  const joinNote     = isMigration
    ? ` (hired ${fmtDate(emp.originalEmploymentStartDate, hireTz)})`
    : '';

  if (joinCount >= 1 && leaveCount >= 1) {
    if (isYearReport) {
      return isMigration ? 'WorkGuard Started & Left During Year' : 'Joined & Left During Year';
    }
    // return `${joinLabel} ${fmtDate(firstJoin.startDate, firstJoinTz)}${joinNote}\nLeft ${fmtDate(firstLeave.startDate, firstLeaveTz)}`;
    return `${joinLabel} ${fmtDate(firstJoin.startDate, firstJoinTz)} (${firstJoinTz})${joinNote}\nLeft ${fmtDate(firstLeave.startDate, firstLeaveTz)} (${firstLeaveTz})`;
  }

  if (joinCount >= 1) {
    if (isYearReport) {
      return isMigration ? 'WorkGuard Started During Year' : 'Joined During Year';
    }
    // return `${joinLabel}\n${fmtDate(firstJoin.startDate, firstJoinTz)}${joinNote}`;
    return `${joinLabel}\n${fmtDate(firstJoin.startDate, firstJoinTz)} (${firstJoinTz})${joinNote}`;
  }

  if (leaveCount >= 1) {
    if (isYearReport) return 'Left During Year';
return `Left\n${fmtDate(firstLeave.startDate, firstLeaveTz)} (${firstLeaveTz})`;
    // return `Left\n${fmtDate(firstLeave.startDate, firstLeaveTz)}`;
  }

  return isYearReport ? 'Full Year' : 'Full Period';
}
// function getPeriodActivity(emp, report) {
//   const period = report.period || {};

//   const reportStart = period.month
//     ? new Date(Date.UTC(period.year, period.month - 1, 1))
//     : new Date(Date.UTC(period.year, 0, 1));

//   const reportEnd = period.month
//     ? new Date(Date.UTC(period.year, period.month, 0, 23, 59, 59))
//     : new Date(Date.UTC(period.year, 11, 31, 23, 59, 59));

//   const history = emp.employmentHistory || [];

//   const isYearReport = !period.month;
//   const tz = report.meta?.timezone;

//   if (!history.length) {
//     return isYearReport
//       ? 'Full Year'
//       : 'Full Period';
//   }

//   const changes = history.filter(h => {
//     if (!h.startDate) return false;

//     const date = new Date(h.startDate);

//     return (
//       date >= reportStart &&
//       date <= reportEnd
//     );
//   });

//   const joinEvents = changes.filter(h =>
//     ['active'].includes(h.status)
//   );

//   const leaveEvents = changes.filter(h =>
//     ['terminated', 'resigned'].includes(h.status)
//   );

//   const joinCount = joinEvents.length;
//   const leaveCount = leaveEvents.length;

//   // No changes during period
//   if (joinCount === 0 && leaveCount === 0) {
//     return isYearReport
//       ? 'Full Year'
//       : 'Full Period';
//   }

//   // Rejoined and currently active
//   if (
//     joinCount >= 2 &&
//     leaveCount >= 1 &&
//     emp.currentEmploymentStatus === 'active'
//   ) {
//     return isYearReport
//       ? 'Rejoined During Year'
//       : 'Rejoined';
//   }

//   // Too many status changes
//   if (joinCount + leaveCount >= 3) {
//     return 'Multiple Changes';
//   }

//   const firstJoin = joinEvents
//     .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];

//   const firstLeave = leaveEvents
//     .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];

//   // Joined & Left
//   if (joinCount >= 1 && leaveCount >= 1) {
//     if (isYearReport) {
//       return 'Joined & Left During Year';
//     }

//     return `Joined ${fmtDate(firstJoin.startDate, tz)}
// Left ${fmtDate(firstLeave.startDate, tz)}`;
//   }

//   // Joined only
//   if (joinCount >= 1) {
//     if (isYearReport) {
//       return 'Joined During Year';
//     }

//     return `Joined\n${fmtDate(firstJoin.startDate, tz)}`;
//   }

//   // Left only
//   if (leaveCount >= 1) {
//     if (isYearReport) {
//       return 'Left During Year';
//     }

//     return `Left\n${fmtDate(firstLeave.startDate, tz)}`;
//   }

//   return isYearReport
//     ? 'Full Year'
//     : 'Full Period';
// }
/* ─────────────────────────────────────────────
   ATTENDANCE ISSUES TEXT
   Returns multi-line string or '—'
───────────────────────────────────────────── */
function buildAttendanceIssues(met) {
  const lines = [];
  if ((met.totalLateMinutes             ?? 0) > 0) lines.push(`Late: ${fmtMin(met.totalLateMinutes)}`);
  if ((met.totalEarlyLeaveMinutes       ?? 0) > 0) lines.push(`Early: ${fmtMin(met.totalEarlyLeaveMinutes)}`);
  if ((met.totalTransitDeductionMinutes ?? 0) > 0) lines.push(`Transit: ${fmtMin(met.totalTransitDeductionMinutes)}`);
  return lines.length ? lines.join('\n') : '—';
}

/* ─────────────────────────────────────────────
   DEDUCTIONS TEXT
   Returns multi-line string or '—'
───────────────────────────────────────────── */
function buildDeductionsText(ded) {
  const lines = [];
  if ((ded.absence    ?? 0) > 0) lines.push(`Absence: ${fmtNum(ded.absence)}`);
  if ((ded.late       ?? 0) > 0) lines.push(`Late: ${fmtNum(ded.late)}`);
  if ((ded.earlyLeave ?? 0) > 0) lines.push(`Early: ${fmtNum(ded.earlyLeave)}`);
  if ((ded.transit    ?? 0) > 0) lines.push(`Transit: ${fmtNum(ded.transit)}`);
  if ((ded.gap        ?? 0) > 0) lines.push(`Break: ${fmtNum(ded.gap)}`);
  if ((ded.notEmployed ?? 0) > 0) lines.push(`Not Employed: ${fmtNum(ded.notEmployed)}`);
  return lines.length ? lines.join('\n') : '—';
}

/* ─────────────────────────────────────────────
   ROW BACKGROUND
───────────────────────────────────────────── */
function rowBg(emp, idx) {
  if (['terminated', 'resigned'].includes(emp.employmentStatus)) return 'EAEAEA';
  if (emp.employmentStatus === 'suspended') return AMBER;
  return idx % 2 === 0 ? WHITE : GREY;
}

/* ─────────────────────────────────────────────
   HEADERS & WIDTHS  (27 columns)
───────────────────────────────────────────── */
const HEADERS = [
  // identity
  '#', 'Name', 'Email', 'Department(s)', 'Branch(es)', 'Work\nTimezone', 'Emp.\nStatus', 'Period\nActivity',
  
  // attendance
  'Working\nDays', 'Absent', 'Paid\nLeave', 'Unpaid\nLeave',
  'Attendance\nIssues',
  'Break\nTime\n(min)', 'Break\nDed.\n(min)',
  'OT\nArrival\n(min)', 'Late\nDep.\n(min)',
  // payroll
  'Base\nSalary',
  'Deductions',
  'Total\nDed.', 'Overtime', 'Bonus', 'Net\nSalary',
  'Payroll\nStatus',
  // info
  'Holiday\nDays', 'Remote\nDays', 'Onsite\nDays', 'Original\nHire\nDate',
];

const COL_WIDTHS = [
  5,  // 1  #
  26, // 2  Name
  26, // 3  Email
  20, // 4  Department(s)
  26, // 5  Branch(es)
  14, // 6  Work Timezone
  14, // 7  Emp. Status
  18, // 8  Period Activity
  // attendance
  12, // 9  Working Days
  10, // 10 Absent
  11, // 11 Paid Leave
  12, // 12 Unpaid Leave
  28, // 13 Attendance Issues (merged text)
  14, // 14 Break Time
  13, // 15 Break Ded.
  12, // 16 OT Arrival
  13, // 17 Late Dep.
  // payroll
  14, // 18 Base Salary
  32, // 19 Deductions (merged text)
  13, // 20 Total Ded.
  12, // 21 Overtime
  10, // 22 Bonus
  14, // 23 Net Salary
  16, // 24 Payroll Status
  // info
  11, // 25 Holiday Days
  11, // 26 Remote Days
  11, // 27 Onsite Days
  16, // 28 Original Hire Date
];

const COL = HEADERS.length; // 27

// Currency columns (1-based): Base Salary, Total Ded., OT, Bonus, Net Salary
const CURRENCY_COLS = [18, 20, 21, 22, 23];

/* ─────────────────────────────────────────────
   BUILD DATA ROW
───────────────────────────────────────────── */

function buildDataRow(ws, emp, idx, report) {
  const TZ = report.meta?.timezone || 'UTC';
  const met = emp.metrics    || {};
  const pay = emp.payroll    || {};
  const ded = pay.deductions || {};

  const branches    = (emp.branches    || []).map(b => b.name).join(' | ');
  const departments = (emp.departments || []).map(d => d.name).join(', ');

  const activity         = getPeriodActivity(emp, report);
  const attendanceIssues = buildAttendanceIssues(met);
  const deductionsText   = buildDeductionsText(ded);

  const row = ws.addRow([
    idx + 1,
    emp.name  || '',
    emp.email || '',
    departments,
    branches,
    emp.workTimezone || '',
    emp.employmentStatusLabel || emp.employmentStatus || '',
    activity,
    // attendance
    met.workingDays           ?? 0,   // 9
    met.absentDays            ?? 0,   // 10
    met.paidLeaveDays         ?? 0,   // 11
    met.unpaidLeaveDays       ?? 0,   // 12
    attendanceIssues,                  // 13
    met.totalGapMinutes       ?? 0,   // 14
    met.totalGapDeductionMinutes ?? 0, // 15
    met.totalEarlyArrivalMinutes ?? 0, // 16
    met.totalLateDepartureMinutes ?? 0,// 17
    // payroll
    pay.baseSalary            ?? 0,   // 18
    deductionsText,                    // 19
    ded.total                 ?? 0,   // 20
    pay.overtime?.total       ?? 0,   // 21
    pay.bonus?.total          ?? 0,   // 22
    pay.netSalary             ?? 0,   // 23
    PAYROLL_LBL[emp.payrollStatus] || emp.payrollStatus || '—', // 24
    // info
    met.holidayDays           ?? 0,   // 25
    met.remoteWorkDays        ?? 0,   // 26
    met.onsiteWorkDays        ?? 0,   // 27
    // emp.originalEmploymentStartDate
    //   ? fmtDate(emp.originalEmploymentStartDate, emp.employmentHistory?.[0]?.startTimezoneSnapshot || TZ)
    //   : '—',                           // 28

   // ✅ الـ snapshot الثابت وقت التسجيل — لا التقرير ولا الموظف الحالي بيغيّروا
    // التاريخ ده لاحقًا، عشان يفضل مطابق تمامًا لما دخله HR فعليًا
    // emp.originalEmploymentStartDate
    //   ? fmtDate(emp.originalEmploymentStartDate, emp.employmentHistory?.[0]?.startTimezoneSnapshot || emp.workTimezone || TZ)
    //   : '—',                           // 28
emp.originalEmploymentStartDate
  ? `${fmtDate(
      emp.originalEmploymentStartDate,
      emp.employmentHistory?.[0]?.startTimezoneSnapshot ||
        emp.workTimezone ||
        TZ
    )} (${
      emp.employmentHistory?.[0]?.startTimezoneSnapshot ||
      emp.workTimezone ||
      TZ
    })`
  : '—',
  ]);

  // Base height — taller rows for multi-line cells
  const issueLines = attendanceIssues === '—' ? 1 : attendanceIssues.split('\n').length;
  const dedLines   = deductionsText   === '—' ? 1 : deductionsText.split('\n').length;
  row.height = Math.max(20, Math.max(issueLines, dedLines) * 14 + 6);

  const bg = rowBg(emp, idx);
  row.eachCell({ includeEmpty: true }, cell => {
    cell.fill      = fill(bg);
    cell.font      = { size: 8.5, name: 'Arial' };
    cell.alignment = center();
    cell.border    = hairBorder();
  });

  // Text columns: left-align + wrap
  [2, 3, 4, 5, 6, 8, 13, 19].forEach(c => {
    row.getCell(c).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  });

  // Italic grey for terminated/resigned
  if (['terminated', 'resigned'].includes(emp.employmentStatus)) {
    row.getCell(2).font = { italic: true, size: 8.5, color: { argb: 'FF888888' }, name: 'Arial' };
  }

  // Absent ≥ 3 → orange
  if ((met.absentDays ?? 0) >= 3) {
    row.getCell(10).fill = fill('FCE4D6');
    row.getCell(10).font = { bold: true, size: 8.5, name: 'Arial' };
  }

  // Late > 120 min → yellow highlight on Attendance Issues cell
  if ((met.totalLateMinutes ?? 0) > 120) {
    row.getCell(13).fill = fill('FFF2CC');
  }

  // Break deduction exists → yellow
  if ((met.totalGapDeductionMinutes ?? 0) > 0) {
    row.getCell(15).fill = fill('FFF2CC');
  }

  // No payroll → italic grey all cells
  if (emp.payrollStatus === 'not_generated') {
    row.eachCell(cell => {
      cell.font = { ...cell.font, italic: true, color: { argb: 'FF777777' } };
    });
  }

  // Currency formatting
  CURRENCY_COLS.forEach(c => { row.getCell(c).numFmt = '#,##0.00'; });

  // Payroll status cell coloring (col 24)
  const statusColor = PAYROLL_FILL[emp.payrollStatus] || WHITE;
  const statusArgb  = statusColor.startsWith('FF') ? statusColor : `FF${statusColor}`;
  row.getCell(24).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusArgb } };
  row.getCell(24).font = { bold: true, size: 8.5, name: 'Arial' };

  return row;
}

/* ─────────────────────────────────────────────
   TOTALS ROW
───────────────────────────────────────────── */
function buildTotalsRow(ws, employees) {
  const sum    = key => employees.reduce((s, e) => s + (e.metrics?.[key]             ?? 0), 0);
  const paySum = key => employees.reduce((s, e) => s + (e.payroll?.[key]             ?? 0), 0);
  const dedSum = key => employees.reduce((s, e) => s + (e.payroll?.deductions?.[key] ?? 0), 0);
  const otSum  = ()  => employees.reduce((s, e) => s + (e.payroll?.overtime?.total   ?? 0), 0);
  const bonSum = ()  => employees.reduce((s, e) => s + (e.payroll?.bonus?.total      ?? 0), 0);

  // Totals for the merged "Attendance Issues" summary
  const totalLate     = sum('totalLateMinutes');
  const totalEarly    = sum('totalEarlyLeaveMinutes');
  const totalTransit  = sum('totalTransitDeductionMinutes');
  const issueLines    = [];
  if (totalLate    > 0) issueLines.push(`Late: ${fmtMin(totalLate)}`);
  if (totalEarly   > 0) issueLines.push(`Early: ${fmtMin(totalEarly)}`);
  if (totalTransit > 0) issueLines.push(`Transit: ${fmtMin(totalTransit)}`);
  const totalIssues   = issueLines.length ? issueLines.join('\n') : '—';

  // Totals for the merged "Deductions" summary
  const tAbsence  = dedSum('absence');
  const tLate     = dedSum('late');
  const tEarly    = dedSum('earlyLeave');
  const tTransit  = dedSum('transit');
  const tGap      = dedSum('gap');
  const tNotEmployed = dedSum('notEmployed');
  const dedLines  = [];
  if (tAbsence > 0) dedLines.push(`Absence: ${fmtNum(tAbsence)}`);
  if (tLate    > 0) dedLines.push(`Late: ${fmtNum(tLate)}`);
  if (tEarly   > 0) dedLines.push(`Early: ${fmtNum(tEarly)}`);
  if (tTransit > 0) dedLines.push(`Transit: ${fmtNum(tTransit)}`);
  if (tGap     > 0) dedLines.push(`Break: ${fmtNum(tGap)}`);
  if (tNotEmployed > 0) dedLines.push(`Not Employed: ${fmtNum(tNotEmployed)}`);
  const totalDedText = dedLines.length ? dedLines.join('\n') : '—';

  ws.addRow([]);

  const tRow = ws.addRow([
    '', 'TOTALS', '', '', '', '', '', '',
    fmtNum(sum('workingDays'),           0),  // 9
    fmtNum(sum('absentDays'),            0),  // 10
    fmtNum(sum('paidLeaveDays'),         0),  // 11
    fmtNum(sum('unpaidLeaveDays'),       0),  // 12
    totalIssues,                               // 13
    fmtMin(sum('totalGapMinutes')),            // 14
    fmtMin(sum('totalGapDeductionMinutes')),   // 15
    fmtMin(sum('totalEarlyArrivalMinutes')),   // 16
    fmtMin(sum('totalLateDepartureMinutes')),  // 17
    fmtNum(paySum('baseSalary')),              // 18
    totalDedText,                              // 19
    fmtNum(dedSum('total')),                   // 20
    fmtNum(otSum()),                           // 21
    fmtNum(bonSum()),                          // 22
    fmtNum(paySum('netSalary')),               // 23
    '',                                        // 24 payroll status
    fmtNum(sum('holidayDays'),           0),  // 25
    fmtNum(sum('remoteWorkDays'),        0),  // 26
    fmtNum(sum('onsiteWorkDays'),        0),  // 27
    '',                                        // 28 — Original Hire Date (فارغة في صف الإجمالي)
  ]);

  const issLines = totalIssues === '—' ? 1 : totalIssues.split('\n').length;
  const ddLines  = totalDedText === '—' ? 1 : totalDedText.split('\n').length;
  tRow.height    = Math.max(24, Math.max(issLines, ddLines) * 14 + 8);

  tRow.eachCell({ includeEmpty: true }, cell => {
    cell.fill      = fill(YELLOW);
    cell.font      = { bold: true, size: 9.5, name: 'Arial' };
    cell.border    = thinBorder();
    cell.alignment = center();
  });

  tRow.getCell(2).alignment  = { horizontal: 'left', vertical: 'middle', indent: 1 };
  tRow.getCell(13).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  tRow.getCell(19).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

  CURRENCY_COLS.forEach(c => { tRow.getCell(c).numFmt = '#,##0.00'; });

  return tRow;
}

/* ─────────────────────────────────────────────
   HEADER ROW
───────────────────────────────────────────── */
function buildHeaderRow(ws) {
  const hRow = ws.addRow(HEADERS);
  hRow.height = 56;
  hRow.eachCell({ includeEmpty: true }, cell => {
    cell.fill      = fill(NAVY);
    cell.font      = { bold: true, size: 8.5, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border    = thinBorder();
  });

  // Attendance columns (9–17) → slightly lighter blue
  for (let c = 9; c <= 17; c++) hRow.getCell(c).fill = fill('2E5FA3');

  // Info columns (25–27) → grey-navy
  for (let c = 25; c <= 27; c++) hRow.getCell(c).fill = fill('5B6E8C');

  return hRow;
}

/* ─────────────────────────────────────────────
   MAIN EXPORT
───────────────────────────────────────────── */
module.exports = function buildCompanyEmployeesSheet(wb, report) {
  const ws = createSheet(wb, 'Employees');
  const TZ = report.meta?.timezone || 'UTC';

  ws.columns = COL_WIDTHS.map(w => ({ width: w }));

  const period      = report.period || {};
  const isYearReport = !period.month;






  const STATUS_ORDER = { active: 1, suspended: 2, resigned: 3, terminated: 4 };

  const allEmployees = [...(report.employees || [])]
    .sort((a, b) => {
      const sa = STATUS_ORDER[a.employmentStatus] || 99;
      const sb = STATUS_ORDER[b.employmentStatus] || 99;
      return sa !== sb ? sa - sb : a.name.localeCompare(b.name);
    });

  const singleBranch = allEmployees.filter(e => !e.isMultiBranch);
  const multiBranch  = allEmployees.filter(e => e.isMultiBranch);

  /* ── Title ── */
  const reportTitle = isYearReport
    ? `Employees — Full Year ${period.year}`
    : `Employees — ${periodLabel(report)}`;

  titleRow(ws, reportTitle, COL, NAVY, 13);

   const generatedBy =
  report.meta?.generatedBy?.name ||
  report.meta?.generatedBy?.email ||
  'System';

  const generatedAt = fmtDate(new Date(), TZ);
  const metaRow = ws.addRow([
    `Exported By: ${generatedBy}  |   Exported At: ${generatedAt}  |  Timezone: ${TZ}`,
  ]);
  ws.mergeCells(metaRow.number, 1, metaRow.number, COL);
  metaRow.height = 18;
  metaRow.getCell(1).font      = { italic: true, size: 8.5, color: { argb: 'FF666666' }, name: 'Arial' };
  metaRow.getCell(1).fill      = fill('F5F5F5');
  metaRow.getCell(1).border    = hairBorder();
  metaRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  ws.addRow([]);

  /* ══════════════════════════════════
     TABLE 1 — SINGLE BRANCH
  ══════════════════════════════════ */
  sectionRow(ws, `Single-Branch Employees (${singleBranch.length})`, COL, NAVY);

  const noteNum1 = ws.rowCount + 1;
  ws.mergeCells(noteNum1, 1, noteNum1, COL);
  const n1 = ws.getCell(noteNum1, 1);
  n1.value     = 'These employees belong to one branch only. Their payroll and attendance are counted fully in any branch-level report.';
  n1.font      = { italic: true, size: 8.5, color: { argb: 'FF1F3864' }, name: 'Arial' };
  n1.fill      = fill('EEF4FB');
  n1.border    = hairBorder();
  n1.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(noteNum1).height = 22;

  ws.addRow([]);

  const hRow1 = buildHeaderRow(ws);
  applyAutoFilter(ws, hRow1.number, COL);

  ws.views = [{
    state: 'frozen',
    ySplit: hRow1.number,
    xSplit: 2,
  }];

  if (singleBranch.length) {
    singleBranch.forEach((emp, idx) => buildDataRow(ws, emp, idx, report));
    buildTotalsRow(ws, singleBranch);
  } else {
    const empty = ws.addRow(['No single-branch employees in this report']);
    ws.mergeCells(empty.number, 1, empty.number, COL);
    empty.getCell(1).font      = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
    empty.getCell(1).fill      = fill(GREY);
    empty.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  }

  ws.addRow([]);
  ws.addRow([]);

  /* ══════════════════════════════════
     TABLE 2 — MULTI-BRANCH
  ══════════════════════════════════ */
  sectionRow(
    ws,
    `Multi-Branch Employees (${multiBranch.length}) — Counted ONCE in All Totals`,
    COL, BLUE
  );

  const noteNum2 = ws.rowCount + 1;
  ws.mergeCells(noteNum2, 1, noteNum2, COL);
  const n2 = ws.getCell(noteNum2, 1);
  n2.value     = '⚠️ These employees work across multiple branches. They are listed here for transparency, but their salaries and deductions are counted ONLY ONCE in all company totals — regardless of how many branch reports they appear in. Do not add their figures to single-branch totals to avoid double-counting.';
  n2.font      = { italic: true, size: 8.5, color: { argb: 'FF6B2D8B' }, name: 'Arial' };
  n2.fill      = fill('F3E8FF');
  n2.border    = hairBorder();
  n2.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(noteNum2).height = 36;

  ws.addRow([]);
  const hRow2 = buildHeaderRow(ws);

  if (multiBranch.length) {
    multiBranch.forEach((emp, idx) => {
      const row = buildDataRow(ws, emp, idx, report);
      // Purple tint for active/suspended multi-branch employees
      if (!['terminated', 'resigned', 'suspended'].includes(emp.employmentStatus)) {
        row.eachCell({ includeEmpty: true }, cell => {
          cell.fill = fill(idx % 2 === 0 ? 'F3E8FF' : 'E8D5FF');
        });
      }
    });
    buildTotalsRow(ws, multiBranch);
  } else {
    const empty = ws.addRow(['No multi-branch employees in this report']);
    ws.mergeCells(empty.number, 1, empty.number, COL);
    empty.getCell(1).font      = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
    empty.getCell(1).fill      = fill(GREY);
    empty.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  }

  /* ── Legend ── */
  ws.addRow([]);
  const legNum = ws.rowCount + 1;
  ws.mergeCells(legNum, 1, legNum, COL);
  const legCell     = ws.getCell(legNum, 1);
  // legCell.value     = 'Purple = Multi-Branch (counted ONCE)  |  Grey italic = Resigned / Terminated  |  Amber = Suspended  |  Orange = ≥3 absent days  |  Yellow = Late >2h or break deduction exists';

legCell.value     = 'Purple = Multi-Branch (counted ONCE)  |  Grey italic = Resigned / Terminated  |  Amber = Suspended  |  Orange = ≥3 absent days  |  Yellow = Late >2h or break deduction exists\n' +
    'ℹ️ Employment/hire dates always reflect the calendar date as originally recorded (in the employee\'s timezone at that time) — they do not shift based on the report\'s timezone.';
  legCell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
  
  legCell.font      = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
  ws.getRow(legNum).height = 16;

  ws.addRow([]);
  const tzRow = ws.addRow([`Report Timezone: ${TZ}`]);
  ws.mergeCells(tzRow.number, 1, tzRow.number, COL);
  tzRow.getCell(1).font      = { italic: true, size: 8.5, color: { argb: 'FF666666' }, name: 'Arial' };
  tzRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
};