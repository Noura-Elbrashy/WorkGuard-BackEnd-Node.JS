// 'use strict';
// /**
//  * helpers/reports/generateUserPdf.js
//  * PDF تقرير موظف واحد — شهري كامل
//  * Requires: npm install pdfkit
//  *
//  * Page 1: Employee Info + Payroll Status + Summary
//  * Page 2: Leave Balance + Leaves + Overtime
//  * Page 3+: Daily Attendance Details (30 rows)
//  */

// const PDFDocument = require('pdfkit');
// const fs = require('fs');

// /* ═══════════════════════════════════════════
//    THEME
// ═══════════════════════════════════════════ */
// const C = {
//   navy:   '#1F3864', blue:   '#2F75B6', lblue:  '#D6E4F7',
//   green:  '#E2EFDA', dgreen: '#375623', red:    '#FCE4D6', dred: '#9C0006',
//   yellow: '#FFF2CC', orange: '#FCE4C8', grey:   '#888888',
//   alt:    '#F2F7FC', white:  '#FFFFFF', black:  '#000000',
// };

// // حالة اليوم → لون خلفية
// const DAY_BG = {
//   WORKING_DAY:          '#E2EFDA',
//   ABSENT_NO_PERMISSION: '#FCE4D6',
//   LEAVE_PAID:           '#D9EAD3',
//   LEAVE_UNPAID:         '#FFDDC1',
//   NON_WORKING_DAY:      '#EFEFEF',
//   NO_DATA:              '#F8F8F8',
// };
// const DAY_LBL = {
//   WORKING_DAY:          'Working',
//   ABSENT_NO_PERMISSION: 'Absent',
//   LEAVE_PAID:           'Paid Leave',
//   LEAVE_UNPAID:         'Unpaid Leave',
//   NON_WORKING_DAY:      'Non-Working',
//   NO_DATA:              'No Data',
// };
// const PAYROLL_STATUS_COLOR = {
//   approved:      '#E2EFDA',
//   draft:         '#FFF2CC',
//   not_generated: '#FCE4D6',
// };
// const PAYROLL_STATUS_LABEL = {
//   approved:      '✓ Approved',
//   draft:         '⏳ Draft',
//   not_generated: '✗ Not Generated',
// };
// const OT_TYPE_LBL = {
//   BEFORE_SHIFT:      'Before Shift',
//   AFTER_SHIFT_DAY:   'After Shift (Day)',
//   AFTER_SHIFT_NIGHT: 'After Shift (Night)',
//   WEEKLY_OFF:        'Weekly Off',
//   HOLIDAY:           'Holiday',
//   EXCEPTIONAL:       'Exceptional',
// };
// const LEAVE_TYPE_LBL = {
//   annual: 'Annual',
//   sick:   'Sick',
//   unpaid: 'Unpaid',
// };

// /* ═══════════════════════════════════════════
//    HELPERS
// ═══════════════════════════════════════════ */
// function fmtNum(v, dec = 2) {
//   if (v == null || v === '') return '—';
//   const n = Number(v);
//   if (isNaN(n)) return '—';
//   return n.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// }
// function fmtMin(m) {
//   if (!m) return '—';
//   const h = Math.floor(m / 60), mn = m % 60;
//   return `${h}h ${mn}m`;
// }
// function fmtTime(ts) {
//   if (!ts) return '—';
//   const d = new Date(ts);
//   return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
// }
// function fmtDate(d) {
//   if (!d) return '—';
//   return new Date(d).toLocaleString('en-GB', { timeZone: 'UTC' });
// }
// function periodLabel(r) {
//   const p = r.period || {};
//   const MONTHS = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
//   return `${MONTHS[p.month] || p.month} ${p.year}`;
// }

// /* ═══════════════════════════════════════════
//    TABLE RENDERER
// ═══════════════════════════════════════════ */
// function drawTable(doc, x, y, headers, rows, colWidths, opts = {}) {
//   const {
//     headerBg  = C.navy,
//     headerFg  = C.white,
//     rowHeight = 16,
//     fontSize  = 7.5,
//     rowColors = null,
//     colAlign  = null, // array: 'left'|'center'|'right'
//   } = opts;

