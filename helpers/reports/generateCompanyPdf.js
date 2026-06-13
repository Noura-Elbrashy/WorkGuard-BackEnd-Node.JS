
// 'use strict';
// /**
//  * helpers/reports/generateCompanyPdf.js
//  * ✅ Aligned with generateCompanyExcel.js — same columns, same logic, same data fields
//  *
//  * Install: npm install pdfkit
//  *
//  * Pages:
//  *  1. Cover
//  *  2. KPI Summary  (Attendance + Payroll)
//  *  3. Rankings
//  *  4. Employees — landscape, two passes (attendance | payroll)
//  *  5. Monthly Breakdown (year only)
//  *  6. Skipped Employees (if any)
//  */

// const PDFDocument = require('pdfkit');
// const fs          = require('fs');

// /* ============================================================
//    🎨  THEME  — mirrors Excel THEME object
// ============================================================ */
// const C = {
//   navy:      '#1F3864',
//   blue:      '#2F75B6',
//   lblue:     '#D6E4F7',
//   yellow:    '#FFF2CC',
//   yellowFg:  '#7F6000',
//   green:     '#E2EFDA',
//   greenFg:   '#375623',
//   red:       '#FCE4D6',
//   redFg:     '#843C0C',
//   alt:       '#F2F7FC',
//   grey:      '#888888',
//   lightGrey: '#DDDDDD',
//   white:     '#FFFFFF',
//   black:     '#111111',
//   purple:    '#7030A0',
//   orange:    '#ED7D31',
// };

// /* ============================================================
//    🛠️  HELPERS
// ============================================================ */
// function fmtNum(v, decimals = 2) {
//   if (v == null || v === '') return '—';
//   const n = Number(v);
//   if (isNaN(n)) return String(v);
//   return decimals === 0
//     ? n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
//     : n.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// }

// function fmtMin(m) {
//   if (!m) return '0h 0m';
//   const h  = Math.floor(Math.abs(m) / 60);
//   const mn = Math.abs(m) % 60;
//   return `${h}h ${mn}m`;
// }

// function periodLabel(report) {
//   const p = report.period || {};
//   if (p.month) return `${String(p.month).padStart(2,'0')}/${p.year}`;
//   return String(p.year || '');
// }

// function branchLabel(report) {
//   const b = report.branchId;
//   return (!b || b === 'all') ? 'All Branches' : `Branch: ${b}`;
// }

// function formatPayrollStatus(status) {
//   switch (status) {
//     case 'approved':      return 'APPROVED';
//     case 'draft':         return 'DRAFT';
//     case 'not_generated': return 'NOT GENERATED';
//     default:              return status || '—';
//   }
// }

// function payrollStatusColor(status) {
//   switch (status) {
//     case 'approved':      return C.green;
//     case 'draft':         return C.yellow;
//     case 'not_generated': return C.red;
//     default:              return C.alt;
//   }
// }

// const MONTH_NAMES = [
//   '','January','February','March','April','May','June',
//   'July','August','September','October','November','December'
// ];

// /* ============================================================
//    📐  CORE TABLE RENDERER
//    ✅ Per-cell background support for status coloring
// ============================================================ */
// /**
//  * @param {object[]} rows  — each row is either string[] or {cells, rowBg}
//  *   cell can be string | {value, align, color, bg}
//  */
// function drawTable(doc, x, y, headers, rows, colWidths, opts = {}) {
//   const {
//     headerBg  = C.navy,
//     headerFg  = C.white,
//     altBg     = C.alt,
//     rowHeight = 17,
//     fontSize  = 7.5,
//     boldLast  = false,   // bold last row (totals)
//   } = opts;

//   const totalW = colWidths.reduce((a, b) => a + b, 0);

//   /* ── Header ── */
//   doc.rect(x, y, totalW, rowHeight).fill(headerBg);
//   doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(headerFg);

//   let cx = x;
//   headers.forEach((h, i) => {
//     doc.text(String(h), cx + 2, y + (rowHeight - fontSize) / 2 - 1, {
//       width: colWidths[i] - 4, align: 'center', lineBreak: false,
//     });
//     cx += colWidths[i];
//   });
//   y += rowHeight;

//   /* ── Data rows ── */
//   rows.forEach((row, ri) => {
//     const isLast     = ri === rows.length - 1;
//     const isArray    = Array.isArray(row);
//     const cells      = isArray ? row : row.cells;
//     const rowBg      = isArray ? (ri % 2 === 0 ? C.white : altBg) : (row.rowBg || C.white);
//     const isBoldRow  = boldLast && isLast;

//     // Row background
//     doc.rect(x, y, totalW, rowHeight).fill(rowBg);

//     cx = x;
//     cells.forEach((cell, ci) => {
//       const isObj   = cell && typeof cell === 'object' && !Array.isArray(cell);
//       const val     = isObj ? (cell.value ?? '') : (cell ?? '');
//       const align   = isObj ? (cell.align || 'center') : 'center';
//       const fg      = isObj ? (cell.color || C.black)  : C.black;
//       const cellBg  = isObj ? cell.bg : null;

//       if (cellBg) {
//         doc.rect(cx, y, colWidths[ci], rowHeight).fill(cellBg);
//       }

//       doc.font(isBoldRow ? 'Helvetica-Bold' : 'Helvetica')
//          .fontSize(fontSize)
//          .fillColor(fg)
//          .text(String(val), cx + 2, y + (rowHeight - fontSize) / 2 - 1, {
//            width: colWidths[ci] - 4, align, lineBreak: false,
//          });

//       cx += colWidths[ci];
//     });

//     // Row border
//     doc.rect(x, y, totalW, rowHeight).stroke(C.lightGrey);
//     y += rowHeight;
//   });

//   // Outer border
//   doc.rect(x, y - rowHeight * rows.length - rowHeight, totalW,
//            rowHeight * (rows.length + 1)).stroke('#999999');

//   return y + 6;
// }

// /* ============================================================
//    📝  SECTION HEADING
// ============================================================ */
// function sectionHeading(doc, text, y, subText) {
//   doc.font('Helvetica-Bold').fontSize(12).fillColor(C.navy).text(text, 40, y);
//   y += 16;
//   doc.moveTo(40, y).lineTo(doc.page.width - 40, y)
//      .strokeColor(C.blue).lineWidth(1.5).stroke();
//   y += 8;
//   if (subText) {
//     doc.font('Helvetica').fontSize(8).fillColor(C.grey).text(subText, 40, y);
//     y += 12;
//   }
//   return y;
// }

// /* ============================================================
//    📋  KPI PAIR TABLE  (2-column layout)
// ============================================================ */
// function drawKpiTable(doc, x, y, leftKpis, rightKpis, colW = 230, gap = 20) {
//   const rowH = 17;
//   const total = Math.max(leftKpis.length, rightKpis.length);

//   for (let i = 0; i < total; i++) {
//     const bg = i % 2 === 0 ? C.white : C.alt;

//     // Left side
//     doc.rect(x, y, colW, rowH).fill(bg);
//     // Right side
//     doc.rect(x + colW + gap, y, colW, rowH).fill(bg);

//     const [lLabel = '', lVal = ''] = leftKpis[i]  || [];
//     const [rLabel = '', rVal = ''] = rightKpis[i] || [];

//     // Left label
//     doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
//        .text(String(lLabel), x + 5, y + (rowH - 8) / 2 - 1,
//              { width: colW - 70, lineBreak: false });
//     // Left value
//     doc.font('Helvetica').fontSize(8).fillColor(C.navy)
//        .text(String(lVal), x + colW - 65, y + (rowH - 8) / 2 - 1,
//              { width: 60, align: 'right', lineBreak: false });

//     // Right label
//     doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
//        .text(String(rLabel), x + colW + gap + 5, y + (rowH - 8) / 2 - 1,
//              { width: colW - 70, lineBreak: false });
//     // Right value
//     doc.font('Helvetica').fontSize(8).fillColor(C.navy)
//        .text(String(rVal), x + colW * 2 + gap - 65, y + (rowH - 8) / 2 - 1,
//              { width: 60, align: 'right', lineBreak: false });

//     y += rowH;
//   }

//   // Borders
//   doc.rect(x, y - rowH * total, colW, rowH * total).stroke('#CCCCCC');
//   doc.rect(x + colW + gap, y - rowH * total, colW, rowH * total).stroke('#CCCCCC');

//   return y + 10;
// }

// /* ============================================================
//    PAGE 1: COVER
// ============================================================ */
// function buildCoverPage(doc, report) {
//   const t      = report.totals || {};
//   const pageW  = doc.page.width;
//   const marginL = 40;
//   const usableW = pageW - marginL * 2;
//   const isYear  = !!report.months;

//   /* ── Dark header band ── */
//   doc.rect(0, 0, pageW, 110).fill(C.navy);

//   doc.font('Helvetica-Bold').fontSize(22).fillColor(C.white)
//      .text('COMPANY ATTENDANCE & PAYROLL REPORT', marginL, 30,
//            { align: 'center', width: usableW });
//   doc.font('Helvetica').fontSize(12).fillColor(C.lblue)
//      .text(
//        isYear ? `Annual Report — ${periodLabel(report)}` : `Monthly Report — ${periodLabel(report)}`,
//        marginL, 72, { align: 'center', width: usableW }
//      );

//   let y = 135;

//   /* ── Subtitle line ── */
//   doc.font('Helvetica').fontSize(10).fillColor(C.grey)
//      .text(`${branchLabel(report)}    |    ${report.meta?.payrollApprovedOnly ? 'Approved Payroll Only' : 'All Payroll Runs'}`,
//            marginL, y, { align: 'center', width: usableW });
//   y += 30;

//   /* ── Quick stats box (6 tiles) ── */
//   const empCount = report.meta?.totalUsersIncluded ?? (report.employees?.length ?? 0);
//   const tiles = [
//     { label: 'Employees',       value: fmtNum(empCount, 0),         color: C.navy  },
//     { label: 'Working Days',    value: fmtNum(t.workingDays, 0),    color: C.blue  },
//     { label: 'Absent Days',     value: fmtNum(t.absentDays, 0),     color: '#C00000' },
//     { label: 'Net Payroll',     value: fmtNum(t.netSalary),         color: C.navy  },
//     { label: 'Total Overtime',  value: fmtNum(t.overtimeTotal),     color: C.purple },
//     { label: 'Total Bonus',     value: fmtNum(t.bonusTotal),        color: C.greenFg },
//   ];

//   const tileW   = (usableW - 10 * 2) / 3;
//   const tileH   = 56;
//   const tileGap = 10;
//   let tx = marginL;
//   let ty = y;

