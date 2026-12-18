const ExcelJS = require('exceljs');
// const { NAVY, BLUE, YELLOW, GREY, WHITE, AMBER } = require('../shared/constants');
const { fill, hairBorder, thinBorder, center } = require('../shared/styles');
const { titleRow, sectionRow } = require('../shared/sections');
const { fmtDateTime } = require('../shared/formatters');
const { createSheet } = require('../shared/worksheetHelpers');
const { MONEY_KEYS } = require('../../../payroll/payrollRegister');


const { NAVY, BLUE, YELLOW } = require('../shared/constants');

const ROW_WHITE = 'FFFFFF';
const ROW_GREY  = 'F3F4F6';
const ROW_AMBER = 'FFF2CC';


const METHOD = { bank_transfer: 'Bank', cash: 'Cash', cheque: 'Cheque', other: 'Other' };
const NUM_FMT = '#,##0.00';



const MONEY_HEAD = {
  base: 'Base\nSalary', allowances: 'Allowances', overtime: 'Overtime', bonus: 'Bonus',
  absence: 'Absence\nDed.', late: 'Late\nDed.', earlyLeave: 'Early\nDed.', transit: 'Transit\nDed.',
  gap: 'Break\nDed.', notEmployed: 'Not Emp.\nDed.', historical: 'Historical\nDed.',
  totalDeductions: 'Total\nDeductions', advances: 'Salary\nAdvances',
  manualAdjustment: 'Manual\nAdjust.', net: 'NET\nSALARY',
};

const TEXT_COLS = [
  { h: '#',                w: 5 },
  { h: 'Employee\nCode',   w: 14, v: (r) => r.code },
  { h: 'Name',             w: 28, v: (r) => r.name, left: true },
  { h: 'Department(s)',    w: 22, v: (r) => r.departments, left: true },
  { h: 'Branch(es)',       w: 26, v: (r) => r.branches, left: true },
  { h: 'Payroll\nBranch',  w: 18, v: (r) => r.payrollBranchName, left: true },
  { h: 'Payment\nMethod',  w: 12, v: (r) => METHOD[r.paymentMethod] || '—' },
];
const FIRST_MONEY = TEXT_COLS.length + 1;
const NOTES_COL   = FIRST_MONEY + MONEY_KEYS.length;
const COL_COUNT   = NOTES_COL;

const colLetter = (n) => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const sheetName = (prefix, cur) => `${prefix} ${cur}`.replace(/[\\/?*[\]:]/g, '').slice(0, 31);

