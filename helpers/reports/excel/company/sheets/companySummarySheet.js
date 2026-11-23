// // excel/company/sheets/companySummarySheet.js
// //
// // ✅ Timezone: كل التواريخ والأوقات بـ tenant timezone (report.meta.timezone)
// // ✅ Attendance Summary: أرقام منطقية للتقرير الجماعي فقط
// //    — Weekly Off / Remote / Onsite / Expected Days مش بتتجمع هنا
// //    — الـ totals بتعكس deductions وأيام غياب وتأخير فعلية
// // ✅ Gap/Break: موجود في Payroll + Attendance

// const {
//   NAVY, BLUE, LBLUE, GREEN, RED, YELLOW, GREY, WHITE,
// } = require('../constants');

// const {
//   fill, hairBorder, thinBorder,
//   titleRow, sectionRow, kvRow,
// } = require('../styles');

// const {
//   fmtNum, fmtMin, fmtDateTime, periodLabel, scopeLabel,
// } = require('../formatters');

// module.exports = function buildCompanySummarySheet(wb, report) {
//   const ws  = wb.addWorksheet('Summary');
//   const TZ  = report.meta?.timezone || 'UTC';   // ✅ single source of truth
//   const t   = report.totals || {};
//   const m   = report.meta  || {};
//   const COL = 6;
//   const isYear = !!report.months;

//   ws.columns = [
//     { width: 32 }, { width: 22 }, { width: 4 },
//     { width: 32 }, { width: 22 }, { width: 4 },
//   ];

//   /* ══════════════════════════════════
//      TITLE
//   ══════════════════════════════════ */
//   titleRow(
//     ws,
//     `${isYear ? 'Annual' : 'Monthly'} Company Report — ${periodLabel(report)}`,
//     COL, NAVY, 14
//   );

//   const subNum  = ws.rowCount + 1;
//   ws.mergeCells(subNum, 1, subNum, COL);
//   const subCell     = ws.getCell(subNum, 1);
//   subCell.value     = scopeLabel(report);
//   subCell.font      = { italic: true, size: 10, color: { argb: 'FF555555' }, name: 'Arial' };
//   subCell.alignment = { horizontal: 'center', vertical: 'middle' };
//   ws.getRow(subNum).height = 20;

//   ws.addRow([]);

//   /* ══════════════════════════════════
//      REPORT DETAILS
//      ✅ Generated At بـ tenant TZ
//   ══════════════════════════════════ */
//   sectionRow(ws, '📋 Report Details', COL, NAVY);

//   [
//     ['Report Period',      periodLabel(report),                             'Scope',               scopeLabel(report)],
//     ['Report Timezone',    TZ,                                              'Generated At',        fmtDateTime(new Date(), TZ)],
//     ['Payroll Filter',     m.payrollApprovedOnly ? 'Approved Only' : 'All','Day Breakdown',       m.includeDays ? 'Included' : 'Not Included'],
//   ].forEach((row, i) =>
//     kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
//   );

//   ws.addRow([]);

//   /* ══════════════════════════════════
//      HEADCOUNT SNAPSHOT
//   ══════════════════════════════════ */
//   sectionRow(ws, '👥 Headcount Snapshot', COL, BLUE);

//   [
//     ['Total Matched',        fmtNum(m.totalUsersMatched   ?? 0, 0), 'Total Eligible',         fmtNum(m.totalUsersEligible  ?? 0, 0)],
//     ['Included in Report',   fmtNum(m.totalUsersIncluded  ?? 0, 0), 'Skipped (no payroll)',   fmtNum(m.totalUsersSkipped   ?? 0, 0)],
//     ['Multi-Branch Empl.',   fmtNum(m.multibranchEmployees ?? 0, 0), 'Payroll Filter',        m.payrollApprovedOnly ? 'Approved Only' : 'All'],
//   ].forEach((row, i) =>
//     kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
//   );

//   ws.addRow([]);