//   tiles.forEach((tile, i) => {
//     if (i === 3) { tx = marginL; ty += tileH + tileGap; }
//     doc.rect(tx, ty, tileW, tileH).fill(C.alt).stroke(C.lightGrey);
//     doc.font('Helvetica-Bold').fontSize(16).fillColor(tile.color)
//        .text(tile.value, tx + 4, ty + 8, { width: tileW - 8, align: 'center' });
//     doc.font('Helvetica').fontSize(8).fillColor(C.grey)
//        .text(tile.label, tx + 4, ty + tileH - 18, { width: tileW - 8, align: 'center' });
//     tx += tileW + tileGap;
//   });

//   y = ty + tileH + 24;

//   /* ── Generation info ── */
//   const genAt = new Date(report.meta?.generatedAt || new Date()).toLocaleString('en-GB');
//   doc.font('Helvetica').fontSize(8).fillColor(C.grey)
//      .text(`Generated: ${genAt}    |    Employees skipped (no approved payroll): ${report.meta?.totalUsersSkipped ?? 0}`,
//            marginL, y, { align: 'center', width: usableW });
// }

// /* ============================================================
//    PAGE 2: KPI SUMMARY
// ============================================================ */
// function buildSummaryPage(doc, report) {
//   const t = report.totals || {};

//   let y = sectionHeading(doc, 'Attendance Summary', 40);

//   const attLeft = [
//     ['Working Days',      fmtNum(t.workingDays, 0)],
//     ['Absent Days',       fmtNum(t.absentDays, 0)],
//     ['Paid Leave Days',   fmtNum(t.paidLeaveDays, 0)],
//     ['Unpaid Leave Days', fmtNum(t.unpaidLeaveDays, 0)],
//     ['Holiday Days',      fmtNum(t.holidayDays, 0)],
//     ['Total Late',        fmtMin(t.totalLateMinutes)],
//     ['Total Early Leave', fmtMin(t.totalEarlyLeaveMinutes)],
//     ['Transit Ded. (min)',fmtMin(t.totalTransitDeductionMinutes)],
//   ];
//   const attRight = [
//     ['Remote Days',          fmtNum(t.remoteWorkDays, 0)],
//     ['Onsite Days',          fmtNum(t.onsiteWorkDays, 0)],
//     ['Invalid Days',         fmtNum(t.invalidDays, 0)],
//     ['Expected Work Days',   fmtNum(t.expectedWorkingDays, 0)],
//     ['Actual Work Days',     fmtNum(t.actualWorkingDays, 0)],
//     ['Early Arrivals',       fmtMin(t.totalEarlyArrivalMinutes)],
//     ['Late Departures',      fmtMin(t.totalLateDepartureMinutes)],
//     ['', ''],
//   ];

//   y = drawKpiTable(doc, 40, y, attLeft, attRight);
//   y += 14;
//   y = sectionHeading(doc, 'Payroll Summary', y);

//   const payLeft = [
//     ['Base Salary',          fmtNum(t.baseSalary)],
//     ['Net Salary',           fmtNum(t.netSalary)],
//     ['Total Deductions',     fmtNum(t.totalDeductions)],
//     ['  ↳ Absence',         fmtNum(t.absenceDeduction)],
//     ['  ↳ Late',            fmtNum(t.lateDeduction)],
//     ['  ↳ Early Leave',     fmtNum(t.earlyDeduction)],
//     ['  ↳ Transit',         fmtNum(t.transitDeduction)],
//   ];
//   const payRight = [
//     ['Total Overtime',       fmtNum(t.overtimeTotal)],
//     ['Total Bonus',          fmtNum(t.bonusTotal)],
//     ['Employees Included',   fmtNum(report.meta?.totalUsersIncluded, 0)],
//     ['Employees Skipped',    fmtNum(report.meta?.totalUsersSkipped, 0)],
//     ['Payroll Approved Only', report.meta?.payrollApprovedOnly ? 'Yes' : 'No'],
//     ['', ''],
//     ['', ''],
//   ];

//   y = drawKpiTable(doc, 40, y, payLeft, payRight);
//   return y;
// }

// /* ============================================================
//    PAGE 3: RANKINGS
// ============================================================ */
// function buildRankingsPage(doc, report) {
//   const rankings = report.rankings || {};
//   let y = sectionHeading(doc, 'Rankings', 40);
//   const pageH   = doc.page.height;
//   const marginL = 40;

//   function drawRanking(title, items, cols) {
//     if (!items?.length) return;
//     if (y > pageH - 130) { doc.addPage(); y = 40; }

//     doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.blue).text(title, marginL, y);
//     y += 14;

//     const headers  = cols.map(c => c.header);
//     const widths   = cols.map(c => c.width);
//     const rows     = items.map((item, i) => {
//       return cols.map((c, ci) => {
//         if (ci === 0) return String(i + 1);
//         const val = item[c.key];
//         return c.fmt ? c.fmt(val) : String(val ?? '—');
//       });
//     });

//     y = drawTable(doc, marginL, y, headers, rows, widths, { rowHeight: 16, fontSize: 8 });
//     y += 6;
//   }

//   drawRanking('🕐 Top Late Employees', rankings.topLate, [
//     { header:'#', key:'_r', width:28 },
//     { header:'Name', key:'name', width:200 },
//     { header:'Late (min)', key:'totalLateMinutes', width:80, fmt: v => fmtNum(v, 0) },
//     { header:'(h:m)', key:'totalLateMinutes', width:70, fmt: v => fmtMin(v) },
//   ]);

//   drawRanking('❌ Top Absent Employees', rankings.topAbsent, [
//     { header:'#', key:'_r', width:28 },
//     { header:'Name', key:'name', width:200 },
//     { header:'Absent Days', key:'absentDays', width:100, fmt: v => fmtNum(v, 0) },
//   ]);

//   drawRanking('⭐ Most Committed Employees', rankings.topCommitted, [
//     { header:'#', key:'_r', width:28 },
//     { header:'Name', key:'name', width:200 },
//     { header:'Working Days', key:'workingDays', width:80, fmt: v => fmtNum(v, 0) },
//     { header:'Score', key:'score', width:70, fmt: v => fmtNum(v, 2) },
//   ]);

//   drawRanking('⏱️ Top Overtime Employees', rankings.topOvertime, [
//     { header:'#', key:'_r', width:28 },
//     { header:'Name', key:'name', width:200 },
//     { header:'OT Amount', key:'overtimeTotal', width:100, fmt: v => fmtNum(v) },
//   ]);

//   drawRanking('🎁 Top Bonus Receivers', rankings.topBonus, [
//     { header:'#', key:'_r', width:28 },
//     { header:'Name', key:'name', width:200 },
//     { header:'Bonus Amount', key:'bonusTotal', width:100, fmt: v => fmtNum(v) },
//   ]);
// }

// /* ============================================================
//    PAGE 4: EMPLOYEES TABLE
//    ✅ Two sub-tables per employee (landscape A4):
//       Pass A: Identity + Attendance
//       Pass B: Deductions + Payroll
// ============================================================ */
// function buildEmployeesPage(doc, report) {
//   const employees = report.employees || [];
//   if (!employees.length) return;

//   const pageH   = doc.page.height;
//   const marginL = 40;
//   const CHUNK   = 25;

//   /* ── Pass A: Attendance ── */
//   let y = sectionHeading(doc, 'Employee Details — Attendance', 40,
//     `${employees.length} employee(s) · ${branchLabel(report)} · ${periodLabel(report)}`);

//   const attHeaders = [
//     '#','Name','Branch / Dept',
//     'Work Days','Absent','Paid Lv','Unpaid Lv',
//     'Remote','Onsite','Late(min)','Early(min)','Late Days','Transit(min)',
//   ];
//   const attWidths = [22, 110, 90, 44, 40, 40, 44, 38, 38, 48, 50, 48, 58];

//   const attRows = employees.map((emp, i) => {
//     const m  = emp.metrics || {};
//     const br = [
//       ...(emp.branches    || []).map(b => b.name),
//       ...(emp.departments || []).map(d => d.name),
//     ].join(' / ') || '—';
//     const p = emp.payroll || {};

//     return [
//       String(i + 1),
//       emp.name || '—',
//       br,
//       fmtNum(m.workingDays, 0),
//       { value: fmtNum(m.absentDays, 0),
//         color: (m.absentDays || 0) >= 3 ? '#C00000' : C.black,
//         bg:    (m.absentDays || 0) >= 3 ? C.red     : null },
//       fmtNum(m.paidLeaveDays, 0),
//       fmtNum(m.unpaidLeaveDays, 0),
//       fmtNum(m.remoteWorkDays, 0),
//       fmtNum(m.onsiteWorkDays, 0),
//       fmtNum(m.totalLateMinutes, 0),
//       fmtNum(m.totalEarlyLeaveMinutes, 0),
//       fmtNum(p.details?.lateDeductionDays, 0),
//       fmtNum(m.totalTransitDeductionMinutes, 0),
//     ];
//   });

//   for (let i = 0; i < attRows.length; i += CHUNK) {
//     y = drawTable(doc, marginL, y, attHeaders, attRows.slice(i, i + CHUNK),
//                   attWidths, { rowHeight: 16, fontSize: 7.5 });
//     if (i + CHUNK < attRows.length) { doc.addPage(); y = 40; }
//   }

//   /* ── Pass B: Payroll ── */
//   doc.addPage();
//   y = sectionHeading(doc, 'Employee Details — Payroll', 40,
//     `${employees.length} employee(s) · ${periodLabel(report)}`);

//   const payHeaders = [
//     '#','Name',
//     'Base Salary','Daily Rate','Hourly Rate',
//     'Absence Ded.','Late Ded.','Early Ded.','Transit Ded.','Total Ded.',
//     'Overtime','Bonus','Net Salary','Status',
//   ];
//   const payWidths = [22, 100, 58, 48, 48, 52, 48, 48, 52, 52, 48, 44, 58, 52];

//   const payRows = employees.map((emp, i) => {
//     const p  = emp.payroll || {};
//     const st = emp.payrollStatus || 'not_generated';
//     return [
//       String(i + 1),
//       emp.name || '—',
//       fmtNum(p.baseSalary),
//       fmtNum(p.dailySalary),
//       fmtNum(p.hourlySalary),
//       fmtNum(p.deductions?.absence),
//       fmtNum(p.deductions?.late),
//       fmtNum(p.deductions?.earlyLeave),
//       fmtNum(p.deductions?.transit),
//       { value: fmtNum(p.deductions?.total),
//         color: (p.deductions?.total || 0) > 0 ? '#C00000' : C.black },
//       { value: fmtNum(p.overtime?.total),
//         color: (p.overtime?.total || 0) > 0 ? C.purple : C.black },
//       { value: fmtNum(p.bonus?.total),
//         color: (p.bonus?.total || 0) > 0 ? C.greenFg : C.black },
//       { value: fmtNum(p.netSalary),
//         color: C.navy, align: 'right' },
//       { value: formatPayrollStatus(st),
//         bg:    payrollStatusColor(st),
//         color: st === 'approved' ? C.greenFg
//              : st === 'draft'    ? C.yellowFg : C.redFg,
//         align: 'center' },
//     ];
//   });