function styleHeader(row, color = NAVY) {
  row.height = 40;
  row.eachCell({ includeEmpty: true }, (c) => {
    c.fill = fill(color);
    c.font = { bold: true, size: 8.5, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = thinBorder();
  });
}

function writeTable(ws, title, color, rows, note) {
  sectionRow(ws, `${title} (${rows.length})`, COL_COUNT, color);

  const n = ws.rowCount + 1;
  ws.mergeCells(n, 1, n, COL_COUNT);
  const nc = ws.getCell(n, 1);
  nc.value = note;
  nc.font = { italic: true, size: 8.5, color: { argb: 'FF1F3864' }, name: 'Arial' };
  nc.fill = fill('EEF4FB');
  nc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(n).height = 20;

  const header = ws.addRow([
    ...TEXT_COLS.map((c) => c.h),
    ...MONEY_KEYS.map((k) => MONEY_HEAD[k]),
    'Notes',
  ]);
  styleHeader(header, color === BLUE ? '5B6E8C' : NAVY);

  if (!rows.length) {
    const e = ws.addRow(['No employees in this table']);
    ws.mergeCells(e.number, 1, e.number, COL_COUNT);
    e.getCell(1).font = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
    return { header: header.number, first: null, last: null, totalRow: null };
  }

  rows.forEach((r, i) => {
    const row = ws.addRow([
      i + 1,
      ...TEXT_COLS.slice(1).map((c) => c.v(r)),
      ...MONEY_KEYS.map((k) => r.m[k]),
      r.exportedBefore ? `Exported before: ${r.exportedBefore}` : '',
    ]);
    // const bg = r.exportedBefore ? AMBER : i % 2 === 0 ? WHITE : GREY;

    const bg = r.exportedBefore ? ROW_AMBER : i % 2 === 0 ? ROW_WHITE : ROW_GREY;

    row.eachCell({ includeEmpty: true }, (c, col) => {
      c.fill = fill(bg);
      c.font = { size: 8.5, name: 'Arial' };
      c.border = hairBorder();
      c.alignment = col <= TEXT_COLS.length && TEXT_COLS[col - 1]?.left
        ? { horizontal: 'left', vertical: 'middle', wrapText: true } : center();
      if (col >= FIRST_MONEY && col < NOTES_COL) c.numFmt = NUM_FMT;
    });
    row.getCell(NOTES_COL).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    row.getCell(NOTES_COL - 1).font = { bold: true, size: 8.5, name: 'Arial' };   // NET
  });

  const first = header.number + 1;
  const last  = header.number + rows.length;
  const totalRow = ws.addRow([]);
  totalRow.getCell(3).value = 'TOTAL';
  MONEY_KEYS.forEach((k, i) => {
    const col = FIRST_MONEY + i, L = colLetter(col);
    const result = rows.reduce((s, r) => s + Math.round(r.m[k] * 100), 0) / 100;
    totalRow.getCell(col).value = { formula: `SUM(${L}${first}:${L}${last})`, result };
    totalRow.getCell(col).numFmt = NUM_FMT;
  });
  styleTotal(totalRow);
  return { header: header.number, first, last, totalRow: totalRow.number };
}

function styleTotal(row) {
  row.height = 22;
  row.eachCell({ includeEmpty: true }, (c) => {
    c.fill = fill(YELLOW);
    c.font = { bold: true, size: 9.5, name: 'Arial' };
    c.border = thinBorder();
    c.alignment = center();
  });
  row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
}

function currencySheet(wb, group, meta) {
  const ws = createSheet(wb, sheetName('Register', group.currency));
  ws.columns = [...TEXT_COLS.map((c) => ({ width: c.w })), ...MONEY_KEYS.map(() => ({ width: 13 })), { width: 30 }];

  titleRow(ws, `Payroll Register — ${meta.periodLabel} — ${group.currency}`, COL_COUNT, NAVY, 13);

  const m = ws.addRow([`Ref: ${meta.reference}   |   Scope: ${meta.scopeLabel}   |   Exported by: ${meta.exportedBy}   |   ${fmtDateTime(new Date(), meta.tz)} (${meta.tz})`]);
  ws.mergeCells(m.number, 1, m.number, COL_COUNT);
  m.getCell(1).font = { italic: true, size: 8.5, color: { argb: 'FF666666' }, name: 'Arial' };
  m.getCell(1).fill = fill('F5F5F5');
  ws.addRow([]);

  const t1 = writeTable(ws, 'Single-Branch Employees', NAVY, group.single,
    'Employees working in one branch only. Paid from the payroll branch shown.');
  ws.addRow([]);
  const t2 = writeTable(ws, 'Multi-Branch Employees', BLUE, group.multi,
    'Employees working in several branches. Each is listed ONCE, under the payroll branch that pays them. They never appear as payable in another branch register.');
  ws.addRow([]);

  // الإجمالي الكلي = مجموع الجدولين
  const grand = ws.addRow([]);
  grand.getCell(3).value = `GRAND TOTAL (${group.currency})`;
  MONEY_KEYS.forEach((k, i) => {
    const col = FIRST_MONEY + i, L = colLetter(col);
    const parts = [t1.totalRow && `${L}${t1.totalRow}`, t2.totalRow && `${L}${t2.totalRow}`].filter(Boolean);
    grand.getCell(col).value = parts.length ? { formula: parts.join('+'), result: group.totals[k] } : 0;
    grand.getCell(col).numFmt = NUM_FMT;
  });
  styleTotal(grand);
  grand.eachCell({ includeEmpty: true }, (c) => { c.fill = fill('FFD966'); });

  ws.views = [{ state: 'frozen', ySplit: t1.header, xSplit: 3 }];
  ws.autoFilter = { from: { row: t1.header, column: 1 }, to: { row: t1.header, column: COL_COUNT } };
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
}

function summarySheet(wb, data, meta) {
  const ws = createSheet(wb, 'Summary');
  ws.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 18 }];
  titleRow(ws, `Payroll Register — ${meta.periodLabel}`, 4, NAVY, 14);
  const kv = (k, v) => { const r = ws.addRow([k, v]); r.getCell(1).font = { bold: true, size: 9, name: 'Arial' }; ws.mergeCells(r.number, 2, r.number, 4); };
  ws.addRow([]);
  kv('Reference', meta.reference);
  kv('Scope', meta.scopeLabel);
  kv('Exported by', meta.exportedBy);
  kv('Timezone', meta.tz);
  ws.addRow([]);

  sectionRow(ws, 'Totals by currency (never mixed)', 4, BLUE);
  styleHeader(ws.addRow(['Currency', 'Employees', 'Total Deductions', 'NET Salary']));
  data.groups.forEach((g) => {
    const r = ws.addRow([g.currency, g.count, g.totals.totalDeductions, g.totals.net]);
    r.getCell(3).numFmt = NUM_FMT; r.getCell(4).numFmt = NUM_FMT;
    r.eachCell((c) => { c.border = hairBorder(); c.font = { size: 9, name: 'Arial' }; });
  });

  const w = data.warnings;
  const notes = [
    w.draftCount && `${w.draftCount} payroll run(s) in this scope are still DRAFT and are NOT included.`,
    w.legacyUnassigned && `${w.legacyUnassigned} older run(s) have no payroll branch and may be missing from branch registers.`,
    w.missingCurrency && `${w.missingCurrency} run(s) have no currency (grouped under UNSET).`,
    w.previouslyExported.length && `${w.previouslyExported.length} employee(s) were already exported in a previous batch (highlighted).`,
    data.infoOnly.length && `${data.infoOnly.length} employee(s) work in your branches but are paid by another branch (see "Paid elsewhere").`,
  ].filter(Boolean);
  if (notes.length) {
    ws.addRow([]);
    sectionRow(ws, 'Warnings', 4, 'C00000');
    notes.forEach((t) => { const r = ws.addRow([`⚠ ${t}`]); ws.mergeCells(r.number, 1, r.number, 4); r.getCell(1).alignment = { wrapText: true, vertical: 'top' }; r.height = 28; });
  }
}