//   /* ══════════════════════════════════
//      PAYROLL TOTALS
//      ✅ Break Deduction مضاف
//      ✅ Expected/Actual Work Days محذوفين
//         (مش منطقيين في تقرير جماعي —
//          كل موظف عنده عدد مختلف)
//   ══════════════════════════════════ */
//   sectionRow(ws, '💰 Payroll Totals', COL, NAVY);

//   const payRows = [
//     ['Total Base Salary',   fmtNum(t.baseSalary       ?? 0), 'Total Overtime',      fmtNum(t.overtimeTotal    ?? 0)],
//     ['Total Net Salary',    fmtNum(t.netSalary        ?? 0), 'Total Bonus',         fmtNum(t.bonusTotal       ?? 0)],
//     ['Total Deductions',    fmtNum(t.totalDeductions  ?? 0), '',                    ''],
//     ['↳ Absence Ded.',      fmtNum(t.absenceDeduction ?? 0), '',                    ''],
//     ['↳ Late Ded.',         fmtNum(t.lateDeduction    ?? 0), '',                    ''],
//     ['↳ Early Leave Ded.',  fmtNum(t.earlyDeduction   ?? 0), '',                    ''],
//     ['↳ Transit Ded.',      fmtNum(t.transitDeduction ?? 0), '',                    ''],
//     ['↳ Break Ded.',        fmtNum(t.gapDeduction     ?? 0), '',                    ''],  // ✅
//   ];

//   payRows.forEach((row, i) => {
//     const r = kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY);
//     if (i === 1) {
//       // Net Salary highlight
//       [1, 2].forEach(ci => {
//         r.getCell(ci).fill = fill(YELLOW);
//         r.getCell(ci).font = { bold: true, size: 9, name: 'Arial' };
//       });
//     }
//   });

//   ws.addRow([]);

//   /* ══════════════════════════════════
//      ATTENDANCE TOTALS
//      ✅ فقط الأرقام المنطقية جماعياً:
//         - Working Days (عدد أيام الحضور الفعلية)
//         - Absent Days
//         - Paid / Unpaid Leave
//         - Holiday / Weekly Off محذوفين
//           (مش منطقيين — 3 موظفين × 8 أيام = 24 وده مش معلومة مفيدة)
//         - Remote / Onsite محذوفين لنفس السبب
//         - Late / Early / Transit / Break دي deductions = مفيدة ✅
//   ══════════════════════════════════ */
//   sectionRow(ws, '📅 Attendance Totals (Across All Employees)', COL, NAVY);

//   // Note row explaining the logic
//   const noteNum = ws.rowCount + 1;
//   ws.mergeCells(noteNum, 1, noteNum, COL);
//   const noteCell    = ws.getCell(noteNum, 1);
//   noteCell.value    = 'ℹ️ Counts reflect employee-days (e.g. 3 employees × 1 absent day each = 3 absent days). Non-working & holiday days are per-employee and not summed here.';
//   noteCell.font     = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
//   noteCell.fill     = fill('EEF4FB');
//   noteCell.border   = hairBorder();
//   noteCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
//   ws.getRow(noteNum).height = 26;

//   // ✅ فقط الأرقام اللي ليها معنى جماعي
//   [
//     ['Total Working Days',      fmtNum(t.workingDays     ?? 0, 0), 'Total Late (min)',          fmtMin(t.totalLateMinutes             ?? 0)],
//     ['Total Absent Days',       fmtNum(t.absentDays      ?? 0, 0), 'Total Early Leave (min)',   fmtMin(t.totalEarlyLeaveMinutes       ?? 0)],
//     ['Total Paid Leave Days',   fmtNum(t.paidLeaveDays   ?? 0, 0), 'Total Transit Ded. (min)',  fmtMin(t.totalTransitDeductionMinutes ?? 0)],
//     ['Total Unpaid Leave Days', fmtNum(t.unpaidLeaveDays ?? 0, 0), 'Total Break Ded. (min)',    fmtMin(t.totalGapDeductionMinutes     ?? 0)], // ✅
//     ['Total Invalid Days',      fmtNum(t.invalidDays     ?? 0, 0), 'Total Break Time (min)',    fmtMin(t.totalGapMinutes              ?? 0)], // ✅
//   ].forEach((row, i) =>
//     kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
//   );