//   for (let i = 0; i < payRows.length; i += CHUNK) {
//     y = drawTable(doc, marginL, y, payHeaders, payRows.slice(i, i + CHUNK),
//                   payWidths, { rowHeight: 16, fontSize: 7.5 });
//     if (i + CHUNK < payRows.length) { doc.addPage(); y = 40; }
//   }
// }

// /* ============================================================
//    PAGE 5: MONTHLY OVERVIEW (year only)
// ============================================================ */
// function buildMonthlyPage(doc, report) {
//   if (!report.months?.length) return;

//   doc.addPage();
//   let y = sectionHeading(doc, 'Month-by-Month Breakdown', 40,
//     `Annual report ${report.period?.year}`);

//   const headers = [
//     'Month','Work Days','Absent','Paid Lv','Unpaid Lv','Late(min)',
//     'Early(min)','Base Salary','Abs.Ded.','Late Ded.','Total Ded.','Overtime','Bonus','Net Salary',
//   ];
//   const widths = [72, 50, 44, 44, 52, 48, 52, 64, 58, 58, 60, 52, 48, 64];

//   const dataRows = report.months
//     .filter(mo => !mo.error)
//     .map((mo, i) => {
//       const t2 = mo.totals || {};
//       const isLast = false;
//       return [
//         MONTH_NAMES[mo.month] || `Month ${mo.month}`,
//         fmtNum(t2.workingDays, 0),
//         fmtNum(t2.absentDays, 0),
//         fmtNum(t2.paidLeaveDays, 0),
//         fmtNum(t2.unpaidLeaveDays, 0),
//         fmtNum(t2.totalLateMinutes, 0),
//         fmtNum(t2.totalEarlyLeaveMinutes, 0),
//         fmtNum(t2.baseSalary),
//         fmtNum(t2.absenceDeduction),
//         fmtNum(t2.lateDeduction),
//         fmtNum(t2.totalDeductions),
//         fmtNum(t2.overtimeTotal),
//         fmtNum(t2.bonusTotal),
//         fmtNum(t2.netSalary),
//       ];
//     });

//   // Totals row
//   const tY = report.totals || {};
//   const totalsRow = {
//     rowBg: C.yellow,
//     cells: [
//       { value:'TOTAL', align:'center', color: C.yellowFg },
//       fmtNum(tY.workingDays, 0), fmtNum(tY.absentDays, 0),
//       fmtNum(tY.paidLeaveDays, 0), fmtNum(tY.unpaidLeaveDays, 0),
//       fmtNum(tY.totalLateMinutes, 0), fmtNum(tY.totalEarlyLeaveMinutes, 0),
//       fmtNum(tY.baseSalary),
//       fmtNum(tY.absenceDeduction),
//       fmtNum(tY.lateDeduction),
//       fmtNum(tY.totalDeductions),
//       fmtNum(tY.overtimeTotal),
//       fmtNum(tY.bonusTotal),
//       { value: fmtNum(tY.netSalary), color: C.navy, align:'right' },
//     ].map(v => typeof v === 'string' ? { value: v, align:'center', color: C.yellowFg } : v),
//   };

//   y = drawTable(doc, 40, y, headers, [...dataRows, totalsRow], widths,
//                 { rowHeight: 17, fontSize: 7.5, boldLast: true });
// }

// /* ============================================================
//    PAGE 6: SKIPPED EMPLOYEES
// ============================================================ */
// function buildSkippedPage(doc, report) {
//   const skipped = report.skipped;
//   if (!skipped?.length) return;

//   doc.addPage();
//   let y = sectionHeading(doc, `Skipped Employees (${skipped.length})`, 40,
//     'These employees were excluded — no approved payroll found for this period.');

//   const rows = skipped.map((s, i) => [
//     String(i + 1),
//     s.name || '—',
//     s.userId || '—',
//     formatPayrollStatus(s.reason) || 'no_approved_payroll',
//   ]);

//   y = drawTable(doc, 40, y,
//     ['#', 'Name', 'User ID', 'Reason'],
//     rows,
//     [28, 220, 160, 120],
//     { rowHeight: 17, fontSize: 8, headerBg: C.orange }
//   );
// }

// /* ============================================================
//    🚀  MAIN EXPORT
// ============================================================ */
// async function generateCompanyPdf(report, outputPath) {
//   return new Promise((resolve, reject) => {
//     const doc = new PDFDocument({
//       size:    'A4',
//       layout:  'landscape',
//       margins: { top: 40, bottom: 40, left: 40, right: 40 },
//     });

//     const stream = fs.createWriteStream(outputPath);
//     doc.pipe(stream);
//     stream.on('close',  resolve);
//     stream.on('error',  reject);

//     /* ── PAGE 1: Cover ── */
//     buildCoverPage(doc, report);

//     /* ── PAGE 2: KPI Summary ── */
//     doc.addPage();
//     buildSummaryPage(doc, report);

//     /* ── PAGE 3: Rankings ── */
//     doc.addPage();
//     buildRankingsPage(doc, report);

//     /* ── PAGE 4: Employees ── */
//     buildEmployeesPage(doc, report);

//     /* ── PAGE 5: Monthly breakdown (year only) ── */
//     buildMonthlyPage(doc, report);

//     /* ── PAGE 6: Skipped (if any) ── */
//     buildSkippedPage(doc, report);

//     doc.end();
//   });
// }

// module.exports = generateCompanyPdf;



/**
 * helpers/reports/generateCompanyPdf.js
 * ✅ Fully aligned with generateCompanyExcel.js
 *
 * Pages:
 *  1. Cover
 *  2. KPI Summary  (Attendance + Payroll)
 *  3. Rankings
 *  4A. Employees — Attendance pass
 *  4B. Employees — Payroll pass
 *  5. Monthly Breakdown (year only)
 *  6. Skipped Employees (if any)
 */

const PDFDocument = require('pdfkit');
const fs          = require('fs');

/* ============================================================
   🎨  THEME
============================================================ */
const C = {
  navy:      '#1F3864',
  blue:      '#2F75B6',
  lblue:     '#D6E4F7',
  yellow:    '#FFF2CC',
  yellowFg:  '#7F6000',
  green:     '#E2EFDA',
  greenFg:   '#375623',
  red:       '#FCE4D6',
  redFg:     '#843C0C',
  alt:       '#F2F7FC',
  grey:      '#888888',
  lightGrey: '#DDDDDD',
  white:     '#FFFFFF',
  black:     '#111111',
  purple:    '#7030A0',
  orange:    '#ED7D31',
};

