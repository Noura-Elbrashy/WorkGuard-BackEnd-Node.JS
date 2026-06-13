// // excel/company/sheets/companyRankingsSheet.js

// const {
//   NAVY, BLUE, LBLUE, GREEN, RED, YELLOW, GREY, WHITE,
// } = require('../constants');

// const {
//   fill, hairBorder, thinBorder, center, styleRow, sectionRow, headerRow,
// } = require('../styles');

// const { fmtNum, fmtMin, periodLabel } = require('../formatters');

// module.exports = function buildCompanyRankingsSheet(wb, report) {
//   const ws  = wb.addWorksheet('Rankings');
//   const r   = report.rankings || {};
//   let curRow = 1;

//   /* ── Title ── */
//   ws.mergeCells(`A${curRow}:D${curRow}`);
//   const titleCell     = ws.getCell(`A${curRow}`);
//   titleCell.value     = `Rankings — ${periodLabel(report)}`;
//   titleCell.font      = { bold: true, size: 13, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
//   titleCell.fill      = fill(NAVY);
//   titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
//   ws.getRow(curRow).height = 30;
//   curRow++;

//   ws.columns = [
//     { width: 5 }, { width: 32 }, { width: 22 }, { width: 18 },
//   ];

//   /* ── Table builder ── */
//   function writeTable(emoji, title, rows, columns) {
//     curRow++;

//     // Section header
//     ws.mergeCells(`A${curRow}:D${curRow}`);
//     const sh     = ws.getRow(curRow).getCell(1);
//     sh.value     = `${emoji} ${title}`;
//     sh.fill      = fill(BLUE);
//     sh.font      = { bold: true, size: 10, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
//     sh.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//     ws.getRow(curRow).height = 24;
//     curRow++;

//     // Column headers
//     const hdr = ws.getRow(curRow);
//     hdr.height = 20;
//     columns.forEach((col, i) => {
//       const cell = hdr.getCell(i + 1);
//       cell.value = col.header;
//       cell.fill  = fill(LBLUE);
//       cell.font  = { bold: true, size: 9, color: { argb: 'FF1F3864' }, name: 'Arial' };
//       cell.alignment = center();
//       cell.border = thinBorder();
//     });
//     curRow++;

//     if (!rows.length) {
//       ws.mergeCells(`A${curRow}:D${curRow}`);
//       const empty   = ws.getRow(curRow).getCell(1);
//       empty.value   = 'No data';
//       empty.font    = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
//       empty.fill    = fill(GREY);
//       ws.getRow(curRow).height = 18;
//       curRow++;
//       return;
//     }

//     rows.forEach((item, idx) => {
//       const dataRow = ws.getRow(curRow);
//       dataRow.height = 20;
//       columns.forEach((col, i) => {
//         const cell   = dataRow.getCell(i + 1);
//         cell.value   = i === 0 ? idx + 1 : (item[col.key] ?? '');
//         cell.font    = { size: 9, name: 'Arial', bold: i === 1 };
//         cell.border  = hairBorder();
//         cell.alignment = i === 1 ? { horizontal: 'left', vertical: 'middle', indent: 1 } : center();
//         if (col.numFmt) cell.numFmt = col.numFmt;
//         if (idx % 2 !== 0) cell.fill = fill(GREY);

//         // Medal colors for top 3
//         if (i === 0) {
//           const medals = ['FFD700', 'C0C0C0', 'CD7F32'];
//           if (idx < 3) {
//             cell.fill = fill(medals[idx]);
//             cell.font = { bold: true, size: 9, name: 'Arial' };
//           }
//         }
//       });
//       curRow++;
//     });
//   }

//   writeTable('🕐', 'Top Late Employees', r.topLate || [], [
//     { header: '#',           key: '_rank' },
//     { header: 'Name',        key: 'name' },
//     { header: 'Late (min)',  key: 'totalLateMinutes' },
//     { header: 'Formatted',   key: '_fmt', get: (row) => fmtMin(row.totalLateMinutes) },
//   ].filter(c => c.key !== '_fmt').map(c => c));

//   // Custom: format the value in-place
//   writeTable('❌', 'Top Absent Employees', r.topAbsent || [], [
//     { header: '#',           key: '_rank' },
//     { header: 'Name',        key: 'name' },
//     { header: 'Absent Days', key: 'absentDays' },
//   ]);

