
// /**
//  * helpers/reports/generateUserExcel.js
//  * Excel تقرير موظف واحد — شهري كامل
//  * Requires: npm install exceljs
//  *
//  * Sheet 1: Employee Info + Payroll Status + Summary
//  * Sheet 2: Leave Balance + Leaves
//  * Sheet 3: Overtime Entries
//  * Sheet 4: Daily Attendance (30 rows + color coded)
//  */




// const ExcelJS = require('exceljs');

// /* ═══════════════════════════════════════════
//    THEME
// ═══════════════════════════════════════════ */
// const NAVY   = '1F3864';
// const BLUE   = '2F75B6';
// const GREEN  = 'E2EFDA';
// const RED    = 'FCE4D6';
// const YELLOW = 'FFF2CC';
// const GREY   = 'F2F7FC';
// const WHITE  = 'FFFFFF';
// const LBLUE  = 'D6E4F7';

// const DAY_FILL = {
//   WORKING_DAY:          'E2EFDA',
//   ABSENT_NO_PERMISSION: 'FCE4D6',
//   LEAVE_PAID:           'D9EAD3',
//   LEAVE_UNPAID:         'FFDDC1',
//   NON_WORKING_DAY:      'EFEFEF',
//   NO_DATA:              'F8F8F8',
// };
// const DAY_LBL = {
//   WORKING_DAY:          'Working Day',
//   ABSENT_NO_PERMISSION: 'Absent',
//   LEAVE_PAID:           'Paid Leave',
//   LEAVE_UNPAID:         'Unpaid Leave',
//   NON_WORKING_DAY:      'Non-Working',
//   NO_DATA:              'No Data',
// };
// const PAYROLL_FILL = {
//   approved:      GREEN,
//   draft:         YELLOW,
//   not_generated: RED,
// };
// const PAYROLL_LBL = {
//   approved:      'Approved ✓',
//   draft:         'Draft ⏳',
//   not_generated: 'Not Generated ✗',
// };
// const OT_TYPE_LBL = {
//   BEFORE_SHIFT:      'Before Shift',
//   AFTER_SHIFT_DAY:   'After Shift (Day)',
//   AFTER_SHIFT_NIGHT: 'After Shift (Night)',
//   WEEKLY_OFF:        'Weekly Off',
//   HOLIDAY:           'Holiday',
//   EXCEPTIONAL:       'Exceptional',
// };
// const LEAVE_LBL = { annual: 'Annual', sick: 'Sick', unpaid: 'Unpaid' };

// /* ═══════════════════════════════════════════
//    STYLE HELPERS
// ═══════════════════════════════════════════ */
// const fill       = hex => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + hex } });
// const border     = () => { const s = { style: 'thin'  }; return { top:s, bottom:s, left:s, right:s }; };
// const hairBorder = () => { const s = { style: 'hair'  }; return { top:s, bottom:s, left:s, right:s }; };
// const center     = () => ({ horizontal: 'center', vertical: 'middle' });

// /* ═══════════════════════════════════════════
//    FORMAT HELPERS  ✅ tenant timezone only
// ═══════════════════════════════════════════ */
// function fmtNum(v, dec = 2) {
//   if (v == null) return '';
//   const n = Number(v);
//   return isNaN(n) ? '' : Number(n.toFixed(dec));
// }

// function fmtMin(m) {
//   if (!m) return '';
//   return `${Math.floor(m / 60)}h ${m % 60}m`;
// }

// function fmtDateTime(value, timezone) {
//   if (!value) return '';
//   try {
//     return new Date(value).toLocaleString('en-GB', {
//       timeZone: timezone || 'UTC',
//       year: 'numeric', month: '2-digit', day: '2-digit',
//       hour: '2-digit', minute: '2-digit',
//     });
//   } catch { return ''; }
// }

// function fmtTime(value, timezone) {
//   if (!value) return '';

//   const tz = timezone || 'UTC';

//   try {
//     const time = new Date(value).toLocaleTimeString('en-GB', {
//       timeZone: tz,
//       hour: '2-digit',
//       minute: '2-digit',
//     });

//     return `${time} (${tz})`;
//   } catch {
//     return '';
//   }
// }

// function fmtDate(value, timezone) {
//   if (!value) return '';
//   try {
//     return new Date(value).toLocaleDateString('en-GB', {
//       timeZone: timezone || 'UTC',
//       year: 'numeric', month: '2-digit', day: '2-digit',
//     });
//   } catch { return ''; }
// }


// function fmtPolicyRate(v) {
//   if (v == null) return '';

//   return `${(Number(v) * 100).toFixed(0)}% / hr`;
// }




// /* ═══════════════════════════════════════════
//    ROW / SECTION HELPERS
// ═══════════════════════════════════════════ */
// function styleRow(row, bgHex, bold = false, size = 9, fgHex = '000000') {
//   row.height = bold ? 22 : 17;
//   row.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(bgHex);
//     cell.font      = { bold, size, color: { argb: 'FF' + fgHex } };
//     cell.alignment = center();
//     cell.border    = hairBorder();
//   });
// }

// function titleRow(ws, text, colCount, bgHex, size = 13) {
//   ws.mergeCells(1, 1, 1, colCount);
//   const cell     = ws.getCell('A1');
//   cell.value     = text;
//   cell.fill      = fill(bgHex);
//   cell.font      = { bold: true, size, color: { argb: 'FFFFFFFF' } };
//   cell.alignment = { horizontal: 'center', vertical: 'middle' };
//   ws.getRow(1).height = 30;
// }

// function sectionRow(ws, text, colCount, bgHex = NAVY) {
//   const rowNum = ws.rowCount + 1;
//   ws.mergeCells(rowNum, 1, rowNum, colCount);
//   const cell     = ws.getCell(rowNum, 1);
//   cell.value     = text;
//   cell.fill      = fill(bgHex);
//   cell.font      = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
//   cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   ws.getRow(rowNum).height = 20;
//   return rowNum + 1;
// }