/* ============================================================
   🛠️  HELPERS
============================================================ */
function fmtNum(v, decimals = 2) {
  if (v == null || v === '' || v === undefined) return '—';
  const n = Number(v);
  if (isNaN(n)) return '—';  // ✅ بدل String(v) — يرجع dash بدل NaN
  return decimals === 0
    ? n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : n.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function fmtMin(m) {
  if (!m) return '0h 0m';
  const h  = Math.floor(Math.abs(m) / 60);
  const mn = Math.abs(m) % 60;
  return `${h}h ${mn}m`;
}

function periodLabel(report) {
  const p = report.period || {};
  if (p.month) return `${String(p.month).padStart(2,'0')}/${p.year}`;
  return String(p.year || '');
}

function branchLabel(report) {
  const b = report.branchId;
  return (!b || b === 'all') ? 'All Branches' : `Branch: ${b}`;
}

function formatPayrollStatus(status) {
  switch (status) {
    case 'approved':      return 'APPROVED';
    case 'draft':         return 'DRAFT';
    case 'not_generated': return 'NOT GENERATED';
    default:              return status || '—';
  }
}

function payrollStatusColor(status) {
  switch (status) {
    case 'approved':      return C.green;
    case 'draft':         return C.yellow;
    case 'not_generated': return C.red;
    default:              return C.alt;
  }
}

function payrollStatusFg(status) {
  switch (status) {
    case 'approved':      return C.greenFg;
    case 'draft':         return C.yellowFg;
    default:              return C.redFg;
  }
}

const MONTH_NAMES = [
  '','January','February','March','April','May','June',
  'July','August','September','October','November','December'
];

/* ============================================================
   📐  CORE TABLE RENDERER
============================================================ */
function drawTable(doc, x, y, headers, rows, colWidths, opts = {}) {
  const {
    headerBg  = C.navy,
    headerFg  = C.white,
    altBg     = C.alt,
    rowHeight = 17,
    fontSize  = 7.5,
    boldLast  = false,
  } = opts;

  const totalW = colWidths.reduce((a, b) => a + b, 0);

  /* ── Header ── */
  doc.rect(x, y, totalW, rowHeight).fill(headerBg);
  doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(headerFg);

  let cx = x;
  headers.forEach((h, i) => {
    doc.text(String(h), cx + 2, y + (rowHeight - fontSize) / 2 - 1, {
      width: colWidths[i] - 4, align: 'center', lineBreak: false,
    });
    cx += colWidths[i];
  });
  y += rowHeight;

  /* ── Data rows ── */
  rows.forEach((row, ri) => {
    const isLast  = ri === rows.length - 1;
    const isArray = Array.isArray(row);
    const cells   = isArray ? row : row.cells;
    const rowBg   = isArray
      ? (ri % 2 === 0 ? C.white : altBg)
      : (row.rowBg || C.white);
    const isBold  = boldLast && isLast;

    doc.rect(x, y, totalW, rowHeight).fill(rowBg);

    cx = x;
    cells.forEach((cell, ci) => {
      const isObj  = cell && typeof cell === 'object' && !Array.isArray(cell);
      const val    = isObj ? (cell.value ?? '') : (cell ?? '');
      const align  = isObj ? (cell.align  || 'center') : 'center';
      const fg     = isObj ? (cell.color  || C.black)  : C.black;
      const cellBg = isObj ? cell.bg : null;

      if (cellBg) {
        doc.rect(cx, y, colWidths[ci], rowHeight).fill(cellBg);
      }

      doc.font(isBold ? 'Helvetica-Bold' : 'Helvetica')
         .fontSize(fontSize)
         .fillColor(fg)
         .text(String(val), cx + 2, y + (rowHeight - fontSize) / 2 - 1, {
           width: colWidths[ci] - 4, align, lineBreak: false,
         });

      cx += colWidths[ci];
    });

    doc.rect(x, y, totalW, rowHeight).stroke(C.lightGrey);
    y += rowHeight;
  });

  doc.rect(x, y - rowHeight * rows.length - rowHeight, totalW,
           rowHeight * (rows.length + 1)).stroke('#999999');

  return y + 6;
}

/* ============================================================
   📝  SECTION HEADING
============================================================ */
function sectionHeading(doc, text, y, subText) {
  doc.font('Helvetica-Bold').fontSize(12).fillColor(C.navy).text(text, 40, y);
  y += 16;
  doc.moveTo(40, y).lineTo(doc.page.width - 40, y)
     .strokeColor(C.blue).lineWidth(1.5).stroke();
  y += 8;
  if (subText) {
    doc.font('Helvetica').fontSize(8).fillColor(C.grey).text(subText, 40, y);
    y += 12;
  }
  return y;
}

/* ============================================================
   📋  KPI PAIR TABLE
============================================================ */
function drawKpiTable(doc, x, y, leftKpis, rightKpis, colW = 230, gap = 20) {
  const rowH = 17;
  const total = Math.max(leftKpis.length, rightKpis.length);

  for (let i = 0; i < total; i++) {
    const bg = i % 2 === 0 ? C.white : C.alt;
    doc.rect(x, y, colW, rowH).fill(bg);
    doc.rect(x + colW + gap, y, colW, rowH).fill(bg);

    const [lLabel = '', lVal = ''] = leftKpis[i]  || [];
    const [rLabel = '', rVal = ''] = rightKpis[i] || [];

    doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
       .text(String(lLabel), x + 5, y + (rowH - 8) / 2 - 1,
             { width: colW - 70, lineBreak: false });
    doc.font('Helvetica').fontSize(8).fillColor(C.navy)
       .text(String(lVal), x + colW - 65, y + (rowH - 8) / 2 - 1,
             { width: 60, align: 'right', lineBreak: false });

    doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
       .text(String(rLabel), x + colW + gap + 5, y + (rowH - 8) / 2 - 1,
             { width: colW - 70, lineBreak: false });
    doc.font('Helvetica').fontSize(8).fillColor(C.navy)
       .text(String(rVal), x + colW * 2 + gap - 65, y + (rowH - 8) / 2 - 1,
             { width: 60, align: 'right', lineBreak: false });

    y += rowH;
  }

  doc.rect(x, y - rowH * total, colW, rowH * total).stroke('#CCCCCC');
  doc.rect(x + colW + gap, y - rowH * total, colW, rowH * total).stroke('#CCCCCC');

  return y + 10;
}

/* ============================================================
   PAGE 1: COVER
============================================================ */
function buildCoverPage(doc, report) {
  const t       = report.totals || {};
  const pageW   = doc.page.width;
  const marginL = 40;
  const usableW = pageW - marginL * 2;
  const isYear  = !!report.months;

  doc.rect(0, 0, pageW, 110).fill(C.navy);
  doc.font('Helvetica-Bold').fontSize(22).fillColor(C.white)
     .text('COMPANY ATTENDANCE & PAYROLL REPORT', marginL, 30,
           { align: 'center', width: usableW });
  doc.font('Helvetica').fontSize(12).fillColor(C.lblue)
     .text(
       isYear ? `Annual Report — ${periodLabel(report)}` : `Monthly Report — ${periodLabel(report)}`,
       marginL, 72, { align: 'center', width: usableW }
     );

  let y = 135;

  doc.font('Helvetica').fontSize(10).fillColor(C.grey)
     .text(
       `${branchLabel(report)}    |    ${report.meta?.payrollApprovedOnly ? 'Approved Payroll Only' : 'All Payroll Runs'}`,
       marginL, y, { align: 'center', width: usableW }
     );
  y += 30;

  const empCount = report.meta?.totalUsersIncluded ?? (report.employees?.length ?? 0);
  const tiles = [
    { label: 'Employees',      value: fmtNum(empCount, 0),      color: C.navy    },
    { label: 'Working Days',   value: fmtNum(t.workingDays, 0), color: C.blue    },
    { label: 'Absent Days',    value: fmtNum(t.absentDays, 0),  color: '#C00000' },
    { label: 'Net Payroll',    value: fmtNum(t.netSalary),      color: C.navy    },
    { label: 'Total Overtime', value: fmtNum(t.overtimeTotal),  color: C.purple  },
    { label: 'Total Bonus',    value: fmtNum(t.bonusTotal),     color: C.greenFg },
  ];

  const tileW   = (usableW - 10 * 2) / 3;
  const tileH   = 56;
  const tileGap = 10;
  let tx = marginL, ty = y;

  tiles.forEach((tile, i) => {
    if (i === 3) { tx = marginL; ty += tileH + tileGap; }
    doc.rect(tx, ty, tileW, tileH).fill(C.alt).stroke(C.lightGrey);
    doc.font('Helvetica-Bold').fontSize(16).fillColor(tile.color)
       .text(tile.value, tx + 4, ty + 8, { width: tileW - 8, align: 'center' });
    doc.font('Helvetica').fontSize(8).fillColor(C.grey)
       .text(tile.label, tx + 4, ty + tileH - 18, { width: tileW - 8, align: 'center' });
    tx += tileW + tileGap;
  });

  y = ty + tileH + 24;

  const genAt = new Date(report.meta?.generatedAt || new Date()).toLocaleString('en-GB', { timeZone: 'UTC' });
  doc.font('Helvetica').fontSize(8).fillColor(C.grey)
     .text(
       `Generated: ${genAt}    |    Employees skipped (no approved payroll): ${report.meta?.totalUsersSkipped ?? 0}`,
       marginL, y, { align: 'center', width: usableW }
     );
}

/* ============================================================
   PAGE 2: KPI SUMMARY
============================================================ */
function buildSummaryPage(doc, report) {
  const t = report.totals || {};
  let y = sectionHeading(doc, 'Attendance Summary', 40);

  const attLeft = [
    ['Working Days',       fmtNum(t.workingDays, 0)],
    ['Absent Days',        fmtNum(t.absentDays, 0)],
    ['Paid Leave Days',    fmtNum(t.paidLeaveDays, 0)],
    ['Unpaid Leave Days',  fmtNum(t.unpaidLeaveDays, 0)],
    ['Holiday Days',       fmtNum(t.holidayDays, 0)],
    ['Total Late',         fmtMin(t.totalLateMinutes)],
    ['Total Early Leave',  fmtMin(t.totalEarlyLeaveMinutes)],
    ['Transit Ded. (min)', fmtMin(t.totalTransitDeductionMinutes)],
  ];
  const attRight = [
    ['Remote Days',        fmtNum(t.remoteWorkDays, 0)],
    ['Onsite Days',        fmtNum(t.onsiteWorkDays, 0)],
    ['Expected Work Days', fmtNum(t.expectedWorkingDays, 0)],
    ['Actual Work Days',   fmtNum(t.actualWorkingDays, 0)],
    ['Early Arrivals',     fmtMin(t.totalEarlyArrivalMinutes)],
    ['Late Departures',    fmtMin(t.totalLateDepartureMinutes)],
    ['', ''],
    ['', ''],
  ];

  y = drawKpiTable(doc, 40, y, attLeft, attRight);
  y += 14;
  y = sectionHeading(doc, 'Payroll Summary', y);

  const payLeft = [
    ['Base Salary',      fmtNum(t.baseSalary)],
    ['Net Salary',       fmtNum(t.netSalary)],
    ['Total Deductions', fmtNum(t.totalDeductions)],
    ['  ↳ Absence',     fmtNum(t.absenceDeduction)],
    ['  ↳ Late',        fmtNum(t.lateDeduction)],
    ['  ↳ Early Leave', fmtNum(t.earlyDeduction)],
    ['  ↳ Transit',     fmtNum(t.transitDeduction)],
  ];
  const payRight = [
    ['Total Overtime',        fmtNum(t.overtimeTotal)],
    ['Total Bonus',           fmtNum(t.bonusTotal)],
    ['Employees Included',    fmtNum(report.meta?.totalUsersIncluded, 0)],
    ['Employees Skipped',     fmtNum(report.meta?.totalUsersSkipped, 0)],
    ['Payroll Approved Only', report.meta?.payrollApprovedOnly ? 'Yes' : 'No'],
    ['', ''],
    ['', ''],
  ];

  y = drawKpiTable(doc, 40, y, payLeft, payRight);
  return y;
}

/* ============================================================
   PAGE 3: RANKINGS
============================================================ */
function buildRankingsPage(doc, report) {
  const rankings = report.rankings || {};
  let y     = sectionHeading(doc, 'Rankings', 40);
  const pageH   = doc.page.height;
  const marginL = 40;

  function drawRanking(title, items, cols) {
    // ✅ Skip if no data
    if (!items?.length) return;
    if (y > pageH - 130) { doc.addPage(); y = 40; }

    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.blue).text(title, marginL, y);
    y += 14;

    const headers = cols.map(c => c.header);
    const widths  = cols.map(c => c.width);
    const rows    = items.map((item, i) =>
      cols.map((c, ci) => {
        if (ci === 0) return String(i + 1);
        const val = item[c.key];
        return c.fmt ? c.fmt(val) : String(val ?? '—');
      })
    );

    y = drawTable(doc, marginL, y, headers, rows, widths, { rowHeight: 16, fontSize: 8 });
    y += 6;
  }

  drawRanking('🕐 Top Late Employees', rankings.topLate, [
    { header: '#',         key: '_r',               width: 28 },
    { header: 'Name',      key: 'name',              width: 200 },
    { header: 'Late (min)',key: 'totalLateMinutes',  width: 80, fmt: v => fmtNum(v, 0) },
    { header: '(h:m)',     key: 'totalLateMinutes',  width: 70, fmt: v => fmtMin(v) },
  ]);

  drawRanking('❌ Top Absent Employees', rankings.topAbsent, [
    { header: '#',           key: '_r',         width: 28 },
    { header: 'Name',        key: 'name',        width: 200 },
    { header: 'Absent Days', key: 'absentDays',  width: 100, fmt: v => fmtNum(v, 0) },
  ]);

  drawRanking('⭐ Most Committed Employees', rankings.topCommitted, [
    { header: '#',            key: '_r',          width: 28 },
    { header: 'Name',         key: 'name',         width: 200 },
    { header: 'Working Days', key: 'workingDays',  width: 80, fmt: v => fmtNum(v, 0) },
    { header: 'Score',        key: 'score',        width: 70, fmt: v => fmtNum(v, 2) },
  ]);

  drawRanking('⏱️ Top Overtime Employees', rankings.topOvertime, [
    { header: '#',         key: '_r',            width: 28 },
    { header: 'Name',      key: 'name',           width: 200 },
    { header: 'OT Amount', key: 'overtimeTotal',  width: 100, fmt: v => fmtNum(v) },
  ]);

  drawRanking('🎁 Top Bonus Receivers', rankings.topBonus, [
    { header: '#',      key: '_r',          width: 28 },
    { header: 'Name',   key: 'name',         width: 200 },
    { header: 'Bonus',  key: 'bonusTotal',   width: 100, fmt: v => fmtNum(v) },
  ]);
}