//   writeTable('⭐', 'Most Committed Employees', r.topCommitted || [], [
//     { header: '#',            key: '_rank' },
//     { header: 'Name',         key: 'name' },
//     { header: 'Working Days', key: 'workingDays' },
//     { header: 'Score',        key: 'score', numFmt: '0.00' },
//   ]);

//   writeTable('⏱️', 'Top Overtime Employees', r.topOvertime || [], [
//     { header: '#',         key: '_rank' },
//     { header: 'Name',      key: 'name' },
//     { header: 'OT Amount', key: 'overtimeTotal', numFmt: '#,##0.00' },
//   ]);

//   writeTable('🎁', 'Top Bonus Receivers', r.topBonus || [], [
//     { header: '#',     key: '_rank' },
//     { header: 'Name',  key: 'name' },
//     { header: 'Bonus', key: 'bonusTotal', numFmt: '#,##0.00' },
//   ]);

//   /* ── Early arrivals ── */
//   if (r.topEarlyArrivals?.length) {
//     writeTable('🌅', 'Top Early Arrivals', r.topEarlyArrivals, [
//       { header: '#',                    key: '_rank' },
//       { header: 'Name',                 key: 'name' },
//       { header: 'Early Arrival (min)',  key: 'totalEarlyArrivalMinutes' },
//     ]);
//   }
// };



// excel/company/sheets/companyRankingsSheet.js
//
// ✅ Uses shared helpers
// ✅ Worst employees ranking added
// ✅ Early arrivals ranking