//   const totalW = colWidths.reduce((a, b) => a + b, 0);

//   // Header
//   doc.rect(x, y, totalW, rowHeight + 2).fill(headerBg);
//   doc.font('Helvetica-Bold').fontSize(fontSize).fillColor(headerFg);
//   let cx = x;
//   headers.forEach((h, i) => {
//     const align = colAlign?.[i] || 'center';
//     const pad = align === 'left' ? 4 : 2;
//     doc.text(h, cx + pad, y + 4, {
//       width: colWidths[i] - pad * 2, align, lineBreak: false
//     });
//     cx += colWidths[i];
//   });
//   y += rowHeight + 2;

//   // Rows
//   rows.forEach((row, ri) => {
//     const bg = rowColors?.[ri] || (ri % 2 === 0 ? C.white : C.alt);
//     doc.rect(x, y, totalW, rowHeight).fill(bg);
//     doc.font('Helvetica').fontSize(fontSize).fillColor(C.black);
//     cx = x;
//     row.forEach((cell, ci) => {
//       const align = colAlign?.[ci] || 'center';
//       const pad = align === 'left' ? 4 : 2;
//       doc.text(String(cell ?? '—'), cx + pad, y + 3, {
//         width: colWidths[ci] - pad * 2, align, //lineBreak: false
//       });
//       cx += colWidths[ci];
//     });
//     doc.rect(x, y, totalW, rowHeight).stroke('#DDDDDD');
//     y += rowHeight;
//   });

//   doc.rect(x, y - rowHeight * rows.length - rowHeight - 2, totalW, rowHeight * (rows.length + 1) + 2)
//      .stroke('#999999');
//   return y + 6;
// }

// function sectionH(doc, text, y, color = C.navy) {
//   const w = doc.page.width - 80;
//   doc.font('Helvetica-Bold').fontSize(11).fillColor(color).text(text, 40, y);
//   y += 15;
//   doc.moveTo(40, y).lineTo(40 + w, y).strokeColor(color).lineWidth(1).stroke();
//   return y + 8;
// }

// /* ═══════════════════════════════════════════
//    BADGE (payroll status)
// ═══════════════════════════════════════════ */
// function drawBadge(doc, x, y, status) {
//   const label = PAYROLL_STATUS_LABEL[status] || status;
//   const bg    = PAYROLL_STATUS_COLOR[status]  || C.alt;
//   const w = 100, h = 18;
//   doc.rect(x, y, w, h).fill(bg).stroke('#AAAAAA');
//   doc.font('Helvetica-Bold').fontSize(9).fillColor(C.black)
//      .text(label, x, y + 4, { width: w, align: 'center', lineBreak: false });
//   return y + h + 4;
// }

// /* ═══════════════════════════════════════════
//    PAGE HEADER (repeated on every page)
// ═══════════════════════════════════════════ */
// function pageHeader(doc, userName, period) {
//   const w = doc.page.width - 80;
//   doc.rect(40, 20, w, 24).fill(C.navy);
//   doc.font('Helvetica-Bold').fontSize(10).fillColor(C.white)
//      .text(`${userName}  —  Attendance Report  —  ${period}`, 44, 26,
//        { width: w - 8, lineBreak: false });
// }

// /* ═══════════════════════════════════════════
//    MAIN
// ═══════════════════════════════════════════ */
// async function generateUserPdf(reportData, outputPath) {
//   return new Promise((resolve, reject) => {
//     const doc = new PDFDocument({
//       size: 'A4', layout: 'portrait',
//       margins: { top: 52, bottom: 40, left: 40, right: 40 }
//     });

//     const stream = fs.createWriteStream(outputPath);
//     doc.pipe(stream);
//     stream.on('finish', resolve);
//     stream.on('error',  reject);

//     const {
//       userBasic: u,
//       period,
//       payrollStatus,
//       payrollRun: pr,
//       attendanceStats: att,
//       days,
//       leaves,
//       overtime,
//       leaveBalance: lb,
//     } = reportData;

//     // استخراج تاريخ الرجوع للعمل (Rehire Date)
// let rehireDate = null;