// function headerRow(ws, values, bgHex) {
//   const row = ws.addRow(values);
//   row.height = 20;
//   row.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(bgHex);
//     cell.font      = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
//     cell.alignment = center();
//     cell.border    = border();
//   });
//   return row;
// }

// function kvRow(ws, label1, val1, label2, val2, bgHex = WHITE) {
//   const r = ws.addRow([label1, val1, '', label2, val2]);
//   r.height = 17;
//   [1, 4].forEach(ci => {
//     const c = r.getCell(ci);
//     c.font      = { bold: true, size: 9 };
//     c.fill      = fill(bgHex);
//     c.border    = hairBorder();
//     c.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
//   });
//   [2, 5].forEach(ci => {
//     const c = r.getCell(ci);
//     c.font      = { size: 9, color: { argb: 'FF' + NAVY } };
//     c.fill      = fill(bgHex);
//     c.border    = hairBorder();
//     c.alignment = center();
//   });
//   return r;
// }

// function periodLabel(r) {
//   const p = r.period || {};
//   const M = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
//              'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
//   return `${M[p.month] || p.month} ${p.year}`;
// }

// /* ═══════════════════════════════════════════
//    MAIN
// ═══════════════════════════════════════════ */
// async function generateUserExcel(reportData, outputPath) {
//   const wb = new ExcelJS.Workbook();
//   wb.creator  = 'WorkGuard';
//   wb.modified = new Date();

//   const {
//     userBasic: u,
//     period,
//     payrollStatus,
//     payrollRun: pr,
//     attendanceStats: att,
//     days,
//     leaves,
//     overtime,
//     attendancePolicies,
//     overtimePolicies,
//   bonusPolicies,
//     leaveBalance: lb,
//     feedback: fb,
//     timezone: tz,
//   } = reportData;

//   const t       = att || {};
//   const periStr = periodLabel(reportData);
//   const TZ      = tz || 'UTC';   // ✅ single source of truth للعرض

//   /* ══════════════════════════════════════════
//      SHEET 1 — Summary
//   ══════════════════════════════════════════ */
//   {
//     const ws = wb.addWorksheet('Summary', { views: [{ showGridLines: false }] });
//     ws.columns = [
//   { width: 28 },
//   { width: 42 },
//   { width: 10 },
//   { width: 28 },
//   { width: 42 },
// ];
//     // ws.columns = [
//     //   { width: 24 }, { width: 26 }, { width: 10 }, { width: 24 }, { width: 26 },
//     // ];

//     titleRow(ws, `Employee Report — ${periStr}`, 5, NAVY, 13);
//     ws.addRow([]);

//     // ── Employee Information ───────────────
//     sectionRow(ws, '👤 Employee Information', 5, NAVY);

//     const rehireDate = u?.employmentHistory?.length > 1
//       ? u.employmentHistory[u.employmentHistory.length - 1].startDate
//       : null;

//     // ✅ شيلنا Admin Scope/Branches — internal data
//     const empRows = [
//       ['Name',             u.name  || '',   'Email',            u.email || ''],
//       ['Role',             u.role  || '',   'Status',           u.currentStatus || 'active'],
//       ['Base Salary',      fmtNum(u.salary), 'Work Hours',
//         u.workStartTime && u.workEndTime ? `${u.workStartTime} → ${u.workEndTime}` : ''],
//       ['Work Days',        (u.workingDaysNames || []).join(', '), 'Night Shift', u.isNightShift ? 'Yes' : 'No'],
//       ['Branch',           (u.branches || []).map(b => b.name).join(', '),
//        'Department',       (u.departments || []).map(d => d.name).join(', ')],
//       ['Employment Start', fmtDate(u.employmentStartDate, TZ),
//        'Rehire Date',      fmtDate(rehireDate, TZ)],
//        [
//  'Transit Allowance',
//  u.allowedTransitMinutes != null
//    ? fmtMin(u.allowedTransitMinutes)
//    : 'Branch Default',

//  'Work TZ',
//  u.workTimezone || '—'
// ],

//       // ✅ Report Timezone row
//       ['Report Timezone',  TZ, 'Generated At', fmtDateTime(new Date(), TZ)],
//     ];

//     empRows.forEach((row, i) => {
//       kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY);
//     });

//     ws.addRow([]);

//     // ── Employment Timeline ────────────────
//     sectionRow(ws, '📋 Employment Timeline', 5, NAVY);
//     headerRow(ws, ['Status', 'Start Date', 'End Date', '', ''], NAVY);

//     (u.employmentHistory || []).forEach(e => {
//       const r = ws.addRow([
//         (e.status || '').charAt(0).toUpperCase() + (e.status || '').slice(1),
//         fmtDate(e.startDate, TZ),
//         fmtDate(e.endDate,   TZ),
//         '', '',
//       ]);
//       const bg = e.status === 'active' ? GREEN
//                : e.status === 'terminated' ? RED : GREY;
//       styleRow(r, bg);
//     });

//     ws.addRow([]);


//     //🔐 Administrative Access

//     if (u.adminScope?.type) {
//   ws.addRow([]);

//   sectionRow(ws, '🔐 Administrative Access', 5, BLUE);

//   kvRow(
//     ws,
//     'Admin Scope',
//     u.adminScope?.type || '—',
//     'Access Level',
//     u.role || '—',
//     WHITE
//   );

//   kvRow(
//     ws,
//     'Managed Branches',
//     u.adminScope?.type === 'GLOBAL'
//       ? 'All Branches'
//       : (u.adminScope?.branches || [])
//           .map(b => b.name)
//           .join(', ') || '—',
//     '',
//     '',
//     GREY
//   );
// }

//     // ── Payroll Status ─────────────────────
//     sectionRow(ws, '💰 Payroll Status', 5, NAVY);
//     {
//       const r = ws.addRow([
//         'Status', PAYROLL_LBL[payrollStatus] || payrollStatus,
//         '', 'Approved At', pr?.approvedAt ? fmtDateTime(pr.approvedAt, TZ) : '',
//       ]);
//       r.height = 20;
//       r.getCell(1).font      = { bold: true, size: 10 };
//       r.getCell(2).fill      = fill(PAYROLL_FILL[payrollStatus] || WHITE);
//       r.getCell(2).font      = { bold: true, size: 10 };
//       r.getCell(2).alignment = center();
//       r.getCell(4).font      = { bold: true, size: 9 };
//       r.getCell(5).font      = { size: 9 };
//       r.eachCell({ includeEmpty: true }, c => { c.border = hairBorder(); });