function infoSheet(wb, infoOnly) {
  const ws = createSheet(wb, 'Paid elsewhere');
  ws.columns = [{ width: 14 }, { width: 30 }, { width: 30 }, { width: 24 }];
  titleRow(ws, 'Employees paid by another branch — DO NOT PAY from this register', 4, 'C00000', 12);
  styleHeader(ws.addRow(['Code', 'Name', 'Works in', 'Paid from']));
  infoOnly.forEach((r) => ws.addRow([r.code, r.name, r.branches, r.payrollBranchName]));
}

function bankSheet(wb, group) {
  const rows = [...group.single, ...group.multi].filter((r) => r.paymentMethod === 'bank_transfer');
  if (!rows.length) return;
  const ws = createSheet(wb, sheetName('Bank', group.currency));
  ws.columns = [{ width: 14 }, { width: 30 }, { width: 10 }, { width: 16 }, { width: 38 }];
  titleRow(ws, `Bank transfer data — ${group.currency} — CONFIDENTIAL`, 5, 'C00000', 12);
  styleHeader(ws.addRow(['Code', 'Name', 'Currency', 'Net Salary', 'Account / IBAN']));
  const first = ws.rowCount + 1;
  rows.forEach((r) => {
    const row = ws.addRow([r.code, r.name, group.currency, r.m.net, r.account || '(missing)']);
    row.getCell(4).numFmt = NUM_FMT;
    row.getCell(5).numFmt = '@';
  });
  const last = ws.rowCount;
  const t = ws.addRow(['', 'TOTAL', '', { formula: `SUM(D${first}:D${last})`, result: rows.reduce((s, r) => s + Math.round(r.m.net * 100), 0) / 100 }, '']);
  t.getCell(4).numFmt = NUM_FMT;
  styleTotal(t);
}

async function generatePayrollRegisterExcel(data, meta, { includeBank = false } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WorkGuard';
  wb.created = new Date();

  summarySheet(wb, data, meta);
  data.groups.forEach((g) => currencySheet(wb, g, meta));
  if (data.infoOnly.length) infoSheet(wb, data.infoOnly);
  if (includeBank) data.groups.forEach((g) => bankSheet(wb, g));

  return wb.xlsx.writeBuffer();
}

module.exports = generatePayrollRegisterExcel;