const {
  NAVY, BLUE, LBLUE,
  // YELLOW, 
  GREY,
  WHITE,
  // RED,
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
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

module.exports = function buildCompanyRankingsSheet(wb, report) {
  const ws = createSheet(wb, 'Rankings');
  const r  = report.rankings || {};

  ws.columns = [
    { width: 5  },
    { width: 32 },
    { width: 26 },
    { width: 20 },
  ];

  /* ── Title ── */
 const isYear = !!report.months;

titleRow(
  ws,
  `${isYear ? 'Annual Rankings' : 'Monthly Rankings'} — ${periodLabel(report)}`,
  4,
  NAVY,
  13
);
  ws.addRow([]);


  ws.views = [
  {
    state: 'frozen',
    ySplit: 3,
  },
];

  /* ── Table builder ── */
  function writeTable(emoji, title, rows, columns, headerColor) {
    sectionRow(ws, `${emoji} ${title}`, 4, headerColor || BLUE);

    if (!rows?.length) {
      const empty = ws.addRow(['No data available']);
      ws.mergeCells(empty.number, 1, empty.number, 4);
      empty.getCell(1).font      = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
      empty.getCell(1).fill      = fill(GREY);
      empty.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
      empty.height = 18;
      ws.addRow([]);
      return;
    }

    // Column headers
    const hdr = ws.addRow(columns.map(c => c.header));
    hdr.height = 20;
    hdr.eachCell({ includeEmpty: true }, cell => {
      cell.fill      = fill(LBLUE);
      cell.font      = { bold: true, size: 9, color: { argb: 'FF1F3864' }, name: 'Arial' };
      cell.alignment = center();
      cell.border    = thinBorder();
    });

    const medals = ['FFD700', 'C0C0C0', 'CD7F32'];

    rows.forEach((item, idx) => {
      const dataRow = ws.addRow(
        columns.map((col, ci) => {
          if (ci === 0) return idx + 1;
          if (col.fmt)  return col.fmt(item[col.key]);
          return item[col.key] ?? '';
        })
      );
      dataRow.height = 20;
      dataRow.eachCell({ includeEmpty: true }, cell => {
        cell.fill      = fill(idx % 2 !== 0 ? GREY : WHITE);
        cell.font      = { size: 9, name: 'Arial' };
        cell.border    = hairBorder();
        cell.alignment = center();
      });

      // Name: left-align
      dataRow.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
      dataRow.getCell(2).font      = { bold: true, size: 9, name: 'Arial' };

      // Medal colors for top 3
      if (idx < 3) {
        dataRow.getCell(1).fill = fill(medals[idx]);
        dataRow.getCell(1).font = { bold: true, size: 9, name: 'Arial' };
      }
    });

    ws.addRow([]);
  }

  /* ── Rankings ── */
  // writeTable('⭐', 'Most Committed Employees', r.topCommitted, [
  //   { header: '#' },
  //   { header: 'Name',         key: 'name' },
  //   { header: 'Working Days', key: 'workingDays' },
  //   { header: 'Score',        key: 'score', fmt: v => fmtNum(v, 2) },
  // ]);


  writeTable(
  '💰',
  'Highest Net Salary',
  r.topNetSalary,
  [
    { header: '#' },
    { header: 'Employee', key: 'name' },
    {
      header: 'Net Salary',
      key: 'netSalary',
      fmt: v => fmtNum(v),
    },
    { header: '' },
  ]
);


  writeTable('⏱️', 'Top Overtime Employees', r.topOvertime, [
    { header: '#' },
    { header: 'Name',      key: 'name' },
    { header: 'OT Amount', key: 'overtimeTotal', fmt: v => fmtNum(v) },
    { header: '',          key: '' },
  ]);

  writeTable('🎁', 'Top Bonus Receivers', r.topBonus, [
    { header: '#' },
    { header: 'Name',  key: 'name' },
    { header: 'Bonus', key: 'bonusTotal', fmt: v => fmtNum(v) },
    { header: '',      key: '' },
  ]
);





writeTable(
  '➖',
  'Highest Deductions',
  r.topDeductions,
  [
    { header: '#' },
    { header: 'Employee', key: 'name' },
    {
      header: 'Deductions',
      key: 'deductions',
      fmt: v => fmtNum(v),
    },
    { header: '' },
  ]
);


  writeTable('❌', 'Most Absent Employees', r.topAbsent, [
    { header: '#' },
    { header: 'Name',        key: 'name' },
    { header: 'Absent Days', key: 'absentDays' },
    { header: '',            key: '' },
  ], NAVY);


  // writeTable('🕐', 'Most Late Employees', r.topLate, [
  //   { header: '#' },
  //   { header: 'Name',        key: 'name' },
  //   { header: 'Late (min)',  key: 'totalLateMinutes' },
  //   { header: 'Formatted',   key: 'totalLateMinutes', fmt: v => fmtMin(v) },
  // ], NAVY);

  
writeTable(
  '🕐',
  'Most Late Employees',
  r.topLate,
  [
    { header: '#' },
    { header: 'Employee', key: 'name' },
    {
      header: 'Late Time',
      key: 'totalLateMinutes',
      fmt: v => fmtMin(v),
    },
    { header: '' },
  ],
  NAVY
);


  // /* ── Worst employees (composite score) ── */
  // const employees  = report.employees || [];
  // const worstScore = (emp) => {
  //   const met = emp.metrics || {};
  //   return (met.absentDays              ?? 0) * 3
  //        + (met.daysWithInvalidRecords  ?? 0) * 2
  //        + (met.daysWithBreakViolations ?? 0) * 1
  //        + (met.daysWithLate            ?? 0) * 1
  //        + (met.daysWithEarlyLeave      ?? 0) * 1;
  // };

  // const worstEmployees = [...employees]
  //   .filter(e => worstScore(e) > 0)
  //   .sort((a, b) => worstScore(b) - worstScore(a))
  //   .slice(0, 10)
  //   .map(e => ({
  //     name:      e.name,
  //     absentDays: e.metrics?.absentDays ?? 0,
  //     score:      worstScore(e),
  //   }));

  // writeTable('⚠️', 'Worst Attendance (Composite Score)', worstEmployees, [
  //   { header: '#' },
  //   { header: 'Name',       key: 'name' },
  //   { header: 'Absences',   key: 'absentDays' },
  //   { header: 'Score',      key: 'score' },
  // ], RED);

  // if (r.topEarlyArrivals?.length) {
  //   writeTable('🌅', 'Top Early Arrivals', r.topEarlyArrivals, [
  //     { header: '#' },
  //     { header: 'Name',                key: 'name' },
  //     { header: 'Early Arrival (min)', key: 'totalEarlyArrivalMinutes' },
  //     { header: 'Formatted',           key: 'totalEarlyArrivalMinutes', fmt: v => fmtMin(v) },
  //   ]);
  // }

  /* ── Score legend ── */
  // ws.addRow([]);
  // const legNum  = ws.rowCount + 1;
  // ws.mergeCells(legNum, 1, legNum, 4);
  // const legCell = ws.getCell(legNum, 1);
  // legCell.value = 'Composite Score = Absences×3 + Invalid Days×2 + (Late Days + Early Days + Break Violations)×1';
  // legCell.font  = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
  // ws.getRow(legNum).height = 16;
};