// if (u?.employmentHistory?.length > 1) {
//   const lastPeriod = u.employmentHistory[u.employmentHistory.length - 1];
//   rehireDate = lastPeriod.startDate;
// }

//     const t          = att    || {};
//     const pageW      = doc.page.width;
//     const marginL    = 40;
//     const usableW    = pageW - marginL * 2;
//     const periodStr  = periodLabel(reportData);
//     const userName   = u?.name || '';

//     /* ══════════════════════════════════════════
//        PAGE 1 — Employee Info + Payroll + Summary
//     ══════════════════════════════════════════ */
//     pageHeader(doc, userName, periodStr);
//     let y = 58;

//     // ── Employee Info ──────────────────────────
//     y = sectionH(doc, 'Employee Information', y);

// //     const empRows = [
// //       ['Name',             u.name  || '—',   'Email',     u.email  || '—'],
// //       ['Role',             u.role  || '—', 
// //         'Admin Scope',
// //  u.adminScope?.type || '—',
// //  'Admin Branches',
// //  (u.adminScope?.branches || []).map(b => b.name).join(', ') || '—',

// //         'Status',    u.currentStatus || 'active'],
// //       ['Base Salary',      fmtNum(u.salary), 'Work Hours', u.workStartTime && u.workEndTime
// //                                                ? `${u.workStartTime} → ${u.workEndTime}` : '—'],
// //       ['Work Days',        (u.workingDaysNames||[]).join(', ') || '—',
// //                            'Branch',        (u.branches||[]).map(b=>b.name).join(', ')||'—'],
// //       ['Department',       (u.departments||[]).map(d=>d.name).join(', ')||'—',
// //                            'Employment Start', fmtDate(u.employmentStartDate)],
// //                            ['Rehire Date', fmtDate(rehireDate),
// //  '', ''],
// //     ];



// const empRows = [
//   ['Name', u.name || '—', 'Email', u.email || '—'],

//   ['Role', u.role || '—', 'Admin Scope', u.adminScope?.type || '—'],

//   ['Admin Branches',
//    (u.adminScope?.type === 'GLOBAL'
//   ? 'All Branches'
//   : (u.adminScope?.branches || []).map(b => b.name).join(', ') || '—'),
//    'Status',
//    u.currentStatus || 'active'],

//   ['Base Salary', fmtNum(u.salary),
//    'Work Hours',
//    u.workStartTime && u.workEndTime
//      ? `${u.workStartTime} → ${u.workEndTime}`
//      : '—'],

//   ['Work Days',
//    (u.workingDaysNames || []).join(', ') || '—',
//    'Branch',
//    (u.branches || []).map(b => b.name).join(', ') || '—'],

//   ['Department',
//    (u.departments || []).map(d => d.name).join(', ') || '—',
//    'Employment Start',
//    fmtDate(u.employmentStartDate)],

//   ['Rehire Date', fmtDate(rehireDate), '', '']
// ];

//     const hw = Math.floor((usableW - 6) / 2);
//     empRows.forEach((row, i) => {
//       const bg = i % 2 === 0 ? C.white : C.alt;
//       doc.rect(marginL, y, hw, 16).fill(bg);
//       doc.rect(marginL + hw + 6, y, hw, 16).fill(bg);

//       doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
//          .text(row[0], marginL + 3, y + 3, { width: 80, lineBreak: false });
//       doc.font('Helvetica').fontSize(8).fillColor(C.navy)
//          .text(String(row[1]), marginL + 85, y + 3, { width: hw - 88, lineBreak: false });

//       doc.font('Helvetica-Bold').fontSize(8).fillColor(C.black)
//          .text(row[2], marginL + hw + 9, y + 3, { width: 80, lineBreak: false });
//       doc.font('Helvetica').fontSize(8).fillColor(C.navy)
//          .text(String(row[3]), marginL + hw + 91, y + 3, { width: hw - 94, lineBreak: false });

//       y += 16;
//     });

//     y += 10;

// //timeline
// const timeline = (u.employmentHistory || []).map(e => ({
//   status: e.status,
//   start: e.startDate,
//   end: e.endDate
// }));
//     y = sectionH(doc, 'Employment Timeline', y);