//   ws.addRow([]);

//   /* ══════════════════════════════════
//      ATTENDANCE INSIGHTS
//      ✅ هذي مفيدة جماعياً لأنها تعد
//         عدد الموظفين/الأيام المشكلة
//   ══════════════════════════════════ */
//   sectionRow(ws, '📊 Attendance Insights', COL, BLUE);

//   [
//     ['Days With Late Arrival',      fmtNum(t.daysWithLate   ?? 0, 0), 'Days With Break Violations', fmtNum(t.daysWithBreakViolations  ?? 0, 0)],
//     ['Days With Incomplete Records',fmtNum(t.daysWithIncompleteRecords ?? 0, 0), 'Early Arrivals Total (min)', fmtMin(t.totalEarlyArrivalMinutes  ?? 0)],
//     ['Late Departures Total (min)', fmtMin(t.totalLateDepartureMinutes ?? 0),    '',                          ''],
//   ].forEach((row, i) =>
//     kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
//   );

//   ws.addRow([]);

//   /* ══════════════════════════════════
//      MULTI-BRANCH NOTE
//   ══════════════════════════════════ */
//   if ((m.multibranchEmployees ?? 0) > 0) {
//     const mbNum  = ws.rowCount + 1;
//     ws.mergeCells(mbNum, 1, mbNum, COL);
//     const mbCell  = ws.getCell(mbNum, 1);
//     mbCell.value  = `🌿 ${m.multibranchEmployees} employee(s) work across multiple branches — each is counted ONCE in all salary and deduction totals. See the Employees sheet for their full branch list.`;
//     mbCell.font   = { italic: true, size: 9, color: { argb: 'FF1F3864' }, name: 'Arial' };
//     mbCell.fill   = fill(LBLUE);
//     mbCell.border = hairBorder();
//     mbCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
//     ws.getRow(mbNum).height = 28;
//   }
// };

// excel/company/sheets/companySummarySheet.js
//
// ✅ Uses shared helpers (mirrors user report architecture)
// ✅ Branch name shown instead of ID in scope label
// ✅ Gap/Break in Payroll + Attendance
// ✅ Attendance Insights section
// ✅ Timezone from meta

const {
  NAVY, BLUE, LBLUE, YELLOW, GREY, WHITE,
} = require('../../shared/constants');