//       if (pr) {

//   kvRow(
//     ws,
//     'Generated By',
//     pr.generatedBy?.name ||
//     pr.generatedBy?.email ||
//     'System',

//     'Generated At',
//     pr.generatedAt
//       ? fmtDateTime(pr.generatedAt, TZ)
//       : '—',

//     GREY
//   );

//   kvRow(
//     ws,
//     'Approved By',
//     pr.approvedBy?.name ||
//     pr.approvedBy?.email ||
//     '—',

//     'Approved At',
//     pr.approvedAt
//       ? fmtDateTime(pr.approvedAt, TZ)
//       : '—',

//     WHITE
//   );
// }
//     }

//     if (pr) {
//       const payRows = [
//         ['Base Salary',        fmtNum(pr.baseSalary),          'Expected Days',    fmtNum(pr.expectedWorkingDays, 0)],
//         ['Daily Rate',         fmtNum(pr.dailySalary),          'Actual Days',      fmtNum(pr.actualWorkingDays,   0)],
//         ['Hourly Rate',        fmtNum(pr.hourlySalary),         'Absences',         fmtNum(pr.details?.absences,   0)],
//         ['Absence Deduction',  fmtNum(pr.deductions.absence),   'Paid Leave Days',  fmtNum(pr.details?.paidLeaveDays, 0)],
//         ['Late Deduction',     fmtNum(pr.deductions.late),      'Unpaid Days',      fmtNum(pr.details?.approvedUnpaidDays, 0)],
//         ['Early Deduction',    fmtNum(pr.deductions.earlyLeave),'Late Deduct Days', fmtNum(pr.details?.lateDeductionDays, 0)],
//         ['Transit Deduction',  fmtNum(pr.deductions.transit),   'OT Total',         fmtNum(pr.overtime.total)],
//         ['Break Deduction',    fmtNum(pr.deductions.gap ?? 0),  'Bonus Total',      fmtNum(pr.bonus.total)],   // ✅ جديد
//         ['Total Deductions',   fmtNum(pr.deductions.total),     '', ''],
//         ['NET SALARY',         fmtNum(pr.netSalary),            '', ''],
//       ];

//       payRows.forEach((row, i) => {
//         const r   = ws.addRow([row[0], row[1], '', row[2], row[3]]);
//         r.height  = 17;
//         const bg  = row[0] === 'NET SALARY' ? YELLOW : (i % 2 === 0 ? WHITE : GREY);
//         [1, 2, 4, 5].forEach(ci => {
//           const c     = r.getCell(ci);
//           c.fill      = fill(bg);
//           c.font      = row[0] === 'NET SALARY'
//             ? { bold: true, size: 10, color: { argb: 'FF' + NAVY } }
//             : { size: 9, bold: ci === 1 || ci === 4 };
//           c.alignment = (ci === 1 || ci === 4)
//             ? { horizontal: 'left', vertical: 'middle', indent: 1 } : center();
//           c.border    = hairBorder();
//         });
//       });

    


//     }

//     ws.addRow([]);

//     // ── Attendance Summary ─────────────────
//     sectionRow(ws, '📅 Attendance Summary', 5, NAVY);

//     const attData = [
//       ['Working Days',      fmtNum(t.workingDays,     0), 'Late Minutes',        fmtMin(t.totalLateMinutes)],
//       ['Absent Days',       fmtNum(t.absentDays,      0), 'Early Leave',         fmtMin(t.totalEarlyLeaveMinutes)],
//       ['Paid Leave',        fmtNum(t.paidLeaveDays,   0), 'Transit Deduction',   fmtMin(t.totalTransitDeductionMinutes)],
//       ['Unpaid Leave',      fmtNum(t.unpaidLeaveDays, 0), 'Break Deduction',     fmtMin(t.totalGapDeductionMinutes)],   // ✅
//       ['Holiday Days',      fmtNum(t.holidayDays,     0), 'Break Violations',    fmtNum(t.daysWithBreakViolations, 0)],  // ✅
//       ['Weekly Off Days',  fmtNum(t.nonWorkingDays,  0), 'Remote Days',         fmtNum(t.remoteWorkDays, 0)],
//       ['Invalid Days',      fmtNum(t.invalidDays,     0), 'Onsite Days',         fmtNum(t.onsiteWorkDays, 0)],
//     ];

//     attData.forEach((row, i) => {
//       kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY);
//     });

//     ws.addRow([]);



//     // ── Attendance Insights ────────────────  ✅ جديد
//     sectionRow(ws, '📊 Attendance Insights', 5, BLUE);

//     const insights = [
//       ['Days Without Invalid Attendance Records',     fmtNum(t.perfectAttendanceDays,       0), 'Days With Late Arrival',   fmtNum(t.daysWithLate,              0)],
//       ['Days With Early Leave',       fmtNum(t.daysWithEarlyLeave,          0), 'Days With Break Violation', fmtNum(t.daysWithBreakViolations,   0)],
//       ['Fully Invalid Attendance Days',   fmtNum(t.daysWithInvalidRecords,      0), 'Days With Invalid Attendance Records',fmtNum(t.daysWithIncompleteRecords, 0)],
//       ['Early Arrival (total)',        fmtMin(t.totalEarlyArrivalMinutes),      'Late Departure (total)',    fmtMin(t.totalLateDepartureMinutes)],
//     ];

//     insights.forEach((row, i) => {
//       kvRow(ws, row[0], row[1], row[2], row[3], i % 2 === 0 ? WHITE : GREY);
//     });
//   }