// const timelineRows = timeline.map(e => [
//   e.status,
//   fmtDate(e.start),
//   fmtDate(e.end)
// ]);

// y = drawTable(
//   doc,
//   marginL,
//   y,
//   ['Status', 'Start Date', 'End Date'],
//   timelineRows,
//   [120, 120, 120],
//   { headerBg: C.blue, rowHeight: 16, fontSize: 8 }
// );
//     // ── Payroll Status Badge ───────────────────
//     y = sectionH(doc, 'Payroll Status', y);
//     const badgeX = marginL;
//     drawBadge(doc, badgeX, y, payrollStatus);

//     if (pr) {
//       const approvalInfo = payrollStatus === 'approved'
//         ? `Approved on: ${fmtDate(pr.approvedAt)}`
//         : `Generated on: ${fmtDate(pr.generatedAt)}`;
//       doc.font('Helvetica').fontSize(8).fillColor(C.grey)
//          .text(approvalInfo, badgeX + 110, y + 4, { lineBreak: false });
//       if (pr.notes) {
//         doc.font('Helvetica').fontSize(7.5).fillColor(C.grey)
//            .text(`Note: ${pr.notes}`, badgeX + 110, y + 14, { width: usableW - 120, lineBreak: false });
//       }
//     }
//     y += 30;

//     // ── Payroll Details ────────────────────────
//     if (pr) {
//       y = sectionH(doc, 'Payroll Summary', y);

//       const leftPay = [
//         ['Base Salary',          fmtNum(pr.baseSalary)],
//         ['Daily Rate',           fmtNum(pr.dailySalary)],
//         ['Hourly Rate',          fmtNum(pr.hourlySalary)],
//         ['Expected Days',        fmtNum(pr.expectedWorkingDays, 0)],
//         ['Actual Days',          fmtNum(pr.actualWorkingDays,   0)],
//       ];
//       const rightPay = [
//         ['Absence Deduction',    fmtNum(pr.deductions.absence)],
//         ['Late Deduction',       fmtNum(pr.deductions.late)],
//         ['Early Leave Deduct.',  fmtNum(pr.deductions.earlyLeave)],
//         ['Transit Deduction',    fmtNum(pr.deductions.transit)],
//         ['Total Deductions',     fmtNum(pr.deductions.total)],
//       ];

//       const phw = Math.floor((usableW - 8) / 2);
//       const yL = drawTable(doc, marginL,       y, ['Item','Amount'], leftPay,
//         [phw * 0.6, phw * 0.4], { headerBg: C.blue, rowHeight: 17, fontSize: 8 });
//       const yR = drawTable(doc, marginL+phw+8, y, ['Item','Amount'], rightPay,
//         [phw * 0.6, phw * 0.4], { headerBg: C.blue, rowHeight: 17, fontSize: 8 });
//       y = Math.max(yL, yR) + 4;

//       // OT + Bonus + Net
//       const bottomPay = [
//         ['Overtime Total',       fmtNum(pr.overtime.total)],
//         ['Bonus Total',          fmtNum(pr.bonus.total)],
//         ['NET SALARY',           fmtNum(pr.netSalary)],
//       ];
//       const rowColors = ['#FFFFFF','#FFFFFF','#FFF2CC'];
//       y = drawTable(doc, marginL, y, ['', ''], bottomPay,
//         [Math.floor(usableW * 0.55), Math.floor(usableW * 0.45)],
//         { headerBg: C.white, rowHeight: 18, fontSize: 9, rowColors });
//       y += 4;
//     }

//     // ── Attendance Summary ─────────────────────
//     y = sectionH(doc, 'Attendance Summary', y);

