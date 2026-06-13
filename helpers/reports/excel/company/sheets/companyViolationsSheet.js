//no use

// excel/company/sheets/companyViolationsSheet.js
//
// ✅ Policy Violations sheet — shows problematic employees clearly
// ✅ Severity scoring: Low / Medium / High
// ✅ Columns: Late, Early Leave, Break Violations, Invalid, Incomplete, Absences
// ✅ Total violations per employee
// ✅ Sorted by severity descending

const {
  NAVY, BLUE, LBLUE, RED, YELLOW, GREY, WHITE, AMBER,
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
  headerRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtMin,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
  applyAutoFilter,
} = require('../../shared/worksheetHelpers');

/* ── Severity scoring ── */
function calcSeverity(emp) {
  const met = emp.metrics || {};
  let score = 0;

  score += (met.absentDays              ?? 0) * 3;
  score += (met.daysWithInvalidRecords  ?? 0) * 2;
  score += (met.daysWithBreakViolations ?? 0) * 1;
  score += (met.daysWithLate            ?? 0) * 1;
  score += (met.daysWithEarlyLeave      ?? 0) * 1;
  score += (met.daysWithIncompleteRecords ?? 0) * 1;

  return score;
}

function severityLabel(score) {
  if (score === 0)  return { label: '✅ Clean',  color: 'D1FAE5' };
  if (score <= 3)   return { label: '🟡 Low',    color: 'FEF3C7' };
  if (score <= 8)   return { label: '🟠 Medium', color: 'FED7AA' };
  return            { label: '🔴 High',   color: 'FEE2E2' };
}