/* ============================================================
   PAGE 4A: EMPLOYEES — ATTENDANCE PASS
   ✅ Aligned with Excel: #, Name, Department, Branch, ...
============================================================ */
function buildEmployeesAttendancePage(doc, report) {
  const employees = report.employees || [];
  if (!employees.length) return;

  const pageH   = doc.page.height;
  const marginL = 40;
  const CHUNK   = 25;

  let y = sectionHeading(doc, 'Employee Details — Attendance', 40,
    `${employees.length} employee(s) · ${branchLabel(report)} · ${periodLabel(report)}`);

  // ✅ Same columns as Excel: Department added, matches col order
  const headers = [
    '#', 'Name', 'Department', 'Branch',
    'Work Days', 'Absent', 'Paid Lv', 'Unpaid Lv',
    'Remote', 'Onsite',
    'Late(min)', 'Early(min)', 'Late Days', 'Transit(min)',
  ];
  const widths = [22, 90, 70, 70, 42, 40, 40, 44, 38, 38, 50, 52, 48, 58];

  const rows = employees.map((emp, i) => {
    const m    = emp.metrics || {};
    const p    = emp.payroll || {};
    const dept = (emp.departments || []).map(d => d.name).join(', ') || '—';
    const br   = (emp.branches    || []).map(b => b.name).join(', ') || '—';

    return [
      String(i + 1),
      emp.name || '—',
      dept,
      br,
      fmtNum(m.workingDays, 0),
      {
        value: fmtNum(m.absentDays, 0),
        color: (m.absentDays || 0) >= 3 ? '#C00000' : C.black,
        bg:    (m.absentDays || 0) >= 3 ? C.red     : null,
      },
      fmtNum(m.paidLeaveDays, 0),
      fmtNum(m.unpaidLeaveDays, 0),
      fmtNum(m.remoteWorkDays, 0),
      fmtNum(m.onsiteWorkDays, 0),
      fmtNum(m.totalLateMinutes, 0),
      fmtNum(m.totalEarlyLeaveMinutes, 0),
      fmtNum(p.details?.lateDeductionDays, 0),
      fmtNum(m.totalTransitDeductionMinutes, 0),
    ];
  });

  for (let i = 0; i < rows.length; i += CHUNK) {
    if (i > 0) { doc.addPage(); y = 40; }
    y = drawTable(doc, marginL, y, headers, rows.slice(i, i + CHUNK),
                  widths, { rowHeight: 16, fontSize: 7.5 });
  }
}

/* ============================================================
   PAGE 4B: EMPLOYEES — PAYROLL PASS
   ✅ Aligned with Excel: Daily Salary, Hourly Rate, each deduction separate
============================================================ */
function buildEmployeesPayrollPage(doc, report) {
  const employees = report.employees || [];
  if (!employees.length) return;

  const pageH   = doc.page.height;
  const marginL = 40;
  const CHUNK   = 25;

  doc.addPage();
  let y = sectionHeading(doc, 'Employee Details — Payroll', 40,
    `${employees.length} employee(s) · ${periodLabel(report)}`);

  // ✅ Same columns as Excel: Base, Daily, Hourly, each deduction, OT, Bonus, Net, Status
  const headers = [
    '#', 'Name',
    'Base Salary', 'Daily Rate', 'Hourly Rate',
    'Absence Ded.', 'Late Ded.', 'Early Ded.', 'Transit Ded.', 'Total Ded.',
    'Overtime', 'Bonus', 'Net Salary', 'Status',
  ];
  const widths = [22, 95, 56, 46, 46, 52, 48, 48, 52, 52, 46, 44, 58, 55];

  const rows = employees.map((emp, i) => {
    const p  = emp.payroll || {};
    const st = emp.payrollStatus || 'not_generated';

    return [
      String(i + 1),
      emp.name || '—',
      fmtNum(p.baseSalary),
      fmtNum(p.dailySalary),       // ✅ added
      fmtNum(p.hourlySalary),      // ✅ added
      fmtNum(p.deductions?.absence),
      fmtNum(p.deductions?.late),
      fmtNum(p.deductions?.earlyLeave),
      fmtNum(p.deductions?.transit),
      {
        value: fmtNum(p.deductions?.total),
        color: (p.deductions?.total || 0) > 0 ? '#C00000' : C.black,
      },
      {
        value: fmtNum(p.overtime?.total),
        color: (p.overtime?.total || 0) > 0 ? C.purple : C.black,
      },
      {
        value: fmtNum(p.bonus?.total),
        color: (p.bonus?.total || 0) > 0 ? C.greenFg : C.black,
      },
      { value: fmtNum(p.netSalary), color: C.navy, align: 'right' },
      {
        value: formatPayrollStatus(st),
        bg:    payrollStatusColor(st),
        color: payrollStatusFg(st),
        align: 'center',
      },
    ];
  });

  for (let i = 0; i < rows.length; i += CHUNK) {
    if (i > 0) { doc.addPage(); y = 40; }
    y = drawTable(doc, marginL, y, headers, rows.slice(i, i + CHUNK),
                  widths, { rowHeight: 16, fontSize: 7.5 });
  }
}

/* ============================================================
   PAGE 5: MONTHLY OVERVIEW (year only)
   ✅ Added Abs.Ded, Late Ded — aligned with Excel Monthly Overview
============================================================ */
function buildMonthlyPage(doc, report) {
  if (!report.months?.length) return;

  doc.addPage();
  let y = sectionHeading(doc, 'Month-by-Month Breakdown', 40,
    `Annual report ${report.period?.year}`);

  // ✅ Added Abs.Ded + Late Ded columns — same as Excel
  const headers = [
    'Month', 'Work Days', 'Absent', 'Paid Lv', 'Unpaid Lv',
    'Late(min)', 'Early(min)',
    'Base Salary', 'Abs.Ded.', 'Late Ded.', 'Total Ded.',
    'Overtime', 'Bonus', 'Net Salary',
  ];
  const widths = [68, 48, 42, 42, 50, 46, 50, 62, 56, 56, 58, 50, 46, 62];

  const dataRows = report.months
    .filter(mo => !mo.error)
    .map(mo => {
      const t = mo.totals || {};
      return [
        MONTH_NAMES[mo.month] || `Month ${mo.month}`,
        fmtNum(t.workingDays, 0),
        fmtNum(t.absentDays, 0),
        fmtNum(t.paidLeaveDays, 0),
        fmtNum(t.unpaidLeaveDays, 0),
        fmtNum(t.totalLateMinutes, 0),
        fmtNum(t.totalEarlyLeaveMinutes, 0),
        fmtNum(t.baseSalary),
        fmtNum(t.absenceDeduction),   // ✅ added
        fmtNum(t.lateDeduction),      // ✅ added
        fmtNum(t.totalDeductions),
        fmtNum(t.overtimeTotal),
        fmtNum(t.bonusTotal),
        fmtNum(t.netSalary),
      ];
    });

  // Totals row — styled yellow like Excel
  const tY = report.totals || {};
  const totalsRow = {
    rowBg: C.yellow,
    cells: [
      { value: 'TOTAL', align: 'center', color: C.yellowFg },
      fmtNum(tY.workingDays, 0),
      fmtNum(tY.absentDays, 0),
      fmtNum(tY.paidLeaveDays, 0),
      fmtNum(tY.unpaidLeaveDays, 0),
      fmtNum(tY.totalLateMinutes, 0),
      fmtNum(tY.totalEarlyLeaveMinutes, 0),
      fmtNum(tY.baseSalary),
      fmtNum(tY.absenceDeduction),   // ✅ added
      fmtNum(tY.lateDeduction),      // ✅ added
      fmtNum(tY.totalDeductions),
      fmtNum(tY.overtimeTotal),
      fmtNum(tY.bonusTotal),
      { value: fmtNum(tY.netSalary), color: C.navy, align: 'right' },
    ].map(v =>
      typeof v === 'string'
        ? { value: v, align: 'center', color: C.yellowFg }
        : v
    ),
  };

  y = drawTable(doc, 40, y, headers, [...dataRows, totalsRow], widths,
                { rowHeight: 17, fontSize: 7.5, boldLast: true });
}

/* ============================================================
   PAGE 6: DAY BREAKDOWN (optional)
   ✅ Field names aligned with Excel: totalLateMinutes etc.
============================================================ */
function buildDayBreakdownPage(doc, report) {
  const employees = report.employees || [];
  const hasDays   = employees.some(e => e.days?.length > 0);
  if (!hasDays) return;

  doc.addPage();
  let y = sectionHeading(doc, 'Day Breakdown', 40);

  const pageH   = doc.page.height;
  const marginL = 40;
  const CHUNK   = 30;

  const headers = [
    'Employee', 'Date', 'Weekday', 'Decision', 'Status',
    'Mode', 'Check In', 'Check Out',
    'Late(min)', 'Early(min)', 'Transit(min)',
    'OT Arr.', 'OT Dep.', 'Notes',
  ];
  const widths = [80, 52, 52, 78, 68, 44, 44, 44, 44, 46, 50, 40, 40, 80];

  const STATUS_BG = {
    WORKING_DAY:          C.green,
    ABSENT_NO_PERMISSION: C.red,
    LEAVE_PAID:           '#D9EAD3',
    LEAVE_UNPAID:         C.red,
    NON_WORKING_DAY:      '#EFEFEF',
  };

  const allRows = [];
  employees.forEach(emp => {
    (emp.days || []).forEach(d => {
      const bg = STATUS_BG[d.decisionType] || null;
      const rowObj = {
        rowBg: bg || (allRows.length % 2 === 0 ? C.white : C.alt),
        cells: [
          emp.name || '—',
          d.date   || '—',
          d.weekday || '—',
          d.decisionType || '—',
          d.dayStatus    || '—',
          d.workMode     || '—',
          d.firstCheckInTime  ? new Date(d.firstCheckInTime).toLocaleString('en-GB', { timeZone: 'UTC' })  : '—',
          d.lastCheckOutTime  ? new Date(d.lastCheckOutTime).toLocaleString('en-GB', { timeZone: 'UTC' })  : '—',
          // ✅ aligned with Excel field names
          fmtNum(d.totalLateMinutes, 0),
          fmtNum(d.totalEarlyLeaveMinutes, 0),
          fmtNum(d.totalTransitDeductionMinutes, 0),
          fmtNum(d.earlyArrivalMinutes, 0),
          fmtNum(d.lateDepartureMinutes, 0),
          (d.adminNotes || []).join(' | ') || '—',
        ],
      };
      allRows.push(rowObj);
    });
  });

  for (let i = 0; i < allRows.length; i += CHUNK) {
    if (i > 0) { doc.addPage(); y = 40; }
    y = drawTable(doc, marginL, y, headers, allRows.slice(i, i + CHUNK),
                  widths, { rowHeight: 16, fontSize: 7 });
  }
}