//     const attLeft = [
//       ['Working Days',     fmtNum(t.workingDays, 0)],
//       ['Absent Days',      fmtNum(t.absentDays, 0)],
//       ['Paid Leave',       fmtNum(t.paidLeaveDays, 0)],
//       ['Unpaid Leave',     fmtNum(t.unpaidLeaveDays, 0)],
//       ['Holidays',         fmtNum(t.holidayDays, 0)],
//       ['Non-Working Days', fmtNum(t.nonWorkingDays, 0)],
//     ];
//     const attRight = [
//       ['Late (total)',         fmtMin(t.totalLateMinutes)],
//       ['Early Leave (total)',  fmtMin(t.totalEarlyLeaveMinutes)],
//       ['Transit Deduction',    fmtMin(t.totalTransitDeductionMinutes)],
//       ['Remote Days',          fmtNum(t.remoteWorkDays, 0)],
//       ['Onsite Days',          fmtNum(t.onsiteWorkDays, 0)],
//       ['Invalid Days',         fmtNum(t.invalidDays, 0)],
//     ];

//     const ahw = Math.floor((usableW - 8) / 2);
//     const yAL = drawTable(doc, marginL,       y, ['Metric','Value'], attLeft,
//       [ahw * 0.65, ahw * 0.35], { headerBg: C.navy, rowHeight: 17, fontSize: 8.5 });
//     const yAR = drawTable(doc, marginL+ahw+8, y, ['Metric','Value'], attRight,
//       [ahw * 0.65, ahw * 0.35], { headerBg: C.navy, rowHeight: 17, fontSize: 8.5 });
//     y = Math.max(yAL, yAR);

//     /* ══════════════════════════════════════════
//        PAGE 2 — Leave Balance + Leaves + Overtime
//     ══════════════════════════════════════════ */
//     doc.addPage();
//     pageHeader(doc, userName, periodStr);
//     y = 58;

//     // ── Leave Balance ──────────────────────────
//     if (lb) {
//       y = sectionH(doc, `Leave Balance — ${lb.year}`, y);

//       const lbRows = [
//         ['Annual Leave',
//           fmtNum(lb.annual.total, 0),
//           fmtNum(lb.annual.usedPaid, 0),
//           fmtNum(lb.annual.remaining, 0)],
//         ['Sick Leave',
//           fmtNum(lb.sick.total, 0),
//           fmtNum(lb.sick.usedPaid, 0),
//           fmtNum(lb.sick.remaining, 0)],
//         ['Unpaid / Absent',
//           '—',
//           fmtNum(lb.unpaid.unpaidLeaveDays + lb.unpaid.absentDays, 0),
//           '—'],
//       ];

//       y = drawTable(doc, marginL, y,
//         ['Type', 'Total Days', 'Used', 'Remaining'],
//         lbRows,
//         [130, 90, 80, 90],
//         { headerBg: C.navy, rowHeight: 18, fontSize: 9 }
//       );
//       y += 8;
//     }

//     // ── Leaves This Month ──────────────────────
//     if (leaves && leaves.length > 0) {
//       y = sectionH(doc, 'Leaves This Month', y);

//       const leaveRows = leaves.map(l => [
//         LEAVE_TYPE_LBL[l.leaveType] || l.leaveType,
//         fmtDate(l.startDate),
//         fmtDate(l.endDate),
//         fmtNum(l.totalDays, 0),
//         l.isPaid ? 'Paid' : 'Unpaid',
//         l.status,
//         l.reason || '—',
//       ]);

//       const leaveColors = leaves.map(l =>
//         l.status === 'approved' ? C.green
//         : l.status === 'pending' ? C.yellow
//         : C.red
//       );

//       y = drawTable(doc, marginL, y,
//         ['Type','Start','End','Days','Paid?','Status','Reason'],
//         leaveRows,
//         [55, 55, 55, 35, 35, 50, 115],
//         { headerBg: C.blue, rowHeight: 16, fontSize: 7.5, rowColors: leaveColors }
//       );
//       y += 8;
//     }

//     // ── Overtime ──────────────────────────────
//     if (overtime && overtime.length > 0) {
//       y = sectionH(doc, 'Overtime This Month', y);

//       const otRows = overtime.map(e => [
//         fmtDate(e.date),
//         OT_TYPE_LBL[e.type] || e.type,
//         fmtNum(e.minutes, 0),
//         fmtNum(e.cappedMinutes, 0),
//         e.rateType === 'multiplier'
//           ? `×${e.multiplier}`
//           : `${fmtNum(e.fixedRatePerHour)}/h`,
//         fmtNum(e.amount),
//         e.source,
//         e.notes || '—',
//       ]);