//   /* ══════════════════════════════════════════
//      SHEET 2 — Leaves & Balance
//   ══════════════════════════════════════════ */
//   {
//     const ws = wb.addWorksheet('Leaves', { views: [{ showGridLines: false }] });
//     ws.columns = [
//       { width: 14 }, { width: 14 }, { width: 14 }, { width: 9 }, { width: 10 },
//       { width: 12 }, { width: 20 }, { width: 14 }, { width: 20 },
//     ];

//     titleRow(ws, `Leaves — ${periStr}`, 9, BLUE, 12);
//     ws.addRow([]);

//     if (lb) {
//       sectionRow(ws, `Leave Balance — Year ${lb.year}`, 9, NAVY);
//       headerRow(ws, ['Type', 'Total Days', 'Used', 'Remaining', '', '', '', '', ''], NAVY);

//       const balRows = [
//         ['Annual', fmtNum(lb.annual.total, 0), fmtNum(lb.annual.usedPaid, 0), fmtNum(lb.annual.remaining, 0)],
//         ['Sick',   fmtNum(lb.sick.total,   0), fmtNum(lb.sick.usedPaid,   0), fmtNum(lb.sick.remaining,   0)],
//       ['Unpaid Leave', '—', fmtNum(lb.unpaid.unpaidLeaveDays, 0), '—'],
// ['Absent Days', '—', fmtNum(lb.unpaid.absentDays, 0), '—'],
//         // ['Unpaid / Absent', '—', fmtNum(lb.unpaid.unpaidLeaveDays + lb.unpaid.absentDays, 0), '—'],
//       ];
//       const balColors = [GREEN, GREY, 'EFEFEF'];
//       balRows.forEach((row, i) => {
//         const r = ws.addRow([...row, '', '', '', '', '']);
//         styleRow(r, balColors[i] || WHITE);
//       });
//       ws.addRow([]);
//     }

//     sectionRow(ws, 'Leave Requests This Month', 9, NAVY);
//     headerRow(ws,
//       ['Type', 'Start', 'End', 'Days', 'Paid?', 'Status', 'Reason', 'Decided By', 'Decided At'],
//       NAVY,
//     );

//     if (leaves?.length) {
//       leaves.forEach((l, i) => {
//         const bg = l.status === 'approved' ? GREEN : l.status === 'pending' ? YELLOW : RED;
//         const r  = ws.addRow([
//           LEAVE_LBL[l.leaveType] || l.leaveType,
//           fmtDate(l.startDate, TZ), fmtDate(l.endDate, TZ),
//           fmtNum(l.totalDays, 0),
//           l.isPaid ? 'Paid' : 'Unpaid',
//           l.status,
//           l.reason || '',
//           l.decidedBy ? String(l.decidedBy) : '',
//           fmtDateTime(l.decidedAt, TZ),
//         ]);
//         styleRow(r, bg);
//       });
//     } else {
//       const r = ws.addRow(['No leave requests this month', '', '', '', '', '', '', '', '']);
//       styleRow(r, GREY, false, 9, '888888');
//     }
//   }

//   /* ══════════════════════════════════════════
//      SHEET 3 — Overtime
//   ══════════════════════════════════════════ */
//   {
//     const ws = wb.addWorksheet('Overtime', { views: [{ showGridLines: false }] });
// //     ws.columns = [
// //   { width: 14 }, // Date
// //   { width: 28 }, // Policy
// //   { width: 50 }, // Types
// //   { width: 10 }, // Min
// //   { width: 10 }, // Capped
// //   { width: 12 }, // Rate
// //   { width: 14 }, // Amount
// //   { width: 12 }, // Source
// //   { width: 10 }, // Status
// //   { width: 30 }, // Notes
// // ];
// ws.columns = [
//   { width: 14 }, // Date
//   { width: 30 }, // Policy
//   { width: 34 }, // Type
//   { width: 10 }, // Min
//   { width: 10 }, // Capped
//   { width: 16 }, // Rate
//   { width: 14 }, // Amount
//   { width: 12 }, // Source
//   { width: 10 }, // Status
//   { width: 55 }, // Notes
// ];
//     // ws.columns = [
//     //   { width: 16 }, { width: 20 }, { width: 10 }, { width: 10 },
//     //   { width: 10 }, { width: 14 }, { width: 12 }, { width: 10 }, { width: 25 },
//     // ];

//     titleRow(ws, `Overtime — ${periStr}`, 9, NAVY, 12);
//     ws.addRow([]);
//     headerRow(ws, ['Date','Policy', 'Type', 'Min', 'Capped', 'Rate', 'Amount', 'Source', 'Status', 'Notes'], NAVY);
//     ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: 9 } };

//     const overtimeOnly =
//   (overtime || []).filter(
//     e => e.type !== 'EXCEPTIONAL'
//   );

// if (overtimeOnly.length) {
//       let totalAmt = 0;
//       overtimeOnly.forEach((e, i) => {
//         totalAmt += e.amount || 0;
       
       
//         const r = ws.addRow([
//           fmtDate(e.date, TZ),
//             e.policySnapshot?.name ||
//   e.policyName ||
//   'Overtime Policy',

//           OT_TYPE_LBL[e.type] || e.type,
//           fmtNum(e.minutes, 0),
//           fmtNum(e.cappedMinutes, 0),
//           e.rateType === 'multiplier' ? `×${e.multiplier}` : `${fmtNum(e.fixedRatePerHour, 2)}/h`,
//           fmtNum(e.amount),
//           e.source, e.status, e.notes || '',
//         ]);
//         styleRow(r, i % 2 === 0 ? WHITE : GREY);
//       });
//       ws.addRow([]);
//       const tot = ws.addRow(['TOTAL', '', '', '', '', fmtNum(totalAmt), '', '', '']);
//       styleRow(tot, YELLOW, true, 10);
//     } else {
//       const r = ws.addRow(['No overtime entries this month', '', '', '', '', '', '', '', '']);
//       styleRow(r, GREY, false, 9, '888888');
//     }





// //
//     if (overtimePolicies?.length) {

//   ws.addRow([]);

//   sectionRow(
//     ws,
//     '⚡ Applied Overtime Policies',
//     10,
//     BLUE
//   );