/* ============================================================
   PAGE 7: SKIPPED EMPLOYEES
============================================================ */
function buildSkippedPage(doc, report) {
  const skipped = report.skipped;
  if (!skipped?.length) return;

  doc.addPage();
  let y = sectionHeading(doc, `Skipped Employees (${skipped.length})`, 40,
    'These employees were excluded — no approved payroll found for this period.');

  const rows = skipped.map((s, i) => [
    String(i + 1),
    s.name   || '—',
    s.userId || '—',
    formatPayrollStatus(s.reason) || 'no_approved_payroll',
  ]);

  y = drawTable(doc, 40, y,
    ['#', 'Name', 'User ID', 'Reason'],
    rows,
    [28, 220, 160, 120],
    { rowHeight: 17, fontSize: 8, headerBg: C.orange }
  );
}

/* ============================================================
   🚀  MAIN EXPORT
============================================================ */
async function generateCompanyPdf(report, outputPath) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size:    'A4',
      layout:  'landscape',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
    });

    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);
    stream.on('close', resolve);
    stream.on('error', reject);

    // Page 1: Cover
    buildCoverPage(doc, report);

    // Page 2: KPI Summary
    doc.addPage();
    buildSummaryPage(doc, report);

    // Page 3: Rankings
    doc.addPage();
    buildRankingsPage(doc, report);

    // Page 4A: Employees — Attendance (always new page)
    doc.addPage();
    buildEmployeesAttendancePage(doc, report);

    // Page 4B: Employees — Payroll
    buildEmployeesPayrollPage(doc, report);

    // Page 5: Monthly Breakdown (year only)
    buildMonthlyPage(doc, report);

    // Page 6: Day Breakdown (if data exists)
    buildDayBreakdownPage(doc, report);

    // Page 7: Skipped
    buildSkippedPage(doc, report);

    doc.end();
  });
}

module.exports = generateCompanyPdf;


// 'use strict';
// /**
//  * helpers/reports/generateCompanyPdf.js
//  * ✅ Fully aligned with generateCompanyExcel.js
//  *
//  * Pages:
//  *  1. Cover
//  *  2. KPI Summary  (Attendance + Payroll)
//  *  3. Rankings
//  *  4A. Employees — Attendance pass
//  *  4B. Employees — Payroll pass
//  *  5. Monthly Breakdown (year only)
//  *  6. Skipped Employees (if any)
//  */

// const PDFDocument = require('pdfkit');
// const fs          = require('fs');

// /* ============================================================
//    🎨  THEME
// ============================================================ */
// const C = {
//   navy:      '#1F3864',
//   blue:      '#2F75B6',
//   lblue:     '#D6E4F7',
//   yellow:    '#FFF2CC',
//   yellowFg:  '#7F6000',
//   green:     '#E2EFDA',
//   greenFg:   '#375623',
//   red:       '#FCE4D6',
//   redFg:     '#843C0C',
//   alt:       '#F2F7FC',
//   grey:      '#888888',
//   lightGrey: '#DDDDDD',
//   white:     '#FFFFFF',
//   black:     '#111111',
//   purple:    '#7030A0',
//   orange:    '#ED7D31',
// };

// /* ============================================================
//    🛠️  HELPERS
// ============================================================ */
// function fmtNum(v, decimals = 2) {
//   if (v == null || v === '') return '—';
//   const n = Number(v);
//   if (isNaN(n)) return String(v);
//   return decimals === 0
//     ? n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
//     : n.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// }

// function fmtMin(m) {
//   if (!m) return '0h 0m';
//   const h  = Math.floor(Math.abs(m) / 60);
//   const mn = Math.abs(m) % 60;
//   return `${h}h ${mn}m`;
// }

// function periodLabel(report) {
//   const p = report.period || {};
//   if (p.month) return `${String(p.month).padStart(2,'0')}/${p.year}`;
//   return String(p.year || '');
// }

// function branchLabel(report) {
//   const b = report.branchId;
//   return (!b || b === 'all') ? 'All Branches' : `Branch: ${b}`;
// }

// function formatPayrollStatus(status) {
//   switch (status) {
//     case 'approved':      return 'APPROVED';
//     case 'draft':         return 'DRAFT';
//     case 'not_generated': return 'NOT GENERATED';
//     default:              return status || '—';
//   }
// }

// function payrollStatusColor(status) {
//   switch (status) {
//     case 'approved':      return C.green;
//     case 'draft':         return C.yellow;
//     case 'not_generated': return C.red;
//     default:              return C.alt;
//   }
// }

// function payrollStatusFg(status) {
//   switch (status) {
//     case 'approved':      return C.greenFg;
//     case 'draft':         return C.yellowFg;
//     default:              return C.redFg;
//   }
// }

// const MONTH_NAMES = [
//   '','January','February','March','April','May','June',
//   'July','August','September','October','November','December'
// ];

// /* ============================================================
//    📐  CORE TABLE RENDERER
// ============================================================ */
// function drawTable(doc, x, y, headers, rows, colWidths, opts = {}) {
//   const {
//     headerBg  = C.navy,
//     headerFg  = C.white,
//     altBg     = C.alt,
//     rowHeight = 17,
//     fontSize  = 7.5,
//     boldLast  = false,
//   } = opts;

//   const totalW = colWidths.reduce((a, b) => a + b, 0);

//   /* ── Header ── */
//   doc.rect(x, y, totalW, rowHeight).fill(headerBg);
//   doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(headerFg);

//   let cx = x;
//   headers.forEach((h, i) => {
//     doc.text(String(h), cx + 2, y + (rowHeight - fontSize) / 2 - 1, {
//       width: colWidths[i] - 4, align: 'center', lineBreak: false,
//     });
//     cx += colWidths[i];
//   });
//   y += rowHeight;

//   /* ── Data rows ── */
//   rows.forEach((row, ri) => {
//     const isLast  = ri === rows.length - 1;
//     const isArray = Array.isArray(row);
//     const cells   = isArray ? row : row.cells;
//     const rowBg   = isArray
//       ? (ri % 2 === 0 ? C.white : altBg)
//       : (row.rowBg || C.white);
//     const isBold  = boldLast && isLast;

//     doc.rect(x, y, totalW, rowHeight).fill(rowBg);

//     cx = x;
//     cells.forEach((cell, ci) => {
//       const isObj  = cell && typeof cell === 'object' && !Array.isArray(cell);
//       const val    = isObj ? (cell.value ?? '') : (cell ?? '');
//       const align  = isObj ? (cell.align  || 'center') : 'center';
//       const fg     = isObj ? (cell.color  || C.black)  : C.black;
//       const cellBg = isObj ? cell.bg : null;

//       if (cellBg) {
//         doc.rect(cx, y, colWidths[ci], rowHeight).fill(cellBg);
//       }

//       doc.font(isBold ? 'Helvetica-Bold' : 'Helvetica')
//          .fontSize(fontSize)
//          .fillColor(fg)
//          .text(String(val), cx + 2, y + (rowHeight - fontSize) / 2 - 1, {
//            width: colWidths[ci] - 4, align, lineBreak: false,
//          });

//       cx += colWidths[ci];
//     });

//     doc.rect(x, y, totalW, rowHeight).stroke(C.lightGrey);
//     y += rowHeight;
//   });

//   doc.rect(x, y - rowHeight * rows.length - rowHeight, totalW,
//            rowHeight * (rows.length + 1)).stroke('#999999');

//   return y + 6;
// }

// /* ============================================================
//    📝  SECTION HEADING
// ============================================================ */
// function sectionHeading(doc, text, y, subText) {
//   doc.font('Helvetica-Bold').fontSize(12).fillColor(C.navy).text(text, 40, y);
//   y += 16;
//   doc.moveTo(40, y).lineTo(doc.page.width - 40, y)
//      .strokeColor(C.blue).lineWidth(1.5).stroke();
//   y += 8;
//   if (subText) {
//     doc.font('Helvetica').fontSize(8).fillColor(C.grey).text(subText, 40, y);
//     y += 12;
//   }
//   return y;
// }

// /* ============================================================
//    📋  KPI PAIR TABLE
// ============================================================ */
// function drawKpiTable(doc, x, y, leftKpis, rightKpis, colW = 230, gap = 20) {
//   const rowH = 17;
//   const total = Math.max(leftKpis.length, rightKpis.length);

//   for (let i = 0; i < total; i++) {
//     const bg = i % 2 === 0 ? C.white : C.alt;
//     doc.rect(x, y, colW, rowH).fill(bg);
//     doc.rect(x + colW + gap, y, colW, rowH).fill(bg);

//     const [lLabel = '', lVal = ''] = leftKpis[i]  || [];
//     const [rLabel = '', rVal = ''] = rightKpis[i] || [];

//     doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
//        .text(String(lLabel), x + 5, y + (rowH - 8) / 2 - 1,
//              { width: colW - 70, lineBreak: false });
//     doc.font('Helvetica').fontSize(8).fillColor(C.navy)
//        .text(String(lVal), x + colW - 65, y + (rowH - 8) / 2 - 1,
//              { width: 60, align: 'right', lineBreak: false });

//     doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
//        .text(String(rLabel), x + colW + gap + 5, y + (rowH - 8) / 2 - 1,
//              { width: colW - 70, lineBreak: false });
//     doc.font('Helvetica').fontSize(8).fillColor(C.navy)
//        .text(String(rVal), x + colW * 2 + gap - 65, y + (rowH - 8) / 2 - 1,
//              { width: 60, align: 'right', lineBreak: false });

//     y += rowH;
//   }

//   doc.rect(x, y - rowH * total, colW, rowH * total).stroke('#CCCCCC');
//   doc.rect(x + colW + gap, y - rowH * total, colW, rowH * total).stroke('#CCCCCC');

//   return y + 10;
// }

// /* ============================================================
//    PAGE 1: COVER
// ============================================================ */
// function buildCoverPage(doc, report) {
//   const t       = report.totals || {};
//   const pageW   = doc.page.width;
//   const marginL = 40;
//   const usableW = pageW - marginL * 2;
//   const isYear  = !!report.months;

//   doc.rect(0, 0, pageW, 110).fill(C.navy);
//   doc.font('Helvetica-Bold').fontSize(22).fillColor(C.white)
//      .text('COMPANY ATTENDANCE & PAYROLL REPORT', marginL, 30,
//            { align: 'center', width: usableW });
//   doc.font('Helvetica').fontSize(12).fillColor(C.lblue)
//      .text(
//        isYear ? `Annual Report — ${periodLabel(report)}` : `Monthly Report — ${periodLabel(report)}`,
//        marginL, 72, { align: 'center', width: usableW }
//      );

//   let y = 135;