//       const otColors = overtime.map(() => C.green);

//       y = drawTable(doc, marginL, y,
//         ['Date','Type','Min','Capped','Rate','Amount','Source','Notes'],
//         otRows,
//         [52, 75, 32, 42, 35, 55, 40, 69],
//         { headerBg: C.navy, rowHeight: 16, fontSize: 7.5, rowColors: otColors }
//       );

//       // OT Total
//       const otTotal = overtime.reduce((s, e) => s + (e.amount || 0), 0);
//       y += 4;
//       doc.font('Helvetica-Bold').fontSize(9).fillColor(C.navy)
//          .text(`Total Overtime Amount: ${fmtNum(otTotal)}`, marginL, y);
//       y += 16;
//     }

//     /* ══════════════════════════════════════════
//        PAGE 3+ — Daily Details
//     ══════════════════════════════════════════ */
//     if (days && days.length > 0) {
//       doc.addPage();
//       pageHeader(doc, userName, periodStr);
//       y = 58;

//       y = sectionH(doc, 'Daily Attendance Details', y);

//       const dayHeaders = [
//         'Date','Day','Status',
//         'In','Out','Late','Early Lv','Transit',
//         'OT In','OT Out','Mode','Notes'
//       ];
//       const dayWidths = [52, 40, 60, 38, 38, 34, 34, 34, 34, 34, 36, 100
//         //82
//       ];

//       //const ROWS_PER_PAGE = 29;
//       const ROWS_PER_PAGE = Math.floor((doc.page.height - 180) / 30);
//       const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

//       for (let i = 0; i < sorted.length; i += ROWS_PER_PAGE) {
//         const chunk      = sorted.slice(i, i + ROWS_PER_PAGE);
//         const rowColors  = chunk.map(d => DAY_BG[d.decisionType] || C.white);

//         const dayRows = chunk.map(d => {
//           // Transit info
//           const tStr = d.transits?.length
//             ? d.transits.map(t =>
//                 `${t.fromBranchName||'?'}→(${t.deductionMinutes}m)`
//               ).join(' ')
//             : '—';

//           // Admin notes
//           //const notesStr = (d.adminNotes||[]).join(' ').slice(0, 25)
//           const notesStr = (d.adminNotes||[]).join(' ')
//             || (d.adminOverride ? `Override: ${d.adminOverride.decision}` : '—');

//           return [
//             d.date,
//             (d.weekday || '').slice(0, 3),
//             DAY_LBL[d.decisionType] || d.dayStatus || '—',
//             fmtTime(d.firstCheckInTime),
//             fmtTime(d.lastCheckOutTime),
//             d.totalLateMinutes       ? fmtMin(d.totalLateMinutes)       : '—',
//             d.totalEarlyLeaveMinutes ? fmtMin(d.totalEarlyLeaveMinutes) : '—',
//             d.totalTransitDeductionMinutes ? fmtMin(d.totalTransitDeductionMinutes) : '—',
//             d.earlyArrivalMinutes    ? fmtMin(d.earlyArrivalMinutes)    : '—',
//             d.lateDepartureMinutes   ? fmtMin(d.lateDepartureMinutes)   : '—',
//             d.workMode === 'REMOTE' ? 'Remote' : 'Onsite',
//             notesStr,
//           ];
//         });

//         y = drawTable(doc, marginL, y, dayHeaders, dayRows, dayWidths, {
//           headerBg: C.navy, rowHeight: 26, fontSize: 6.8, rowColors
//         });

//         if (i + ROWS_PER_PAGE < sorted.length) {
//           doc.addPage();
//           pageHeader(doc, userName, periodStr);
//           y = 58;
//         }
//       }