//   overtimePolicies.forEach((p, i) => {

//   const scopeLabel = [
//   p.scope,

//   p.role ||

//   p.branchName ||

//   p.scopeId ||

//   null,
// ]
// .filter(Boolean)
// .join(' • ');

//     const title = ws.addRow([
//       `${p.name || 'Overtime Policy'} • v${p.version || 1}`
//     ]);

//     ws.mergeCells(
//       title.number,
//       1,
//       title.number,
//       10
//     );

//     title.getCell(1).fill = fill(NAVY);

//     title.getCell(1).font = {
//       bold: true,
//       size: 10,
//       color: { argb: 'FFFFFFFF' },
//     };

//     title.getCell(1).border = border();

//     headerRow(ws, [
//       'Scope',
//       // 'From',
//       // 'To',
//       'Timezone',
//       'Types',
//       'Cap',
//     ], NAVY);
// ws.getColumn(3).width = 50;
// ws.getColumn(4).width = 18;


// const row = ws.addRow([
//   scopeLabel || 'Global',

//   p.timezone || TZ,

//   [
//     {
//       key: 'beforeShift',
//       label: 'Before Shift'
//     },
//     {
//       key: 'afterShiftDay',
//       label: 'After Shift (Day)'
//     },
//     {
//       key: 'afterShiftNight',
//       label: 'After Shift (Night)'
//     },
//     {
//       key: 'weeklyOff',
//       label: 'Weekly Off'
//     },
//     {
//       key: 'holiday',
//       label: 'Holiday'
//     },
//   ]
//     .filter(x => p.rules?.[x.key]?.enabled)
//     .map(x => {
//       const r = p.rules[x.key];

//       if (r.rateType === 'multiplier') {
//         return `${x.label} (×${r.multiplier})`;
//       }

//       return `${x.label} (${fmtNum(r.fixedRatePerHour)}/h)`;
//     })
//     .join('\n'),

//   p.monthlyCap?.enabled
//     ? `${p.monthlyCap.maxHours || 0}h`
//     : 'Unlimited',
// ]);

//     styleRow(
//       row,
//       i % 2 === 0 ? WHITE : GREY
//     );

//     row.eachCell(cell => {
//   cell.alignment = {
//     horizontal: 'center',
//     vertical: 'middle',
//     wrapText: true,
//   };
// });

// row.height = 42;

// // row.getCell(3).alignment = {
// //   horizontal: 'left',
// //   vertical: 'middle',
// //   wrapText: true,
// // };

//     ws.addRow([]);
//   });
// }


// //__BONUS SECTION 

//   // if (pr.bonus?.breakdown?.length) {
   
//   if (
//   pr.bonus?.breakdown?.length ||
//   bonusPolicies?.length
// ) {
//   ws.addRow([]);

// sectionRow(ws, '🎁 Bonuses', 9, BLUE);

// ws.getColumn(1).width = 14;
// ws.getColumn(2).width = 18;
// ws.getColumn(3).width = 30;
// ws.getColumn(4).width = 14;
// ws.getColumn(5).width = 12;
// ws.getColumn(6).width = 45;


// headerRow(ws, [
//   'Date',
//   'Type',
//   'Policy',
//   'Amount',
//   'Status',
//   'Notes',
// ], NAVY);


// ws.getColumn(3).width = 28; // Type
// ws.getColumn(5).width = 45; // Conditions


// pr.bonus.breakdown.forEach((b, i) => {

//   const r = ws.addRow([
//     fmtDate(b.date, TZ),

//     b.type || 'Bonus',

//     b.policyName ||
//     b.policySnapshot?.name ||
//     'Bonus Policy',

//     fmtNum(b.amount),

//     b.status || 'approved',

//     b.notes || '',
//   ]);

//   styleRow(
//     r,
//     i % 2 === 0 ? WHITE : GREY
//   );
//   r.eachCell(cell => {
//   cell.alignment = {
//     horizontal: 'center',
//     vertical: 'middle',
//     wrapText: true,
//   };
// });

// r.height = 42;

// });

// ws.addRow([]);

// const totalBonus =
//   pr.bonus.breakdown.reduce(
//     (s, b) => s + (b.amount || 0),
//     0
//   );

// const totalRow = ws.addRow([
//   'TOTAL',
//   '',
//   '',
//   fmtNum(totalBonus),
//   '',
//   '',
// ]);

// styleRow(
//   totalRow,
//   YELLOW,
//   true,
//   10
// );

// if (bonusPolicies?.length) {

//   ws.addRow([]);

//   sectionRow(
//     ws,
//     '🎁 Applied Bonus Policies',
//     10,
//     BLUE
//   );

//   bonusPolicies.forEach((p, i) => {

//     const scopeLabel = [
//       p.scope,
//       p.role ||
//       p.branchName ||
//       p.scopeId ||
//       null,
//     ]
//       .filter(Boolean)
//       .join(' • ');

//     const title = ws.addRow([
//       `${p.name || 'Bonus Policy'} • v${p.version || 1}`
//     ]);

//     ws.mergeCells(
//       title.number,
//       1,
//       title.number,
//       10
//     );

//     title.getCell(1).fill = fill(NAVY);

//     title.getCell(1).font = {
//       bold: true,
//       size: 10,
//       color: { argb: 'FFFFFFFF' },
//     };

//     title.getCell(1).border = border();

//     headerRow(ws, [
//       'Scope',
//       'Timezone',
//       'Type',
//       'Value',
//       'Conditions',
//     ], NAVY);
// const enabledRules = [];

// if (p.rules?.attendanceBonus?.enabled) {
//   enabledRules.push({
//     type: 'Attendance Bonus',

//     value:
//       p.rules.attendanceBonus.reward.type === 'fixed'
//         ? fmtNum(p.rules.attendanceBonus.reward.value)
//         : `${p.rules.attendanceBonus.reward.value}%`,

//     conditions: [
//   p.rules.attendanceBonus.condition.maxAbsences != null
//     ? `Max Absences: ${
//         p.rules.attendanceBonus.condition.maxAbsences
//       }`
//     : null,

