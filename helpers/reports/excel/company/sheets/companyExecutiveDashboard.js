// excel/company/sheets/companyExecutiveDashboard.js
//
// ✅ Executive-level KPI dashboard — first sheet managers see
// ✅ Key metrics as large cards
// ✅ Top/worst performers summary
// ✅ Compliance rate, absence rate, avg late minutes

const {
  NAVY, BLUE, LBLUE, GREEN, RED, YELLOW, GREY, WHITE, AMBER,
} = require('../../shared/constants');

const {
  fill,
  hairBorder,
  thinBorder,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtMin,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

function kpiCard(ws, col, label, value, bgColor, bold = true) {
  const labelRow = ws.getRow(ws.rowCount);
  const vRow = ws.addRow([]);

  // We do it differently — write into specific cells
  const rNum = ws.rowCount + 1;

  const lblRow = ws.addRow([label]);
  ws.mergeCells(lblRow.number, col, lblRow.number, col + 1);
  lblRow.getCell(col).value     = label;
  lblRow.getCell(col).fill      = fill(bgColor);
  lblRow.getCell(col).font      = { size: 8.5, name: 'Arial', color: { argb: 'FF555555' }, italic: true };
  lblRow.getCell(col).alignment = { horizontal: 'center', vertical: 'middle' };
  lblRow.getCell(col).border    = hairBorder();
  lblRow.height = 16;

  const valRow = ws.addRow([value]);
  ws.mergeCells(valRow.number, col, valRow.number, col + 1);
  valRow.getCell(col).value     = value;
  valRow.getCell(col).fill      = fill(bgColor);
  valRow.getCell(col).font      = { bold, size: 14, name: 'Arial', color: { argb: 'FF1F3864' } };
  valRow.getCell(col).alignment = { horizontal: 'center', vertical: 'middle' };
  valRow.getCell(col).border    = thinBorder();
  valRow.height = 28;

  ws.addRow([]);
}

module.exports = function buildCompanyExecutiveDashboard(wb, report) {
  const ws  = createSheet(wb, 'Executive Dashboard');
  const TZ  = report.meta?.timezone || 'UTC';
  const t   = report.totals    || {};
  const m   = report.meta      || {};
  const r   = report.rankings  || {};
  const isYear = !!report.months;

  ws.columns = [
    { width: 4  },
    { width: 26 }, { width: 22 }, { width: 4 },
    { width: 26 }, { width: 22 }, { width: 4 },
    { width: 26 }, { width: 22 }, { width: 4 },
  ];

  /* ══════════════════════════════════
     TITLE
  ══════════════════════════════════ */
 titleRow(
  ws,
  `${isYear ? 'Annual Executive Dashboard' : 'Executive Dashboard'} — ${periodLabel(report)}`,
  10,
  NAVY,
  15
);
  ws.addRow([]);


//   sectionRow(ws, '📋 Executive Snapshot', 10, BLUE);

// const snap = ws.addRow([
//   '',
//   `Employees: ${m.totalUsersIncluded ?? 0}`,
//   '',
//   `Payroll: ${
//     m.payrollApprovedOnly
//       ? 'Approved Only'
//       : 'All'
//   }`,
//   '',
//   `Timezone: ${TZ}`,
// ]);

// snap.height = 20;

// ws.addRow([]);

  /* ══════════════════════════════════
     KPI CARDS — ROW 1: PAYROLL
  ══════════════════════════════════ */
  sectionRow(ws, '💰 Payroll Overview', 10, NAVY);
  ws.addRow([]);

  const totalEmployees = m.totalUsersIncluded ?? 0;

  // Build cards in 3-column grid layout
  function writeCardGrid(cards) {
    // cards = [{label, value, color}, ...]
    // Write in groups of 3
   for (let i = 0; i < cards.length; i += 2) {
  const slice = cards.slice(i, i + 2);
      // Label row
      const lblRowNum = ws.rowCount + 1;
      const lblRow    = ws.addRow([]);
      lblRow.height   = 16;

      // Value row
      const valRowNum = ws.rowCount + 1;
      const valRow    = ws.addRow([]);
      valRow.height   = 30;

      ws.addRow([]).height = 6;

      slice.forEach((card, ci) => {
       const colStart = ci === 0 ? 2 : 5;
        const colEnd   = colStart + 1;

        // Merge label
        ws.mergeCells(lblRowNum, colStart, lblRowNum, colEnd);
        const lc     = ws.getCell(lblRowNum, colStart);
        lc.value     = card.label;
        lc.fill      = fill(card.color || LBLUE);
        lc.font      = { size: 8.5, name: 'Arial', color: { argb: 'FF374151' }, italic: true };
        lc.alignment = { horizontal: 'center', vertical: 'middle' };
        lc.border    = hairBorder();

        // Merge value
        ws.mergeCells(valRowNum, colStart, valRowNum, colEnd);
        const vc     = ws.getCell(valRowNum, colStart);
        vc.value     = card.value;
        vc.fill      = fill(card.color || LBLUE);
        vc.font      = { bold: true, size: 13, name: 'Arial', color: { argb: 'FF1F3864' } };
        vc.alignment = { horizontal: 'center', vertical: 'middle' };
        vc.border    = thinBorder();
      });
    }
  }

  // Calculate KPIs
//   const absenceRate   = totalEmployees > 0
//     ? ((t.absentDays ?? 0) / ((t.workingDays ?? 0) + (t.absentDays ?? 0)) * 100).toFixed(1) + '%'
//     : '—';

//   const complianceRate = totalEmployees > 0
//     ? (100 - parseFloat(absenceRate)).toFixed(1) + '%'
//     : '—';

//   const avgLateMin = totalEmployees > 0
//     ? fmtMin(Math.round((t.totalLateMinutes ?? 0) / totalEmployees))
//     : '—';

  const avgNetSalary = totalEmployees > 0
    ? fmtNum((t.netSalary ?? 0) / totalEmployees)
    : '—';

  writeCardGrid([
    // { label: 'Total Base Salary',   value: fmtNum(t.baseSalary      ?? 0), color: 'DBEAFE' },
    { label: 'Total Net Salary',    value: fmtNum(t.netSalary       ?? 0), color: 'D1FAE5' },
    { label: 'Total Deductions',    value: fmtNum(t.totalDeductions ?? 0), color: 'FEE2E2' },
    { label: 'Total Overtime',      value: fmtNum(t.overtimeTotal   ?? 0), color: 'FEF3C7' },
    { label: 'Total Bonus',         value: fmtNum(t.bonusTotal      ?? 0), color: 'FEF3C7' },
    // { label: 'Avg Net Salary / Emp',value: avgNetSalary,                   color: 'EDE9FE' },

    { label: 'Total Allowances', value: fmtNum(t.allowancesTotal ?? 0), color: 'DBEAFE' },

//  السلف
  { label: 'Salary Advances (Deducted)',
    value: fmtNum(t.advancesTotal ?? 0),
    color: 'E0E7FF' },
  { label: 'Outstanding Advances (as of export)',
    value: fmtNum(report.advancesSummary?.outstandingTotal ?? 0),
    color: 'FFEDD5' },
    
  ]);

  ws.addRow([]);

  /* ══════════════════════════════════
     KPI CARDS — ROW 2: HEADCOUNT & ATTENDANCE
  ══════════════════════════════════ */
  sectionRow(ws, '👥 Headcount & Attendance', 10, BLUE);
  ws.addRow([]);

  
// writeCardGrid([
//   {
//     label: 'Employees Included',
//     value: fmtNum(totalEmployees, 0),
//     color: 'DBEAFE',
//   },
//   {
//     label: 'Employees Skipped',
//     value: fmtNum(m.totalUsersSkipped ?? 0, 0),
//     color: 'FEE2E2',
//   },
//   {
//     label: 'Multi-Branch Employees',
//     value: fmtNum(m.multibranchEmployees ?? 0, 0),
//     color: 'EDE9FE',
//   },

//   {
//     label: 'Total Absent Days',
//     value: fmtNum(t.absentDays ?? 0, 0),
//     color: 'FEE2E2',
//   },
//   {
//     label: 'Total Invalid Days',
//     value: fmtNum(t.invalidDays ?? 0, 0),
//     color: 'FEF3C7',
//   },
//   {
//     label: 'Payroll Mode',
//     value: m.payrollApprovedOnly
//       ? 'Approved Only'
//       : 'All Payrolls',
//     color: 'D1FAE5',
//   },
// ]);

//   writeCardGrid([
//     { label: 'Break Violations',    value: fmtNum(t.daysWithBreakViolations  ?? 0, 0), color: 'FEF3C7' },
//     { label: 'Days w/ Incomplete',  value: fmtNum(t.daysWithIncompleteRecords ?? 0, 0), color: 'FEF3C7' },
//     { label: 'Total Break Ded.',    value: fmtMin(t.totalGapDeductionMinutes  ?? 0),    color: 'FEE2E2' },
//   ]);
writeCardGrid([
  {
    label: 'Employees Included',
    value: fmtNum(totalEmployees, 0),
    color: 'DBEAFE',
  },
  {
    label: 'Employees Skipped',
    value: fmtNum(m.totalUsersSkipped ?? 0, 0),
    color: 'FEE2E2',
  },
  {
    label: 'Multi-Branch Employees',
    value: fmtNum(m.multibranchEmployees ?? 0, 0),
    color: 'EDE9FE',
  },

  {
  label: 'Employees With Open Advances',
  value: fmtNum(report.advancesSummary?.employeesWithOpenAdvances ?? 0, 0),
  color: 'FFEDD5',
},

//   {
//   label: 'Payroll Mode',
//   value: m.payrollApprovedOnly
//     ? 'Approved'
//     : 'All',
//   color: 'DBEAFE',
// },


]);
  ws.addRow([]);

  /* ══════════════════════════════════
     TOP PERFORMERS
  ══════════════════════════════════ */
//   sectionRow(ws, '🏆 Key Rankings', 10, NAVY);
//   ws.addRow([]);

//   function writeMiniRanking(label, items, valueKey, formatter) {
//     if (!items?.length) return;

//     const titleRowObj = ws.addRow([`  ${label}`]);
//     ws.mergeCells(titleRowObj.number, 2, titleRowObj.number, 9);
//     titleRowObj.getCell(2).value     = label;
//     titleRowObj.getCell(2).fill      = fill(LBLUE);
//     titleRowObj.getCell(2).font      = { bold: true, size: 9, name: 'Arial', color: { argb: 'FF1F3864' } };
//     titleRowObj.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//     titleRowObj.getCell(2).border    = hairBorder();
//     titleRowObj.height = 18;

//     items.slice(0, 3).forEach((item, idx) => {
//       const medals = ['🥇', '🥈', '🥉'];
//       const dataRow = ws.addRow([]);
//       dataRow.height = 16;

//       const nameCell = ws.getCell(dataRow.number, 2);
//       nameCell.value     = `${medals[idx]} ${item.name || ''}`;
//       nameCell.fill      = fill(idx % 2 === 0 ? WHITE : GREY);
//       nameCell.font      = { size: 9, name: 'Arial' };
//       nameCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//       nameCell.border    = hairBorder();
//       ws.mergeCells(dataRow.number, 2, dataRow.number, 6);

//       const valCell = ws.getCell(dataRow.number, 7);
//       valCell.value     = formatter ? formatter(item[valueKey]) : item[valueKey];
//       valCell.fill      = fill(idx % 2 === 0 ? WHITE : GREY);
//       valCell.font      = { bold: true, size: 9, name: 'Arial' };
//       valCell.alignment = { horizontal: 'center', vertical: 'middle' };
//       valCell.border    = hairBorder();
//       ws.mergeCells(dataRow.number, 7, dataRow.number, 9);
//     });

//     ws.addRow([]);
//   }

// //   writeMiniRanking('⭐ Most Committed',    r.topCommitted, 'score',            v => `Score: ${v}`);
//   writeMiniRanking('⏱️ Top Overtime',      r.topOvertime,  'overtimeTotal',    v => fmtNum(v));
//   writeMiniRanking('🎁 Top Bonus',         r.topBonus,     'bonusTotal',       v => fmtNum(v));

//   writeMiniRanking(
//   '💰 Highest Net Salary',
//   r.topNetSalary,
//   'netSalary',
//   v => fmtNum(v)
// );

// writeMiniRanking(
//   '➖ Highest Deductions',
//   r.topDeductions,
//   'deductions',
//   v => fmtNum(v)
// );


// //   writeMiniRanking('🕐 Most Late',         r.topLate,      'totalLateMinutes', v => fmtMin(v));
//   writeMiniRanking('❌ Most Absent',       r.topAbsent,    'absentDays',       v => `${v} days`);

//   ws.addRow([]);

  /* ══════════════════════════════════
     DEDUCTION BREAKDOWN BAR
  ══════════════════════════════════ */
 
  const dedItems = [
    { label: 'Absence',    value: t.absenceDeduction ?? 0, color: 'FEE2E2' },
    { label: 'Late',       value: t.lateDeduction    ?? 0, color: 'FEF3C7' },
    { label: 'Early Leave',value: t.earlyDeduction   ?? 0, color: 'FEF3C7' },
    { label: 'Transit',    value: t.transitDeduction ?? 0, color: 'DBEAFE' },
    { label: 'Break',      value: t.gapDeduction     ?? 0, color: 'EDE9FE' },
    { label: 'Not Employed', value: t.notEmployedDeduction ?? 0, color: 'F3F4F6' },
  ];

  const totalDed = dedItems.reduce((s, d) => s + d.value, 0);
  
 if (totalDed > 0) {
  sectionRow(ws, '📊 Deduction Breakdown', 10, BLUE);
  ws.addRow([]);


  dedItems.forEach((item, i) => {
    const pct = totalDed > 0 ? ((item.value / totalDed) * 100).toFixed(1) + '%' : '0%';
    const row = ws.addRow([]);
    row.height = 18;

    const lc = ws.getCell(row.number, 2);
    lc.value     = item.label;
    lc.fill      = fill(item.color);
    lc.font      = { size: 9, name: 'Arial', bold: true };
    lc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    lc.border    = hairBorder();
    ws.mergeCells(row.number, 2, row.number, 4);

    const vc = ws.getCell(row.number, 5);
    vc.value     = fmtNum(item.value);
    vc.fill      = fill(item.color);
    vc.font      = { size: 9, name: 'Arial' };
    vc.alignment = { horizontal: 'right', vertical: 'middle' };
    vc.border    = hairBorder();
    ws.mergeCells(row.number, 5, row.number, 7);

    const pc = ws.getCell(row.number, 8);
    pc.value     = pct;
    pc.fill      = fill(item.color);
    pc.font      = { size: 9, name: 'Arial', italic: true };
    pc.alignment = { horizontal: 'center', vertical: 'middle' };
    pc.border    = hairBorder();
    ws.mergeCells(row.number, 8, row.number, 9);
  });

  // Total deduction row
  ws.addRow([]);
  const totRow = ws.addRow([]);
  totRow.height = 20;
  const tc = ws.getCell(totRow.number, 2);
  tc.value     = 'TOTAL DEDUCTIONS';
  tc.fill      = fill(RED);
  tc.font      = { bold: true, size: 10, name: 'Arial', color: { argb: 'FFFFFFFF' } };
  tc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  tc.border    = thinBorder();
  ws.mergeCells(totRow.number, 2, totRow.number, 4);

  const tv = ws.getCell(totRow.number, 5);
  tv.value     = fmtNum(totalDed);
  tv.fill      = fill(RED);
  tv.font      = { bold: true, size: 10, name: 'Arial', color: { argb: 'FFFFFFFF' } };
  tv.alignment = { horizontal: 'right', vertical: 'middle' };
  tv.border    = thinBorder();
  ws.mergeCells(totRow.number, 5, totRow.number, 9);
}
};