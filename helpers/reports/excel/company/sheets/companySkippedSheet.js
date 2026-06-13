// // excel/company/sheets/companySkippedSheet.js

// const {
//   NAVY, RED, YELLOW, GREY, WHITE,
// } = require('../constants');

// const {
//   fill, hairBorder, thinBorder, center,
//   styleRow, titleRow, sectionRow, headerRow,
// } = require('../styles');

// const { periodLabel } = require('../formatters');

// module.exports = function buildCompanySkippedSheet(wb, report) {
//   const skipped = report.skipped || [];
//   if (!skipped.length) return; // nothing to show

//   const ws  = wb.addWorksheet('Skipped');
//   const COL = 5;

//   ws.columns = [
//     { width: 5  },
//     { width: 28 },
//     { width: 28 },
//     { width: 18 },
//     { width: 32 },
//   ];

//   titleRow(ws, `Skipped Employees — ${periodLabel(report)}`, COL, RED, 12);

//   /* ── Note ── */
//   ws.addRow([]);
//   const noteNum  = ws.rowCount + 1;
//   ws.mergeCells(noteNum, 1, noteNum, COL);
//   const noteCell = ws.getCell(noteNum, 1);
//   noteCell.value = 'These employees were excluded from the report because no approved payroll was found for this period.';
//   noteCell.font  = { italic: true, size: 9, color: { argb: 'FF9C3D00' }, name: 'Arial' };
//   noteCell.fill  = fill(YELLOW);
//   noteCell.border = hairBorder();
//   ws.getRow(noteNum).height = 18;

//   ws.addRow([]);

//   headerRow(ws, ['#', 'Name', 'Email', 'Employment Status', 'Reason'], NAVY);

//   skipped.forEach((emp, idx) => {
//     const row = ws.addRow([
//       idx + 1,
//       emp.name  || '',
//       emp.email || '',
//       emp.employmentStatus || '—',
//       emp.reason || 'no_approved_payroll',
//     ]);

//     row.height = 18;
//     const bg = idx % 2 === 0 ? WHITE : GREY;
//     row.eachCell({ includeEmpty: true }, cell => {
//       cell.fill      = fill(bg);
//       cell.font      = { size: 9, name: 'Arial' };
//       cell.alignment = center();
//       cell.border    = hairBorder();
//     });
//     row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//     row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//     row.getCell(5).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   });

//   /* ── Total ── */
//   ws.addRow([]);
//   const totRow = ws.addRow(['', `Total Skipped: ${skipped.length}`, '', '', '']);
//   totRow.getCell(2).font = { bold: true, size: 9, name: 'Arial' };
//   totRow.getCell(2).fill = fill(YELLOW);
// };

// excel/company/sheets/companySkippedSheet.js
//
// ✅ Uses shared helpers
// ✅ Consistent with user report architecture

const {
  NAVY, RED, YELLOW, GREY, WHITE,
} = require('../../shared/constants');

const {
  fill,
  hairBorder,
  thinBorder,
  center,
} = require('../../shared/styles');

const {
  titleRow,
  headerRow,
} = require('../../shared/sections');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

const {
  periodLabel,
} = require('../../shared/formatters');

module.exports = function buildCompanySkippedSheet(wb, report) {
  const skipped = report.skipped || [];
  if (!skipped.length) return;

  const ws  = createSheet(wb, 'Excluded Employees');
  const COL = 7;

ws.columns = [
  { width: 5  },   // #
  { width: 24 },   // Employee
  { width: 28 },   // Email
  { width: 40 },   // Branches
  { width: 35 },   // Departments
  { width: 18 },   // Status
  { width: 28 },   // Reason
];
  /* ── Title ── */
 titleRow(
  ws,
  `Excluded Employees — ${periodLabel(report)}`,
  COL,
  RED,
  12
);

  ws.addRow([]);

  /* ── Note ── */
  const noteNum  = ws.rowCount + 1;
  ws.mergeCells(noteNum, 1, noteNum, COL);
  const noteCell     = ws.getCell(noteNum, 1);
  noteCell.value     = 'Employees listed below were excluded from report calculations because no approved payroll record was available for the selected reporting period.';
  noteCell.font      = { italic: true, size: 9, color: { argb: 'FF9C3D00' }, name: 'Arial' };
  noteCell.fill      = fill(YELLOW);
  noteCell.border    = hairBorder();
  noteCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
  ws.getRow(noteNum).height = 20;

  ws.addRow([]);

  /* ── Header ── */
  const hdr = headerRow(
  ws,
  [
    '#',
    'Employee',
    'Email',
    'Branch(es)',
    'Department(s)',
    'Employment Status',
    'Reason',
  ],
  NAVY
);

  /* ── Data ── */
  skipped.forEach((emp, idx) => {
    const row = ws.addRow([
  idx + 1,
  emp.name || '',
  emp.email || '',

  (emp.branches || [])
    .map(b => b.name)
    .join(' | '),

  (emp.departments || [])
    .map(d => d.name)
    .join(' | '),

  emp.employmentStatusLabel ||
  emp.employmentStatus ||
  '—',

  'No Approved Payroll',
]);

    row.height = 18;
    const bg = idx % 2 === 0 ? WHITE : GREY;

    row.eachCell({ includeEmpty: true }, cell => {
      cell.fill      = fill(bg);
      cell.font      = { size: 9, name: 'Arial' };
      cell.alignment = center();
      cell.border    = hairBorder();
    });




const branchCount =
  (emp.branches || []).length;

const deptCount =
  (emp.departments || []).length;

if (
  branchCount > 2 ||
  deptCount > 2
) {
  row.height = 40;
} else {
  row.height = 20;
}

 row.getCell(2).alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
};

row.getCell(3).alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
};

row.getCell(4).alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
  wrapText: true,
};

row.getCell(5).alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
  wrapText: true,
};

row.getCell(7).alignment = {
  horizontal: 'left',
  vertical: 'middle',
  indent: 1,
};
  });

  /* ── Total ── */
  ws.addRow([]);
  const totRow = ws.addRow(['', `Total Skipped: ${skipped.length}`, '', '', '']);
  totRow.getCell(2).font = { bold: true, size: 9, name: 'Arial' };
  totRow.getCell(2).fill = fill(YELLOW);
  totRow.getCell(2).border = thinBorder();
};