//   p.rules.attendanceBonus.condition.maxLateDays != null
//     ? `Max Late Days: ${
//         p.rules.attendanceBonus.condition.maxLateDays
//       }`
//     : null,

//   p.rules.attendanceBonus.condition.maxLateMinutesTotal != null
//     ? `Max Late Minutes: ${
//         p.rules.attendanceBonus.condition.maxLateMinutesTotal
//       }`
//     : null,

//   p.rules.attendanceBonus.condition.maxUnpaidDays != null
//     ? `Max Unpaid Leave Days: ${
//         p.rules.attendanceBonus.condition.maxUnpaidDays
//       }`
//     : null,
// ]
// .filter(Boolean)
// .join('\n'),
//   });
// }

// if (p.rules?.fixedBonus?.enabled) {
//   console.log(
//   'ATT BONUS CONDITIONS:',
//   p.rules?.attendanceBonus?.condition
// );

//   enabledRules.push({
//     type: 'Fixed Bonus',

//     value: fmtNum(
//       p.rules.fixedBonus.amount
//     ),

//     conditions:
//       p.rules.fixedBonus.condition || 'always',
//   });
// }

// ws.getColumn(1).width = 28; // Scope
// ws.getColumn(2).width = 18; // TZ
// ws.getColumn(3).width = 28; // Type
// ws.getColumn(4).width = 14; // Value
// ws.getColumn(5).width = 55; // Conditions

// enabledRules.forEach(rule => {

//   const row = ws.addRow([
//     scopeLabel || 'Global',

//     TZ,

//     rule.type,

//     rule.value,

//     rule.conditions,
//   ]);

//   styleRow(
//     row,
//     i % 2 === 0 ? WHITE : GREY
//   );
// row.eachCell(cell => {
//   cell.alignment = {
//     horizontal: 'left',
//     vertical: 'middle',
//     wrapText: true,
//   };
// });

// row.height = 65;


//   row.getCell(5).alignment = {
//     horizontal: 'left',
//     vertical: 'middle',
//     wrapText: true,
//   };
// });
   
//     ws.addRow([]);
//   });
// }
//   };
    
//   }




  
//   /* ══════════════════════════════════════════
//      SHEET 4 — Daily Details  ✅ + Break cols
//   ══════════════════════════════════════════ */
//   {
//     const ws = wb.addWorksheet('Daily Details', { views: [{ showGridLines: false }] });
//     // ws.columns = [
//     //   { width: 12 }, { width: 10 }, { width: 14 }, { width: 12 }, { width: 12 },
//     //   { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 },
//     //   { width: 12 }, { width: 12 }, { width: 18 }, { width: 50 },
//     // ];

//     titleRow(ws, `Daily Attendance — ${u?.name || ''} — ${periStr}`, 14, NAVY, 12);
//     ws.addRow([]);

//     // ✅ Legend
//     sectionRow(ws, '🎨 Legend', 14, BLUE);
//     const legendItems = [
//       ['Working Day', 'E2EFDA'], ['Absent', 'FCE4D6'], ['Paid Leave', 'D9EAD3'],
//       ['Unpaid Leave', 'FFDDC1'], ['Non-Working / Holiday', 'EFEFEF'],
//     ];
//     const legRow = ws.addRow(legendItems.flatMap(([lbl]) => [lbl, '']));
//     legRow.height = 16;
//     legendItems.forEach(([lbl, hex], i) => {
//       const c = legRow.getCell(i * 2 + 1);
//       c.fill = fill(hex); c.font = { bold: true, size: 8 }; c.border = hairBorder();
//       legRow.getCell(i * 2 + 2).fill = fill(hex);
//     });
//     ws.addRow([]);


//     /* ─────────────────────────────────────
//    Applied Attendance Policies
// ───────────────────────────────────── */

// ws.columns = [
//   { width: 20 },
//   { width: 18 },
//   { width: 18 },
//   { width: 18 },
//   { width: 18 },
//   { width: 22 },
//   { width: 12 },
//   { width: 12 },
//   { width: 12 },
//   { width: 12 },
//   { width: 55 },
//   { width: 12 },
//   { width: 18 },
//   { width: 35 },
// ];

// const tzRow = ws.addRow([
//   'Report Timezone',
//   TZ,
// ]);

// tzRow.getCell(1).font = {
//   bold: true,
//   size: 9,
// };

// tzRow.getCell(1).fill = fill(GREY);
// tzRow.getCell(2).fill = fill(GREY);

// tzRow.eachCell(cell => {
//   cell.border = hairBorder();
//   cell.alignment = center();
// });


// const appliedPolicies = attendancePolicies || [];

// if (appliedPolicies.length) {

//   ws.addRow([]);

//   sectionRow(
//     ws,
//     '🛡 Applied Attendance Policies',
//     14,
//     BLUE
//   );




// appliedPolicies.forEach((p, i) => {

//   const scopeLabel = [
//     p.scope,
//     p.role || null,
//   ].filter(Boolean).join(' • ');

//   const fromDate =
//     p.effectiveFrom || p.from || null;

//   const toDate =
//     p.effectiveTo || p.to || null;

//   // ─────────────────────────
//   // Policy Title
//   // ─────────────────────────

//   const title = ws.addRow([
//     `${p.name || 'Attendance Policy'} • v${p.version || 1}`
//   ]);

//   ws.mergeCells(
//     title.number,
//     1,
//     title.number,
//     14
//   );

//   title.height = 20;

// title.getCell(1).fill = fill(NAVY);


//   title.getCell(1).font = {
//     bold: true,
//     size: 10,
//     color: { argb: 'FFFFFFFF' },
//   };

//   title.getCell(1).alignment = {
//     horizontal: 'left',
//     vertical: 'middle',
//     indent: 1,
//   };

//   title.getCell(1).border = border();

//   // ─────────────────────────
//   // Allowances
//   // ─────────────────────────