module.exports = function buildCompanyViolationsSheet(wb, report) {
  const employees = report.employees || [];

  // Only include employees with at least one violation
  const withViolations = employees
    .map(emp => ({ emp, score: calcSeverity(emp) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ emp, score }) => ({ emp, score }));

  const ws  = createSheet(wb, 'Policy Violations');
  const TZ  = report.meta?.timezone || 'UTC';
  const COL = 13;

  ws.columns = [
    { width: 5  },  // 1  #
    { width: 26 },  // 2  Name
    { width: 24 },  // 3  Branch(es)
    { width: 14 },  // 4  Absent Days
    { width: 14 },  // 5  Invalid Days
    { width: 14 },  // 6  Incomplete Days
    { width: 14 },  // 7  Days w/ Late
    { width: 14 },  // 8  Days w/ Early
    { width: 14 },  // 9  Break Violations
    { width: 16 },  // 10 Late Total (min)
    { width: 16 },  // 11 Early Total (min)
    { width: 14 },  // 12 Severity Score
    { width: 14 },  // 13 Severity Level
  ];

  /* ── Title ── */
  titleRow(ws, `Policy Violations — ${periodLabel(report)}`, COL, RED, 13);
  ws.addRow([]);

  /* ── Summary note ── */
  const noteNum = ws.rowCount + 1;
  ws.mergeCells(noteNum, 1, noteNum, COL);
  const nc     = ws.getCell(noteNum, 1);
  nc.value     = `ℹ️ ${withViolations.length} employee(s) have policy violations this period. Severity score = Absences×3 + Invalid Days×2 + (Late + Early + Break Violations + Incomplete)×1. Clean employees (score=0) are excluded.`;
  nc.font      = { italic: true, size: 9, color: { argb: 'FF555555' }, name: 'Arial' };
  nc.fill      = fill('FFF7ED');
  nc.border    = hairBorder();
  nc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(noteNum).height = 26;

  ws.addRow([]);

  /* ── Header ── */
  const hRow = headerRow(ws, [
    '#', 'Name', 'Branch(es)',
    'Absent\nDays', 'Invalid\nDays', 'Incomplete\nDays',
    'Days\nw/ Late', 'Days\nw/ Early', 'Break\nViolations',
    'Total Late\n(min)', 'Total Early\n(min)',
    'Score', 'Severity',
  ], NAVY);
  hRow.height = 40;

  applyAutoFilter(ws, hRow.number, COL);
  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: hRow.number }];

  if (!withViolations.length) {
    const empty = ws.addRow(['No violations found — all employees are compliant this period.']);
    ws.mergeCells(empty.number, 1, empty.number, COL);
    empty.getCell(1).font      = { italic: true, size: 10, color: { argb: 'FF16A34A' }, name: 'Arial' };
    empty.getCell(1).fill      = fill('D1FAE5');
    empty.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
    empty.getCell(1).border    = hairBorder();
    empty.height = 24;
    return;
  }

  /* ── Data rows ── */
  withViolations.forEach(({ emp, score }, idx) => {
    const met      = emp.metrics || {};
    const sv       = severityLabel(score);
    const branches = (emp.branches || []).map(b => b.name).join(' | ');

    const row = ws.addRow([
      idx + 1,
      emp.name  || '',
      branches,
      met.absentDays                ?? 0,
      met.daysWithInvalidRecords    ?? 0,
      met.daysWithIncompleteRecords ?? 0,
      met.daysWithLate              ?? 0,
      met.daysWithEarlyLeave        ?? 0,
      met.daysWithBreakViolations   ?? 0,
      met.totalLateMinutes          ?? 0,
      met.totalEarlyLeaveMinutes    ?? 0,
      score,
      sv.label,
    ]);

    row.height = 18;

    // Base alternating background
    const baseBg = idx % 2 === 0 ? WHITE : GREY;
    row.eachCell({ includeEmpty: true }, cell => {
      cell.fill      = fill(baseBg);
      cell.font      = { size: 9, name: 'Arial' };
      cell.alignment = center();
      cell.border    = hairBorder();
    });

    row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

    // Conditional: absent ≥ 3 → red
    if ((met.absentDays ?? 0) >= 3) {
      row.getCell(4).fill = fill('FEE2E2');
      row.getCell(4).font = { bold: true, size: 9, name: 'Arial' };
    }

    // Conditional: invalid > 0 → orange
    if ((met.daysWithInvalidRecords ?? 0) > 0) {
      row.getCell(5).fill = fill('FED7AA');
    }

    // Conditional: break violations > 0 → yellow
    if ((met.daysWithBreakViolations ?? 0) > 0) {
      row.getCell(9).fill = fill('FEF3C7');
    }

    // Severity cell color
    row.getCell(13).fill = fill(sv.color);
    row.getCell(13).font = { bold: true, size: 9, name: 'Arial' };

    // Score cell
    row.getCell(12).font = { bold: true, size: 9, name: 'Arial', color: { argb: score > 8 ? 'FFDC2626' : 'FF374151' } };
  });

  /* ── Totals / summary ── */
  ws.addRow([]);

  const sumRow = ws.addRow([
    '', `${withViolations.length} employees with violations`,
    '',
    fmtNum(withViolations.reduce((s, { emp }) => s + (emp.metrics?.absentDays               ?? 0), 0), 0),
    fmtNum(withViolations.reduce((s, { emp }) => s + (emp.metrics?.daysWithInvalidRecords    ?? 0), 0), 0),
    fmtNum(withViolations.reduce((s, { emp }) => s + (emp.metrics?.daysWithIncompleteRecords ?? 0), 0), 0),
    fmtNum(withViolations.reduce((s, { emp }) => s + (emp.metrics?.daysWithLate              ?? 0), 0), 0),
    fmtNum(withViolations.reduce((s, { emp }) => s + (emp.metrics?.daysWithEarlyLeave        ?? 0), 0), 0),
    fmtNum(withViolations.reduce((s, { emp }) => s + (emp.metrics?.daysWithBreakViolations   ?? 0), 0), 0),
    fmtMin(withViolations.reduce((s, { emp }) => s + (emp.metrics?.totalLateMinutes          ?? 0), 0)),
    fmtMin(withViolations.reduce((s, { emp }) => s + (emp.metrics?.totalEarlyLeaveMinutes    ?? 0), 0)),
    '', '',
  ]);

  sumRow.height = 20;
  sumRow.eachCell({ includeEmpty: true }, cell => {
    cell.fill      = fill(YELLOW);
    cell.font      = { bold: true, size: 9, name: 'Arial' };
    cell.border    = thinBorder();
    cell.alignment = center();
  });
  sumRow.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  /* ── Severity legend ── */
  ws.addRow([]);
  const legNum  = ws.rowCount + 1;
  ws.mergeCells(legNum, 1, legNum, COL);
  const legCell     = ws.getCell(legNum, 1);
  legCell.value     = '✅ Clean = 0  |  🟡 Low = 1–3  |  🟠 Medium = 4–8  |  🔴 High = 9+   |   Score = Absences×3 + Invalid×2 + (Late+Early+Break+Incomplete)×1';
  legCell.font      = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
  ws.getRow(legNum).height = 16;
};