// excel/user/sheets/allowancesSheet.js
// شيت تفاصيل البدلات للموظف — بيتعمل بس لو فيه بدلات فعلاً في الـ payroll run.
// المصدر: payrollRun.allowances.breakdown (snapshot محفوظ وقت الـ generate، مش بيتغير لو الإعدادات اتعدلت).

const { NAVY, BLUE, WHITE, GREY, YELLOW } = require('../../shared/constants');
const { fill, hairBorder } = require('../../shared/styles');
const { titleRow, sectionRow, headerRow } = require('../../shared/sections');
const { fmtNum, periodLabel } = require('../../shared/formatters');
const { createSheet } = require('../../shared/worksheetHelpers');

const METHOD_LBL    = { fixed: 'Fixed', percent_of_base: '% of Base Salary', per_day: 'Per Working Day' };
const SCOPE_LBL     = { global: 'Company-wide', role: 'Role', branch: 'Branch', department: 'Department', user: 'Individual' };
const TREATMENT_LBL = { SUBJECT: 'Subject', EXEMPT: 'Exempt', COUNTRY_RULE: 'Per country rule' };

const valueLabel = (l) => {
  if (l.calcMethod === 'percent_of_base') return `${l.value}%`;
  if (l.calcMethod === 'per_day')         return `${fmtNum(l.value)} / day`;
  return fmtNum(l.value);
};

// "إزاي اتحسب": سطر واحد مفهوم لمراجع الرواتب
const basisLabel = (l) => {
  const i = l.inputs || {};
  if (l.calcMethod === 'per_day') {
    const parts = [`${i.days ?? 0} day(s)`];
    if (l.rules?.excludeRemoteDays) parts.push('remote excluded');
    if (l.rules?.countPaidLeave)    parts.push('paid leave counted');
    return parts.join(' · ');
  }
  const parts = [];
  if ((i.factor ?? 1) < 1) parts.push(`Prorated ${Math.round(i.factor * 100)}%`);
  else parts.push('Full month');
  if ((i.unpaidDays ?? 0) > 0) parts.push(`− ${i.unpaidDays} unpaid/absent day(s)`);
  return parts.join(' · ');
};

function buildAllowancesSheet(wb, reportData) {
  const allowances = reportData.payrollRun?.allowances;
  const lines = allowances?.breakdown || [];
  if (!lines.length) return;                       // مفيش بدلات → مفيش شيت

  const ws = createSheet(wb, 'Allowances');
  const COLS = 10;

  ws.columns = [
    { width: 26 }, // Allowance
    { width: 14 }, // Code
    { width: 18 }, // Method
    { width: 16 }, // Rate / Value
    { width: 34 }, // Calculation basis
    { width: 16 }, // Full amount
    { width: 16 }, // Paid amount
    { width: 16 }, // Source
    { width: 12 }, // Version
    { width: 30 }, // Tax / Insurance
  ];

  titleRow(ws, `Allowances — ${reportData.userBasic?.name || ''} — ${periodLabel(reportData)}`, COLS, NAVY, 12);
  ws.addRow([]);
  sectionRow(ws, '🧩 Allowance Breakdown', COLS, BLUE);

  headerRow(ws, [
    'Allowance', 'Code', 'Method', 'Rate / Value', 'Calculation Basis',
    'Full Amount', 'Paid Amount', 'Source', 'Version', 'Tax / Insurance',
  ], NAVY);

  lines.forEach((l, idx) => {
    const row = ws.addRow([
      l.name || '',
      l.code || '',
      METHOD_LBL[l.calcMethod] || l.calcMethod || '',
      valueLabel(l),
      basisLabel(l),
      fmtNum(l.inputs?.fullAmount ?? l.amount),
      fmtNum(l.amount),
      SCOPE_LBL[l.scope] || l.scope || '',
      `v${l.version ?? 1}`,
      `Tax: ${TREATMENT_LBL[l.taxTreatment] || '—'}\nInsurance: ${TREATMENT_LBL[l.insuranceTreatment] || '—'}`,
    ]);

    row.height = 30;
    const bg = idx % 2 === 0 ? WHITE : GREY;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.fill      = fill(bg);
      cell.font      = { size: 9, name: 'Arial' };
      cell.border    = hairBorder();
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    });
    [1, 5, 10].forEach((c) => { row.getCell(c).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 }; });
    row.getCell(1).font = { bold: true, size: 9, name: 'Arial' };
    row.getCell(7).font = { bold: true, size: 9, name: 'Arial' };
  });

  ws.addRow([]);
  const tot = ws.addRow(['TOTAL ALLOWANCES', '', '', '', '', '', fmtNum(allowances.total), '', '', '']);
  tot.height = 22;
  tot.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill      = fill(YELLOW);
    cell.font      = { bold: true, size: 10, name: 'Arial' };
    cell.border    = hairBorder();
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  tot.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  ws.addRow([]);
  const noteNum = ws.rowCount + 1;
  ws.mergeCells(noteNum, 1, noteNum, COLS);
  const n = ws.getCell(noteNum, 1);
  n.value = 'ℹ️ Allowances are a frozen snapshot taken when this payroll was generated. Later changes to allowance settings do not alter approved payrolls.';
  n.font = { italic: true, size: 8.5, name: 'Arial', color: { argb: 'FF555555' } };
  n.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(noteNum).height = 20;
}

module.exports = buildAllowancesSheet;