//   doc.font('Helvetica').fontSize(10).fillColor(C.grey)
//      .text(
//        `${branchLabel(report)}    |    ${report.meta?.payrollApprovedOnly ? 'Approved Payroll Only' : 'All Payroll Runs'}`,
//        marginL, y, { align: 'center', width: usableW }
//      );
//   y += 30;

//   const empCount = report.meta?.totalUsersIncluded ?? (report.employees?.length ?? 0);
//   const tiles = [
//     { label: 'Employees',      value: fmtNum(empCount, 0),      color: C.navy    },
//     { label: 'Working Days',   value: fmtNum(t.workingDays, 0), color: C.blue    },
//     { label: 'Absent Days',    value: fmtNum(t.absentDays, 0),  color: '#C00000' },
//     { label: 'Net Payroll',    value: fmtNum(t.netSalary),      color: C.navy    },
//     { label: 'Total Overtime', value: fmtNum(t.overtimeTotal),  color: C.purple  },
//     { label: 'Total Bonus',    value: fmtNum(t.bonusTotal),     color: C.greenFg },
//   ];

//   const tileW   = (usableW - 10 * 2) / 3;
//   const tileH   = 56;
//   const tileGap = 10;
//   let tx = marginL, ty = y;

//   tiles.forEach((tile, i) => {
//     if (i === 3) { tx = marginL; ty += tileH + tileGap; }
//     doc.rect(tx, ty, tileW, tileH).fill(C.alt).stroke(C.lightGrey);
//     doc.font('Helvetica-Bold').fontSize(16).fillColor(tile.color)
//        .text(tile.value, tx + 4, ty + 8, { width: tileW - 8, align: 'center' });
//     doc.font('Helvetica').fontSize(8).fillColor(C.grey)
//        .text(tile.label, tx + 4, ty + tileH - 18, { width: tileW - 8, align: 'center' });
//     tx += tileW + tileGap;
//   });

//   y = ty + tileH + 24;

//   const genAt = new Date(report.meta?.generatedAt || new Date()).toLocaleString('en-GB');
//   doc.font('Helvetica').fontSize(8).fillColor(C.grey)
//      .text(
//        `Generated: ${genAt}    |    Employees skipped (no approved payroll): ${report.meta?.totalUsersSkipped ?? 0}`,
//        marginL, y, { align: 'center', width: usableW }
//      );
// }

// /* ============================================================
//    PAGE 2: KPI SUMMARY
// ============================================================ */
// function buildSummaryPage(doc, report) {
//   const t = report.totals || {};
//   let y = sectionHeading(doc, 'Attendance Summary', 40);

//   const attLeft = [
//     ['Working Days',       fmtNum(t.workingDays, 0)],
//     ['Absent Days',        fmtNum(t.absentDays, 0)],
//     ['Paid Leave Days',    fmtNum(t.paidLeaveDays, 0)],
//     ['Unpaid Leave Days',  fmtNum(t.unpaidLeaveDays, 0)],
//     ['Holiday Days',       fmtNum(t.holidayDays, 0)],
//     ['Total Late',         fmtMin(t.totalLateMinutes)],
//     ['Total Early Leave',  fmtMin(t.totalEarlyLeaveMinutes)],
//     ['Transit Ded. (min)', fmtMin(t.totalTransitDeductionMinutes)],
//   ];
//   const attRight = [
//     ['Remote Days',        fmtNum(t.remoteWorkDays, 0)],
//     ['Onsite Days',        fmtNum(t.onsiteWorkDays, 0)],
//     ['Invalid Days',       fmtNum(t.invalidDays, 0)],
//     ['Expected Work Days', fmtNum(t.expectedWorkingDays, 0)],
//     ['Actual Work Days',   fmtNum(t.actualWorkingDays, 0)],
//     ['Early Arrivals',     fmtMin(t.totalEarlyArrivalMinutes)],
//     ['Late Departures',    fmtMin(t.totalLateDepartureMinutes)],
//     ['', ''],
//   ];

//   y = drawKpiTable(doc, 40, y, attLeft, attRight);
//   y += 14;
//   y = sectionHeading(doc, 'Payroll Summary', y);

//   const payLeft = [
//     ['Base Salary',      fmtNum(t.baseSalary)],
//     ['Net Salary',       fmtNum(t.netSalary)],
//     ['Total Deductions', fmtNum(t.totalDeductions)],
//     ['  ↳ Absence',     fmtNum(t.absenceDeduction)],
//     ['  ↳ Late',        fmtNum(t.lateDeduction)],
//     ['  ↳ Early Leave', fmtNum(t.earlyDeduction)],
//     ['  ↳ Transit',     fmtNum(t.transitDeduction)],
//   ];
//   const payRight = [
//     ['Total Overtime',        fmtNum(t.overtimeTotal)],
//     ['Total Bonus',           fmtNum(t.bonusTotal)],
//     ['Employees Included',    fmtNum(report.meta?.totalUsersIncluded, 0)],
//     ['Employees Skipped',     fmtNum(report.meta?.totalUsersSkipped, 0)],
//     ['Payroll Approved Only', report.meta?.payrollApprovedOnly ? 'Yes' : 'No'],
//     ['', ''],
//     ['', ''],
//   ];

//   y = drawKpiTable(doc, 40, y, payLeft, payRight);
//   return y;
// }

// /* ============================================================
//    PAGE 3: RANKINGS
// ============================================================ */
// function buildRankingsPage(doc, report) {
//   const rankings = report.rankings || {};
//   let y     = sectionHeading(doc, 'Rankings', 40);
//   const pageH   = doc.page.height;
//   const marginL = 40;

//   function drawRanking(title, items, cols) {
//     if (!items?.length) return;
//     if (y > pageH - 130) { doc.addPage(); y = 40; }

//     doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.blue).text(title, marginL, y);
//     y += 14;

//     const headers = cols.map(c => c.header);
//     const widths  = cols.map(c => c.width);
//     const rows    = items.map((item, i) =>
//       cols.map((c, ci) => {
//         if (ci === 0) return String(i + 1);
//         const val = item[c.key];
//         return c.fmt ? c.fmt(val) : String(val ?? '—');
//       })
//     );

//     y = drawTable(doc, marginL, y, headers, rows, widths, { rowHeight: 16, fontSize: 8 });
//     y += 6;
//   }

//   drawRanking('🕐 Top Late Employees', rankings.topLate, [
//     { header: '#',         key: '_r',               width: 28 },
//     { header: 'Name',      key: 'name',              width: 200 },
//     { header: 'Late (min)',key: 'totalLateMinutes',  width: 80, fmt: v => fmtNum(v, 0) },
//     { header: '(h:m)',     key: 'totalLateMinutes',  width: 70, fmt: v => fmtMin(v) },
//   ]);

//   drawRanking('❌ Top Absent Employees', rankings.topAbsent, [
//     { header: '#',           key: '_r',         width: 28 },
//     { header: 'Name',        key: 'name',        width: 200 },
//     { header: 'Absent Days', key: 'absentDays',  width: 100, fmt: v => fmtNum(v, 0) },
//   ]);

//   drawRanking('⭐ Most Committed Employees', rankings.topCommitted, [
//     { header: '#',            key: '_r',          width: 28 },
//     { header: 'Name',         key: 'name',         width: 200 },
//     { header: 'Working Days', key: 'workingDays',  width: 80, fmt: v => fmtNum(v, 0) },
//     { header: 'Score',        key: 'score',        width: 70, fmt: v => fmtNum(v, 2) },
//   ]);

//   drawRanking('⏱️ Top Overtime Employees', rankings.topOvertime, [
//     { header: '#',         key: '_r',            width: 28 },
//     { header: 'Name',      key: 'name',           width: 200 },
//     { header: 'OT Amount', key: 'overtimeTotal',  width: 100, fmt: v => fmtNum(v) },
//   ]);

//   drawRanking('🎁 Top Bonus Receivers', rankings.topBonus, [
//     { header: '#',      key: '_r',          width: 28 },
//     { header: 'Name',   key: 'name',         width: 200 },
//     { header: 'Bonus',  key: 'bonusTotal',   width: 100, fmt: v => fmtNum(v) },
//   ]);
// }

// /* ============================================================
//    PAGE 4A: EMPLOYEES — ATTENDANCE PASS
//    ✅ Aligned with Excel: #, Name, Department, Branch, ...
// ============================================================ */
// function buildEmployeesAttendancePage(doc, report) {
//   const employees = report.employees || [];
//   if (!employees.length) return;

//   const pageH   = doc.page.height;
//   const marginL = 40;
//   const CHUNK   = 25;

//   let y = sectionHeading(doc, 'Employee Details — Attendance', 40,
//     `${employees.length} employee(s) · ${branchLabel(report)} · ${periodLabel(report)}`);

//   // ✅ Same columns as Excel: Department added, matches col order
//   const headers = [
//     '#', 'Name', 'Department', 'Branch',
//     'Work Days', 'Absent', 'Paid Lv', 'Unpaid Lv',
//     'Remote', 'Onsite',
//     'Late(min)', 'Early(min)', 'Late Days', 'Transit(min)',
//   ];
//   const widths = [22, 90, 70, 70, 42, 40, 40, 44, 38, 38, 50, 52, 48, 58];

//   const rows = employees.map((emp, i) => {
//     const m    = emp.metrics || {};
//     const p    = emp.payroll || {};
//     const dept = (emp.departments || []).map(d => d.name).join(', ') || '—';
//     const br   = (emp.branches    || []).map(b => b.name).join(', ') || '—';

//     return [
//       String(i + 1),
//       emp.name || '—',
//       dept,
//       br,
//       fmtNum(m.workingDays, 0),
//       {
//         value: fmtNum(m.absentDays, 0),
//         color: (m.absentDays || 0) >= 3 ? '#C00000' : C.black,
//         bg:    (m.absentDays || 0) >= 3 ? C.red     : null,
//       },
//       fmtNum(m.paidLeaveDays, 0),
//       fmtNum(m.unpaidLeaveDays, 0),
//       fmtNum(m.remoteWorkDays, 0),
//       fmtNum(m.onsiteWorkDays, 0),
//       fmtNum(m.totalLateMinutes, 0),
//       fmtNum(m.totalEarlyLeaveMinutes, 0),
//       fmtNum(p.details?.lateDeductionDays, 0),
//       fmtNum(m.totalTransitDeductionMinutes, 0),
//     ];
//   });

//   for (let i = 0; i < rows.length; i += CHUNK) {
//     if (i > 0) { doc.addPage(); y = 40; }
//     y = drawTable(doc, marginL, y, headers, rows.slice(i, i + CHUNK),
//                   widths, { rowHeight: 16, fontSize: 7.5 });
//   }
// }

// /* ============================================================
//    PAGE 4B: EMPLOYEES — PAYROLL PASS
//    ✅ Aligned with Excel: Daily Salary, Hourly Rate, each deduction separate
// ============================================================ */
// function buildEmployeesPayrollPage(doc, report) {
//   const employees = report.employees || [];
//   if (!employees.length) return;