//       // Legend
//       y += 8;
//       const legend = [
//         [C.green,   'Working'],
//         [C.red,     'Absent / Unpaid Leave'],
//         ['#D9EAD3', 'Paid Leave'],
//         ['#EFEFEF', 'Non-Working / Holiday'],
//       ];
//       doc.font('Helvetica').fontSize(7).fillColor(C.grey)
//          .text('Legend:', marginL, y);
//       y += 10;
//       legend.forEach(([color, label]) => {
//         doc.rect(marginL, y, 10, 8).fill(color).stroke('#999999');
//         doc.font('Helvetica').fontSize(7).fillColor(C.black)
//            .text(label, marginL + 14, y + 1);
//         y += 12;
//       });
//     }

//     doc.end();
//   });
// }

// module.exports = generateUserPdf;















'use strict';

const puppeteer = require('puppeteer-core');
const { buildPdfHtml } = require('./html/buildPdfHtml');
const fs = require('fs');

async function generateUserPdf(reportData, outputPath) {
  const isProduction = process.env.NODE_ENV === 'production';

  let browser;

  if (isProduction) {
    const chromium = require('@sparticuz/chromium');
    browser = await puppeteer.launch({
      executablePath: await chromium.executablePath(),
      args: chromium.args,
      headless: chromium.headless,
    });
  } else {
    browser = await puppeteer.launch({
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
      timeout: 60000,
    });
  }

  try {
    const html = buildPdfHtml(reportData);
    const page = await browser.newPage();

    // ✅ زود الـ timeout
    page.setDefaultNavigationTimeout(120000);
    page.setDefaultTimeout(120000);

    // ✅ setContent مع domcontentloaded بدل networkidle0
    await page.setContent(html, {
      waitUntil: 'domcontentloaded',
      timeout: 120000,
    });

    // ✅ استنى شوية بعد الـ setContent
    await new Promise(r => setTimeout(r, 1000));

    // ✅ احفظ كـ buffer الأول
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '15mm', bottom: '15mm', left: '10mm', right: '10mm' },
      timeout: 120000,
    });

    // ✅ اكتب الـ buffer على D:
    fs.writeFileSync(outputPath, pdfBuffer);

  } finally {
    await browser.close();
  }
}

module.exports = generateUserPdf;

// // generateUserPdf.js
// 'use strict';
// /**
//  * helpers/reports/generateUserPdf.js
//  * PDF تقرير موظف واحد — شهري كامل
//  * Uses: @sparticuz/chromium + puppeteer-core
//  */

// const chromium = require('@sparticuz/chromium');
// const puppeteer = require('puppeteer-core');
// const { buildPdfHtml } = require('./html/buildPdfHtml');

// // async function generateUserPdf(reportData, outputPath) {
// //   const browser = await puppeteer.launch({
// //     executablePath: await chromium.executablePath(),
// //     args: chromium.args,
// //     headless: chromium.headless,
// //   });

// //   try {
// //     const html = buildPdfHtml(reportData);
// //     const page = await browser.newPage();
// //     await page.setContent(html, { waitUntil: 'networkidle0' });
// //     await page.pdf({
// //       path: outputPath,
// //       format: 'A4',
// //       printBackground: true,
// //       margin: { top: '15mm', bottom: '15mm', left: '10mm', right: '10mm' },
// //     });
// //   } finally {
// //     await browser.close();
// //   }
// // }








// // local fallback — لو مفيش chromium
// async function generateUserPdf(reportData, outputPath) {
//   let browser;

//   try {
//     // Production: Railway / Render
//     const chromium = require('@sparticuz/chromium');
//     const execPath = await chromium.executablePath();

//     browser = await puppeteer.launch({
//       executablePath: execPath,
//       args: chromium.args,
//       headless: chromium.headless,
//     });
//   } catch (e) {
//     // Local fallback — لو مفيش chromium
//     throw new Error('PDF generation only supported on production server. ' + e.message);
//   }

//   try {
//     const html = buildPdfHtml(reportData);
//     const page = await browser.newPage();
//     await page.setContent(html, { waitUntil: 'networkidle0' });
//     await page.pdf({
//       path: outputPath,
//       format: 'A4',
//       printBackground: true,
//       margin: { top: '15mm', bottom: '15mm', left: '10mm', right: '10mm' },
//     });
//   } finally {
//     await browser.close();
//   }
// }
// module.exports = generateUserPdf;