//   headerRow(ws, [
//     'Scope',
//     'From',
//     'To',
//     'Late Allowance',
//     'Early Leave Allowance',
//     'Break Allowance',
//   ], NAVY);

//   const graceRow = ws.addRow([
//     scopeLabel || 'Global',

//     fromDate
//       ? fmtDate(fromDate, TZ)
//       : '',

//     toDate
//       ? fmtDate(toDate, TZ)
//       : 'Active',

//     fmtMin(p.grace?.lateMinutes || 0),

//     fmtMin(p.grace?.earlyLeaveMinutes || 0),

//     fmtMin(p.grace?.gapMinutes || 0),
//   ]);

//   styleRow(
//     graceRow,
//     i % 2 === 0 ? WHITE : GREY
//   );

// // ws.mergeCells(graceRow.number, 6, graceRow.number, 14);

//   // ─────────────────────────
//   // Rates
//   // ─────────────────────────

//   headerRow(ws, [
//     'Late Deduction Rate',
//     'Early Leave Deduction Rate',
//     'Transit Deduction Rate',
//    'Break Deduction Rate',
//     'Absence Deduction',
//     '',
//   ], NAVY);

//   const ratesRow = ws.addRow([
//     fmtPolicyRate(p.rates?.latePerMinute),

// fmtPolicyRate(p.rates?.earlyLeavePerMinute),

// fmtPolicyRate(p.rates?.transitPerMinute),

// fmtPolicyRate(p.rates?.gapPerMinute),

//     p.absence?.deductSalary === false
//       ? 'No Deduction'
//       : `${((p.absence?.dayRate || 1) * 100).toFixed(0)}%`,

//     '',
//   ]);

//   styleRow(
//     ratesRow,
//     i % 2 === 0 ? GREY : WHITE
//   );
// // ws.mergeCells(ratesRow.number, 6, ratesRow.number, 14);

//   ws.addRow([]);
// });



//   }

//   if (appliedPolicies.length > 1) {

//   ws.addRow([]);

//   const warn = ws.addRow([
//     '⚠ This attendance report includes multiple applied attendance policies due to policy changes during the reporting period.'
//   ]);

//   ws.mergeCells(
//     warn.number,
//     1,
//     warn.number,
//     14
//   );

//   warn.height = 22;

//   warn.getCell(1).fill = fill(YELLOW);

//   warn.getCell(1).font = {
//     italic: true,
//     bold: true,
//     size: 9,
//     color: { argb: 'FF9C6500' }
//   };

//   warn.getCell(1).alignment = {
//     horizontal: 'left',
//     vertical: 'middle',
//     indent: 1,
//     wrapText: true,
//   };

//   warn.getCell(1).border = hairBorder();
// }


// const hdrs = [
//   'Date', 'Day', 'Status',
//   'Check In', 'Check Out',
//   'Deductions',           // ✅ خانة واحدة بدل 4
//   'Break Time','OT In', 'OT Out',
//   'Mode', 'Branch / Notes',
// ];

//     headerRow(ws, hdrs, NAVY);
//     ws.autoFilter = { from: { row: ws.rowCount, column: 1 }, to: { row: ws.rowCount, column: hdrs.length } };

//     const sorted = [...(days || [])].sort((a, b) => a.date.localeCompare(b.date));
// sorted.forEach(d => {
//   const bg = DAY_FILL[d.decisionType] || WHITE;

//   const notesStr = [
//     ...(d.adminNotes || []),
//     d.adminOverride ? `Override: ${d.adminOverride.decision}` : null,
//     (d.branchesVisited || []).map(b => b.name).join(', '),
//   ].filter(Boolean).join(' | ');

//   const statusLabel =
//     d.decisionType === 'NON_WORKING_DAY'
//       ? (d.nonWorkingReason === 'HOLIDAY' ? 'Holiday'
//          : d.nonWorkingReason === 'WEEKLY_OFF' ? 'Weekly Off'
//          : 'Non-Working')
//       : (DAY_LBL[d.decisionType] || d.dayStatus || '');

//   // ✅ Deductions — compact text في خانة واحدة
//   const dedLines = [
//     d.totalLateMinutes             > 0 && `Late: ${fmtMin(d.totalLateMinutes)}`,
//     d.totalEarlyLeaveMinutes       > 0 && `Early: ${fmtMin(d.totalEarlyLeaveMinutes)}`,
//     d.totalTransitDeductionMinutes > 0 && `Transit: ${fmtMin(d.totalTransitDeductionMinutes)}`,
//     // d.totalGapMinutes              > 0 && `Break: ${fmtMin(d.totalGapMinutes)}`,
//     d.totalGapDeductionMinutes     > 0 && `Break Ded.: ${fmtMin(d.totalGapDeductionMinutes)}`,
//   ].filter(Boolean).join('\n');

//   const r = ws.addRow([
//     d.date,
//     (d.weekday || '').slice(0, 3),
//     statusLabel,
//     // fmtTime(d.firstCheckInTime,  TZ),
//     fmtTime(
//   d.firstCheckInTime,
//   d.firstCheckInTimezone || d.shiftTimezone || TZ
// ),
//     // fmtTime(d.lastCheckOutTime,  TZ),
//     fmtTime(d.lastCheckOutTime,  d.lastCheckOutTimezone || d.shiftTimezone || TZ),
//     dedLines || '—',              // ✅ خانة واحدة
   
//    d.totalGapMinutes
//   ? fmtMin(d.totalGapMinutes)
//   : '',
//     d.earlyArrivalMinutes  ? fmtMin(d.earlyArrivalMinutes)  : '',
//     d.lateDepartureMinutes ? fmtMin(d.lateDepartureMinutes) : '',
//     d.workMode === 'REMOTE' ? 'Remote' : 'Onsite',
//     notesStr,
//   ]);

//   r.height = dedLines
//     ? Math.max(16, dedLines.split('\n').length * 14)
//     : 16;

//   r.eachCell({ includeEmpty: true }, cell => {
//     cell.fill      = fill(bg);
//     cell.font      = { size: 8.5 };
//     cell.alignment = center();
//     cell.border    = hairBorder();
//   });