//   const pageH   = doc.page.height;
//   const marginL = 40;
//   const CHUNK   = 25;

//   doc.addPage();
//   let y = sectionHeading(doc, 'Employee Details — Payroll', 40,
//     `${employees.length} employee(s) · ${periodLabel(report)}`);

//   // ✅ Same columns as Excel: Base, Daily, Hourly, each deduction, OT, Bonus, Net, Status
//   const headers = [
//     '#', 'Name',
//     'Base Salary', 'Daily Rate', 'Hourly Rate',
//     'Absence Ded.', 'Late Ded.', 'Early Ded.', 'Transit Ded.', 'Total Ded.',
//     'Overtime', 'Bonus', 'Net Salary', 'Status',
//   ];
//   const widths = [22, 95, 56, 46, 46, 52, 48, 48, 52, 52, 46, 44, 58, 55];

//   const rows = employees.map((emp, i) => {
//     const p  = emp.payroll || {};
//     const st = emp.payrollStatus || 'not_generated';

//     return [
//       String(i + 1),
//       emp.name || '—',
//       fmtNum(p.baseSalary),
//       fmtNum(p.dailySalary),       // ✅ added
//       fmtNum(p.hourlySalary),      // ✅ added
//       fmtNum(p.deductions?.absence),
//       fmtNum(p.deductions?.late),
//       fmtNum(p.deductions?.earlyLeave),
//       fmtNum(p.deductions?.transit),
//       {
//         value: fmtNum(p.deductions?.total),
//         color: (p.deductions?.total || 0) > 0 ? '#C00000' : C.black,
//       },
//       {
//         value: fmtNum(p.overtime?.total),
//         color: (p.overtime?.total || 0) > 0 ? C.purple : C.black,
//       },
//       {
//         value: fmtNum(p.bonus?.total),
//         color: (p.bonus?.total || 0) > 0 ? C.greenFg : C.black,
//       },
//       { value: fmtNum(p.netSalary), color: C.navy, align: 'right' },
//       {
//         value: formatPayrollStatus(st),
//         bg:    payrollStatusColor(st),
//         color: payrollStatusFg(st),
//         align: 'center',
//       },
//     ];
//   });

//   for (let i = 0; i < rows.length; i += CHUNK) {
//     if (i > 0) { doc.addPage(); y = 40; }
//     y = drawTable(doc, marginL, y, headers, rows.slice(i, i + CHUNK),
//                   widths, { rowHeight: 16, fontSize: 7.5 });
//   }
// }

// /* ============================================================
//    PAGE 5: MONTHLY OVERVIEW (year only)
//    ✅ Added Abs.Ded, Late Ded — aligned with Excel Monthly Overview
// ============================================================ */
// function buildMonthlyPage(doc, report) {
//   if (!report.months?.length) return;

//   doc.addPage();
//   let y = sectionHeading(doc, 'Month-by-Month Breakdown', 40,
//     `Annual report ${report.period?.year}`);

//   // ✅ Added Abs.Ded + Late Ded columns — same as Excel
//   const headers = [
//     'Month', 'Work Days', 'Absent', 'Paid Lv', 'Unpaid Lv',
//     'Late(min)', 'Early(min)',
//     'Base Salary', 'Abs.Ded.', 'Late Ded.', 'Total Ded.',
//     'Overtime', 'Bonus', 'Net Salary',
//   ];
//   const widths = [68, 48, 42, 42, 50, 46, 50, 62, 56, 56, 58, 50, 46, 62];

//   const dataRows = report.months
//     .filter(mo => !mo.error)
//     .map(mo => {
//       const t = mo.totals || {};
//       return [
//         MONTH_NAMES[mo.month] || `Month ${mo.month}`,
//         fmtNum(t.workingDays, 0),
//         fmtNum(t.absentDays, 0),
//         fmtNum(t.paidLeaveDays, 0),
//         fmtNum(t.unpaidLeaveDays, 0),
//         fmtNum(t.totalLateMinutes, 0),
//         fmtNum(t.totalEarlyLeaveMinutes, 0),
//         fmtNum(t.baseSalary),
//         fmtNum(t.absenceDeduction),   // ✅ added
//         fmtNum(t.lateDeduction),      // ✅ added
//         fmtNum(t.totalDeductions),
//         fmtNum(t.overtimeTotal),
//         fmtNum(t.bonusTotal),
//         fmtNum(t.netSalary),
//       ];
//     });

//   // Totals row — styled yellow like Excel
//   const tY = report.totals || {};
//   const totalsRow = {
//     rowBg: C.yellow,
//     cells: [
//       { value: 'TOTAL', align: 'center', color: C.yellowFg },
//       fmtNum(tY.workingDays, 0),
//       fmtNum(tY.absentDays, 0),
//       fmtNum(tY.paidLeaveDays, 0),
//       fmtNum(tY.unpaidLeaveDays, 0),
//       fmtNum(tY.totalLateMinutes, 0),
//       fmtNum(tY.totalEarlyLeaveMinutes, 0),
//       fmtNum(tY.baseSalary),
//       fmtNum(tY.absenceDeduction),   // ✅ added
//       fmtNum(tY.lateDeduction),      // ✅ added
//       fmtNum(tY.totalDeductions),
//       fmtNum(tY.overtimeTotal),
//       fmtNum(tY.bonusTotal),
//       { value: fmtNum(tY.netSalary), color: C.navy, align: 'right' },
//     ].map(v =>
//       typeof v === 'string'
//         ? { value: v, align: 'center', color: C.yellowFg }
//         : v
//     ),
//   };

//   y = drawTable(doc, 40, y, headers, [...dataRows, totalsRow], widths,
//                 { rowHeight: 17, fontSize: 7.5, boldLast: true });
// }

// /* ============================================================
//    PAGE 6: DAY BREAKDOWN (optional)
//    ✅ Field names aligned with Excel: totalLateMinutes etc.
// ============================================================ */
// function buildDayBreakdownPage(doc, report) {
//   const employees = report.employees || [];
//   const hasDays   = employees.some(e => e.days?.length > 0);
//   if (!hasDays) return;

//   doc.addPage();
//   let y = sectionHeading(doc, 'Day Breakdown', 40);

//   const pageH   = doc.page.height;
//   const marginL = 40;
//   const CHUNK   = 30;

//   const headers = [
//     'Employee', 'Date', 'Weekday', 'Decision', 'Status',
//     'Mode', 'Check In', 'Check Out',
//     'Late(min)', 'Early(min)', 'Transit(min)',
//     'OT Arr.', 'OT Dep.', 'Notes',
//   ];
//   const widths = [80, 52, 52, 78, 68, 44, 44, 44, 44, 46, 50, 40, 40, 80];

//   const STATUS_BG = {
//     WORKING_DAY:          C.green,
//     ABSENT_NO_PERMISSION: C.red,
//     LEAVE_PAID:           '#D9EAD3',
//     LEAVE_UNPAID:         C.red,
//     NON_WORKING_DAY:      '#EFEFEF',
//   };

//   const allRows = [];
//   employees.forEach(emp => {
//     (emp.days || []).forEach(d => {
//       const bg = STATUS_BG[d.decisionType] || null;
//       const rowObj = {
//         rowBg: bg || (allRows.length % 2 === 0 ? C.white : C.alt),
//         cells: [
//           emp.name || '—',
//           d.date   || '—',
//           d.weekday || '—',
//           d.decisionType || '—',
//           d.dayStatus    || '—',
//           d.workMode     || '—',
//           d.firstCheckInTime  ? new Date(d.firstCheckInTime).toLocaleTimeString('en-GB')  : '—',
//           d.lastCheckOutTime  ? new Date(d.lastCheckOutTime).toLocaleTimeString('en-GB')  : '—',
//           // ✅ aligned with Excel field names
//           fmtNum(d.totalLateMinutes, 0),
//           fmtNum(d.totalEarlyLeaveMinutes, 0),
//           fmtNum(d.totalTransitDeductionMinutes, 0),
//           fmtNum(d.earlyArrivalMinutes, 0),
//           fmtNum(d.lateDepartureMinutes, 0),
//           (d.adminNotes || []).join(' | ') || '—',
//         ],
//       };
//       allRows.push(rowObj);
//     });
//   });

//   for (let i = 0; i < allRows.length; i += CHUNK) {
//     if (i > 0) { doc.addPage(); y = 40; }
//     y = drawTable(doc, marginL, y, headers, allRows.slice(i, i + CHUNK),
//                   widths, { rowHeight: 16, fontSize: 7 });
//   }
// }

// /* ============================================================
//    PAGE 7: SKIPPED EMPLOYEES
// ============================================================ */
// function buildSkippedPage(doc, report) {
//   const skipped = report.skipped;
//   if (!skipped?.length) return;

//   doc.addPage();
//   let y = sectionHeading(doc, `Skipped Employees (${skipped.length})`, 40,
//     'These employees were excluded — no approved payroll found for this period.');

//   const rows = skipped.map((s, i) => [
//     String(i + 1),
//     s.name   || '—',
//     s.userId || '—',
//     formatPayrollStatus(s.reason) || 'no_approved_payroll',
//   ]);

//   y = drawTable(doc, 40, y,
//     ['#', 'Name', 'User ID', 'Reason'],
//     rows,
//     [28, 220, 160, 120],
//     { rowHeight: 17, fontSize: 8, headerBg: C.orange }
//   );
// }

// /* ============================================================
//    🚀  MAIN EXPORT
// ============================================================ */
// async function generateCompanyPdf(report, outputPath) {
//   return new Promise((resolve, reject) => {
//     const doc = new PDFDocument({
//       size:    'A4',
//       layout:  'landscape',
//       margins: { top: 40, bottom: 40, left: 40, right: 40 },
//     });

//     const stream = fs.createWriteStream(outputPath);
//     doc.pipe(stream);
//     stream.on('close', resolve);
//     stream.on('error', reject);

//     // Page 1: Cover
//     buildCoverPage(doc, report);

//     // Page 2: KPI Summary
//     doc.addPage();
//     buildSummaryPage(doc, report);

//     // Page 3: Rankings
//     doc.addPage();
//     buildRankingsPage(doc, report);

//     // Page 4A: Employees — Attendance
//     buildEmployeesAttendancePage(doc, report);

//     // Page 4B: Employees — Payroll
//     buildEmployeesPayrollPage(doc, report);

//     // Page 5: Monthly Breakdown (year only)
//     buildMonthlyPage(doc, report);

//     // Page 6: Day Breakdown (if data exists)
//     buildDayBreakdownPage(doc, report);

//     // Page 7: Skipped
//     buildSkippedPage(doc, report);

//     doc.end();
//   });
// }

// module.exports = generateCompanyPdf;