const {
  fill,
  hairBorder,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
  kvRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtMin,
  fmtDateTime,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

/* ──────────────────────────────────────────────────────────
   SCOPE LABEL
   Shows branch/dept name instead of raw ID
────────────────────────────────────────────────────────── */
function buildScopeLabel(report) {
  const parts = [];

  // Branch
  if (report.branchId && report.branchId !== 'all') {
    // Use resolved branch name if available in meta, else fallback
    const branchName =
      report.meta?.branchName ||
      report.meta?.branch?.name ||
      `Branch: ${report.branchId}`;
    parts.push(branchName);
  } else {
    parts.push('All Branches');
  }

  // Department
  if (report.deptId && report.deptId !== 'all') {
    const deptName =
      report.meta?.deptName ||
      report.meta?.department?.name ||
     'Selected Department';
    parts.push(deptName);
  } else {
    parts.push('All Departments');
  }

  return parts.join(' — ');
}

module.exports = function buildCompanySummarySheet(wb, report) {
  const ws  = createSheet(wb, 'Summary');
  const TZ  = report.meta?.timezone || 'UTC';
  const t   = report.totals || {};
  const m   = report.meta  || {};
  const COL = 6;
  const isYear = !!report.months;

  ws.columns = [
    { width: 34 }, { width: 24 }, { width: 4 },
    { width: 34 }, { width: 24 }, { width: 4 },
  ];
ws.pageSetup = {
  fitToPage: true,
  fitToWidth: 1,
  orientation: 'landscape',
};
  /* ══════════════════════════════════
     TITLE
  ══════════════════════════════════ */
  titleRow(
    ws,
    `${isYear ? 'Annual' : 'Monthly'} Company Report — ${periodLabel(report)}`,
    COL, NAVY, 14
  );

  // Subtitle — scope
  const subNum = ws.rowCount + 1;
  ws.mergeCells(subNum, 1, subNum, COL);
  const subCell     = ws.getCell(subNum, 1);
  subCell.value     = buildScopeLabel(report);
  subCell.font      = { italic: true, size: 10, color: { argb: 'FF555555' }, name: 'Arial' };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(subNum).height = 20;

  ws.addRow([]);



ws.views = [
  {
    state: 'frozen',
    ySplit: ws.rowCount,
    xSplit: 0,
  },
];


  /* ══════════════════════════════════
     REPORT DETAILS
  ══════════════════════════════════ */
  sectionRow(ws, '📋 Report Details', COL, NAVY);

//   [
//     ['Report Period',    periodLabel(report),                           'Scope',          buildScopeLabel(report)],
//     ['Report Timezone', TZ,                                            'Generated At',  fmtDateTime(
//   m.generatedAt,
//   TZ
// )],
//     ['Payroll Filter',  m.payrollApprovedOnly ? 'Approved Only' : 'All', 'Day Breakdown', m.includeDays ? 'Included' : 'Not Included'],



[
  [
    'Report Period',
    periodLabel(report),

    'Scope',
    buildScopeLabel(report),
  ],

  [
    'Report Timezone',
    TZ,

    'Generated At',
   fmtDateTime(
  m.generatedAt || new Date(),
  TZ
),
  ],

  [
    'Exported By',
    m.generatedBy?.name ||
      m.generatedBy?.email ||
      'System',

    'Payroll Filter',
    m.payrollApprovedOnly
      ? 'Approved Only'
      : 'All',
  ],



  ].forEach((row, i) =>
    kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
  );

  ws.addRow([]);


  /* ══════════════════════════════════
     HEADCOUNT SNAPSHOT
  ══════════════════════════════════ */
  sectionRow(ws, '👥 Headcount Snapshot', COL, BLUE);

//   [
//     ['Total Matched',       fmtNum(m.totalUsersMatched    ?? 0, 0), 'Total Eligible',       fmtNum(m.totalUsersEligible  ?? 0, 0)],
//     ['Included in Report',  fmtNum(m.totalUsersIncluded   ?? 0, 0), 'Skipped (no payroll)', fmtNum(m.totalUsersSkipped   ?? 0, 0)],
//     // ['Multi-Branch Empl.',  fmtNum(m.multibranchEmployees ?? 0, 0), 'Payroll Filter',       m.payrollApprovedOnly ? 'Approved Only' : 'All'],
// [
//   'Multi-Branch Empl.',
//   fmtNum(
//     m.multibranchEmployees ?? 0,
//     0
//   ),

//   '',
//   '',
// ]


[
  [
    'Unique Employees',
    fmtNum(
      m.totalUsersEligible ?? 0,
      0
    ),

    'Included Employees',
    fmtNum(
      m.totalUsersIncluded ?? 0,
      0
    ),
  ],

  [
    'Skipped (No Payroll)',
    fmtNum(
      m.totalUsersSkipped ?? 0,
      0
    ),

    'Multi-Branch Employees',
    fmtNum(
      m.multibranchEmployees ?? 0,
      0
    ),
  ],

  // [
  //   'Payroll Scope',
  //   m.payrollApprovedOnly
  //     ? 'Approved Only'
  //     : 'All',

  //   '',
  //   '',
  // ],




  ].forEach((row, i) =>
    kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
  );

  ws.addRow([]);

  /* ══════════════════════════════════
     PAYROLL TOTALS
  ══════════════════════════════════ */
  sectionRow(ws, '💰 Payroll Totals', COL, NAVY);

  const payRows = [

    ['Total Base Salary',   fmtNum(t.baseSalary       ?? 0), 'Total Overtime',  fmtNum(t.overtimeTotal    ?? 0)],
    ['Total Net Salary',    fmtNum(t.netSalary        ?? 0), 'Total Bonus',     fmtNum(t.bonusTotal       ?? 0)],

    ['Total Deductions', fmtNum(t.totalDeductions ?? 0), 'Salary Advances', fmtNum(t.advancesTotal ?? 0)],

    ['↳ Absence Ded.',      fmtNum(t.absenceDeduction ?? 0), '',                ''],
    ['↳ Late Ded.',         fmtNum(t.lateDeduction    ?? 0), '',                ''],
    ['↳ Early Leave Ded.',  fmtNum(t.earlyDeduction   ?? 0), '',                ''],
    ['↳ Transit Ded.',      fmtNum(t.transitDeduction ?? 0), '',                ''],
    ['↳ Break Ded.',        fmtNum(t.gapDeduction     ?? 0), '',                ''],
    ['↳ Not Employed Ded.', fmtNum(t.notEmployedDeduction ?? 0), '',            ''],
['Outstanding Advances (as of export)', fmtNum(report.advancesSummary?.outstandingTotal ?? 0),
 'Employees With Open Advances', fmtNum(report.advancesSummary?.employeesWithOpenAdvances ?? 0, 0)],
 
  ];

  payRows.forEach((row, i) => {
    const r = kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY);
    if (i === 1) {
      // Net Salary highlight
      [1, 2].forEach(ci => {
        r.getCell(ci).fill = fill(YELLOW);
        r.getCell(ci).font = { bold: true, size: 9, name: 'Arial' };
      });
    }
  });


  if ((t.manualAdjustmentTotal ?? 0) !== 0) {
    const adjNum = ws.rowCount + 1;
    ws.mergeCells(adjNum, 1, adjNum, COL);
    const adjCell = ws.getCell(adjNum, 1);
    adjCell.value = `✏️ Net manual adjustments applied across all employees this period: ${fmtNum(t.manualAdjustmentTotal)}. Individual amounts/reasons are shown per employee in the payroll run details.`;
    adjCell.font  = { italic: true, size: 8.5, color: { argb: 'FF7C3AED' }, name: 'Arial' };
    adjCell.fill  = fill('F3E8FF');
    adjCell.border = hairBorder();
    adjCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
    ws.getRow(adjNum).height = 22;
  }

  ws.addRow([]);

  /* ══════════════════════════════════
     ATTENDANCE TOTALS
  ══════════════════════════════════ */

 
  sectionRow(ws, '📅 Attendance Totals (Across All Employees)', COL, NAVY);

  // Info note
  const noteNum = ws.rowCount + 1;
  ws.mergeCells(noteNum, 1, noteNum, COL);
  const noteCell     = ws.getCell(noteNum, 1);
  noteCell.value     = 'ℹ️ Attendance totals reflect employee-days across included employees only.';
  noteCell.font      = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
  noteCell.fill      = fill('EEF4FB');
  noteCell.border    = hairBorder();
  noteCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(noteNum).height = 26;

  // [
    // ['Total Working Days',      fmtNum(t.workingDays     ?? 0, 0), 'Total Late (min)',         fmtMin(t.totalLateMinutes             ?? 0)],
    // ['Total Absent Days',       fmtNum(t.absentDays      ?? 0, 0), 'Total Early Leave (min)',  fmtMin(t.totalEarlyLeaveMinutes       ?? 0)],
    // ['Total Paid Leave Days',   fmtNum(t.paidLeaveDays   ?? 0, 0), 'Total Transit Ded. (min)', fmtMin(t.totalTransitDeductionMinutes ?? 0)],
    // ['Total Unpaid Leave Days', fmtNum(t.unpaidLeaveDays ?? 0, 0), 'Total Break Ded. (min)',   fmtMin(t.totalGapDeductionMinutes     ?? 0)],
    // ['Total Invalid Days',      fmtNum(t.invalidDays     ?? 0, 0), 
     
[
  [
    'Working Days',
    fmtNum(t.workingDays ?? 0, 0),

    'Absent Days',
    fmtNum(t.absentDays ?? 0, 0),
  ],

  [
    'Paid Leave Days',
    fmtNum(t.paidLeaveDays ?? 0, 0),

    'Unpaid Leave Days',
    fmtNum(t.unpaidLeaveDays ?? 0, 0),
  ],

  [
    'Late Minutes',
    fmtMin(t.totalLateMinutes ?? 0),

    'Early Leave Minutes',
    fmtMin(t.totalEarlyLeaveMinutes ?? 0),
  ],

  [
    'Break Deduction (min)',
    fmtMin(t.totalGapDeductionMinutes ?? 0),

    'Transit Deduction (min)',
    fmtMin(t.totalTransitDeductionMinutes ?? 0),
  ],
  [
  'Remote Work Days',
  fmtNum(t.remoteWorkDays ?? 0, 0),

  '',
  '',
],
]


  //     'Total Break Time (min)',   fmtMin(t.totalGapMinutes              ?? 0)],
  // ]
  
  .forEach((row, i) =>
    kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
  );

  ws.addRow([]);

  /* ══════════════════════════════════
     ATTENDANCE INSIGHTS
  ══════════════════════════════════ */
  // sectionRow(ws, '📊 Attendance Insights', COL, BLUE);

  // [
  //   ['Days With Late Arrival',         fmtNum(t.daysWithLate                ?? 0, 0), 'Days With Break Violations',        fmtNum(t.daysWithBreakViolations  ?? 0, 0)],
  //   ['Days With Incomplete Records',   fmtNum(t.daysWithIncompleteRecords   ?? 0, 0), 'Early Arrivals Total (min)',         fmtMin(t.totalEarlyArrivalMinutes  ?? 0)],
  //   ['Days With Invalid Records',      fmtNum(t.daysWithInvalidRecords      ?? 0, 0), 'Late Departures Total (min)',        fmtMin(t.totalLateDepartureMinutes ?? 0)],
  // ].forEach((row, i) =>
  //   kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY)
  // );

  // ws.addRow([]);

  /* ══════════════════════════════════
     MULTI-BRANCH NOTE
  ══════════════════════════════════ */
  if ((m.multibranchEmployees ?? 0) > 0) {
    const mbNum  = ws.rowCount + 1;
    ws.mergeCells(mbNum, 1, mbNum, COL);
    const mbCell     = ws.getCell(mbNum, 1);
    mbCell.value     = `🌿 ${m.multibranchEmployees} employee(s) work across multiple branches — each counted ONCE in all salary and deduction totals. See Employees sheet for full details (Single-Branch and Multi-Branch tables are shown separately).`;
    mbCell.font      = { italic: true, size: 9, color: { argb: 'FF1F3864' }, name: 'Arial' };
    mbCell.fill      = fill(LBLUE);
    mbCell.border    = hairBorder();
    mbCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
    ws.getRow(mbNum).height = 30;
  }

/** 
 */
ws.addRow([]);

const footNum = ws.rowCount;

ws.mergeCells(footNum, 1, footNum, COL);

const footCell = ws.getCell(footNum, 1);

footCell.value =
  'ℹ️ All totals reflect included employees only based on the selected filters and payroll scope.';

footCell.font = {
  italic: true,
  size: 8,
  color: { argb: 'FF666666' },
};

footCell.alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
};

ws.getRow(footNum).height = 18;



};