//   // ✅ Deductions cell — left aligned + wrap
//   r.getCell(6).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
//   r.getCell(11).alignment = { horizontal: 'left', vertical: 'middle' };
// });

// // ── Totals row ──
// ws.addRow([]);
// const totDedLines = [
//   t.totalLateMinutes             > 0 && `Late: ${fmtMin(t.totalLateMinutes)}`,
//   t.totalEarlyLeaveMinutes       > 0 && `Early: ${fmtMin(t.totalEarlyLeaveMinutes)}`,
//   t.totalTransitDeductionMinutes > 0 && `Transit: ${fmtMin(t.totalTransitDeductionMinutes)}`,
//   t.totalGapDeductionMinutes     > 0 && `Break Ded.: ${fmtMin(t.totalGapDeductionMinutes)}`,
// ].filter(Boolean);

// const tot = ws.addRow([
//   'TOTAL', '', '', '', '',
//   // ✅ totals في خانة الـ deductions
//   [
//     t.totalLateMinutes             > 0 && `Late: ${fmtMin(t.totalLateMinutes)}`,
//     t.totalEarlyLeaveMinutes       > 0 && `Early: ${fmtMin(t.totalEarlyLeaveMinutes)}`,
//     t.totalTransitDeductionMinutes > 0 && `Transit: ${fmtMin(t.totalTransitDeductionMinutes)}`,
//     // t.totalGapMinutes              > 0 && `Break: ${fmtMin(t.totalGapMinutes)}`,
//     t.totalGapDeductionMinutes     > 0 && `Break Ded.: ${fmtMin(t.totalGapDeductionMinutes)}`,
//   ].filter(Boolean).join('\n') || '—',
//   fmtMin(t.totalGapMinutes),
//   fmtMin(t.totalEarlyArrivalMinutes),
//   fmtMin(t.totalLateDepartureMinutes),
//   '', '',
// ]);


// styleRow(tot, NAVY, true, 9, 'FFFFFF');
// tot.height = Math.max(22, totDedLines.length * 16);

// tot.getCell(6).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
// tot.getCell(7).alignment = { horizontal: 'center', vertical: 'top' };
// tot.getCell(8).alignment = { horizontal: 'center', vertical: 'top' };
// tot.getCell(9).alignment = { horizontal: 'center', vertical: 'top' };


//   }

//   /* ══════════════════════════════════════════
//      SHEET 5 — Feedback  ✅ جديد كامل
//   ══════════════════════════════════════════ */
//   {
//     const ws = wb.addWorksheet('Feedback', { views: [{ showGridLines: false }] });
//     ws.columns = [
//       { width: 12 }, { width: 80 }, { width: 16 }, { width: 20 }, { width: 10 },
//     ];



//     titleRow(ws, `Employee Feedback — ${u?.name || ''}`, 5, NAVY, 12);
//     ws.addRow([]);

//     if (fb) {
//       // Summary
//       sectionRow(ws, '📋 Feedback Summary', 5, NAVY);
//       kvRow(ws, 'Total Entries', fmtNum(fb.total, 0), 'Warnings', fmtNum(fb.warnings, 0), GREY);
//       kvRow(ws, 'Notes',        fmtNum(fb.notes,  0), '',          '',                     WHITE);
//       ws.addRow([]);
//     }

//     sectionRow(ws, '📝 Feedback Entries', 5, NAVY);
//     headerRow(ws, ['Type', 'Message', 'Visible To Employee', 'Created At', 'Edited'], NAVY);

//     const entries = fb?.entries || [];
//     if (entries.length) {
//       entries.forEach((f, i) => {
//         const bg = f.isWarning ? RED : LBLUE;
//         const r  = ws.addRow([
//           f.isWarning ? '⚠️ Warning' : '📝 Note',
//           f.message || '',
//           f.visibleToEmployee ? 'Yes' : 'No',
//           fmtDateTime(f.createdAt, TZ),
//           f.isEdited ? `Yes (${fmtDateTime(f.editedAt, TZ)})` : 'No',
//         ]);
//         r.height = 18;
//         r.eachCell({ includeEmpty: true }, cell => {
//           cell.fill      = fill(bg);
//           cell.font      = { size: 9 };
//           cell.alignment = center();
//           cell.border    = hairBorder();
//         });
//         // Message left-aligned
//         r.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
//       });
//     } else {
//       const r = ws.addRow(['No feedback entries', '', '', '', '']);
//       styleRow(r, GREY, false, 9, '888888');
//     }
//   }

//   await wb.xlsx.writeFile(outputPath);
// }

// module.exports = generateUserExcel;







//  * generateUserExcel.js
const ExcelJS = require('exceljs');

const buildSummarySheet    = require('./sheets/summarySheet');
const buildLeavesSheet     = require('./sheets/leavesSheet');
const buildOvertimeSheet   = require('./sheets/overtimeBonusSheet');
const buildAllowancesSheet = require('./sheets/allowancesSheet');
const buildAdvancesSheet   = require('./sheets/advancesSheet');
const buildAttendanceSheet = require('./sheets/attendanceSheet');
const buildFeedbackSheet   = require('./sheets/feedbackSheet');
const buildHistorySheet = require('../shared/historySheet');

async function generateUserExcel(reportData, outputPath) {
  const wb = new ExcelJS.Workbook();

  buildSummarySheet(wb, reportData);
  buildLeavesSheet(wb, reportData);
  buildOvertimeSheet(wb, reportData);
  buildAllowancesSheet(wb, reportData);   // يتخطى نفسه لو مفيش بدلات
  buildAdvancesSheet(wb, reportData);
  buildAttendanceSheet(wb, reportData);
  buildFeedbackSheet(wb, reportData);
buildHistorySheet(wb, reportData.changeHistory, {
  tz: reportData.timezone,
  title: `Changes During ${reportData.period.month}/${reportData.period.year}`,
  subject: { label: 'Employee', name: reportData.userBasic?.name },
});
  await wb.xlsx.writeFile(outputPath);
}

module.exports = generateUserExcel;