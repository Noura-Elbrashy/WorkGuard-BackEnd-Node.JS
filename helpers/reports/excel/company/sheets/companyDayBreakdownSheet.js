// // excel/company/sheets/companyDayBreakdownSheet.js

// const {
//   NAVY, GREY, WHITE, DAY_FILL,
// } = require('../constants');

// const {
//   fill, hairBorder, thinBorder, center, titleRow, headerRow,
// } = require('../styles');

// const { fmtMin, fmtTime, periodLabel } = require('../formatters');

// module.exports = function buildCompanyDayBreakdownSheet(wb, report) {
//   const employees = report.employees || [];
//   const hasDays   = employees.some(e => e.days?.length > 0);
//   if (!hasDays) return;

//   const ws  = wb.addWorksheet('Day Breakdown');
//   const tz  = report.meta?.timezone || 'UTC';
//   const COL = 14;

//   ws.views     = [{ state: 'frozen', xSplit: 0, ySplit: 2 }];
//   ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: COL } };

//   ws.columns = [
//     { width: 24 }, // Employee
//     { width: 12 }, // Date
//     { width: 10 }, // Weekday
//     { width: 16 }, // Decision
//     { width: 12 }, // Status
//     { width: 10 }, // Mode
//     { width: 10 }, // Check In
//     { width: 10 }, // Check Out
//     { width: 11 }, // Late
//     { width: 13 }, // Early Leave
//     { width: 12 }, // Transit
//     { width: 12 }, // OT Arrival
//     { width: 12 }, // Late Dep.
//     { width: 40 }, // Notes
//   ];

//   titleRow(ws, `Day Breakdown — ${periodLabel(report)}`, COL, NAVY, 12);

//   const hdr = headerRow(ws, [
//     'Employee', 'Date', 'Day', 'Decision', 'Status',
//     'Mode', 'Check In', 'Check Out',
//     'Late\n(min)', 'Early\n(min)', 'Transit\n(min)',
//     'OT Arrival\n(min)', 'Late Dep.\n(min)', 'Notes',
//   ], NAVY);
//   hdr.height = 32;

//   employees.forEach(emp => {
//     (emp.days || []).forEach(d => {
//       const bg  = DAY_FILL[d.decisionType] || WHITE;
//       const row = ws.addRow([
//         emp.name || '',
//         d.date   || '',
//         (d.weekday || '').slice(0, 3),
//         d.decisionType || '',
//         d.dayStatus    || '',
//         d.workMode === 'REMOTE' ? 'Remote' : 'Onsite',
//         d.firstCheckInTime  ? fmtTime(d.firstCheckInTime,  d.firstCheckInTimezone  || tz) : '',
//         d.lastCheckOutTime  ? fmtTime(d.lastCheckOutTime,  d.lastCheckOutTimezone  || tz) : '',
//         d.totalLateMinutes             ?? 0,
//         d.totalEarlyLeaveMinutes       ?? 0,
//         d.totalTransitDeductionMinutes ?? 0,
//         d.earlyArrivalMinutes          ?? 0,
//         d.lateDepartureMinutes         ?? 0,
//         (d.adminNotes || []).join(' | '),
//       ]);

//       row.height = 18;
//       row.eachCell({ includeEmpty: true }, cell => {
//         cell.fill      = fill(bg);
//         cell.font      = { size: 8.5, name: 'Arial' };
//         cell.alignment = center();
//         cell.border    = hairBorder();
//       });
//       row.getCell(1).alignment  = { horizontal: 'left', vertical: 'middle', indent: 1 };
//       row.getCell(14).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
//     });
//   });
// };












//no use



// excel/company/sheets/companyDayBreakdownSheet.js
//
// ✅ Uses shared helpers
// ✅ Break deduction + gap columns
// ✅ Invalid / Incomplete flags
// ✅ Policy name from snapshot
// ✅ Override indicator
// ✅ Payroll locked flag
// ✅ DAY_LBL for readable status

const {
  NAVY, BLUE, WHITE, GREY, RED, YELLOW, DAY_FILL, DAY_LBL,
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
  fmtMin,
  fmtTime,
  fmtDate,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
  applyAutoFilter,
} = require('../../shared/worksheetHelpers');

module.exports = function buildCompanyDayBreakdownSheet(wb, report) {
  const employees = report.employees || [];
  const hasDays   = employees.some(e => e.days?.length > 0);
  if (!hasDays) return;

  const ws  = createSheet(wb, 'Day Breakdown');
  const TZ  = report.meta?.timezone || 'UTC';
  const COL = 18;

  ws.columns = [
    { width: 24 }, // 1  Employee
    { width: 20 }, // 2  Branch
    { width: 12 }, // 3  Date
    { width: 10 }, // 4  Weekday
    { width: 20 }, // 5  Decision
    { width: 10 }, // 6  Mode
    { width: 10 }, // 7  Check In
    { width: 10 }, // 8  Check Out
    { width: 11 }, // 9  Late (min)
    { width: 13 }, // 10 Early Leave
    { width: 12 }, // 11 Transit
    { width: 12 }, // 12 Break Time
    { width: 12 }, // 13 Break Ded.
    { width: 12 }, // 14 OT Arrival
    { width: 12 }, // 15 Late Dep.
    { width: 10 }, // 16 Invalid
    { width: 12 }, // 17 Locked
    { width: 50 }, // 18 Notes / Policy
  ];

  ws.views      = [{ state: 'frozen', xSplit: 0, ySplit: 2 }];

  /* ── Title ── */
  titleRow(ws, `Day Breakdown — ${periodLabel(report)}`, COL, NAVY, 12);

  /* ── Header ── */
  const hdr = headerRow(ws, [
    'Employee', 'Branch', 'Date', 'Day', 'Status',
    'Mode', 'Check In', 'Check Out',
    'Late\n(min)', 'Early\n(min)', 'Transit\n(min)',
    'Break\nTime', 'Break\nDed.',
    'OT\nArrival', 'Late\nDep.',
    'Invalid', 'Locked',
    'Notes / Policy',
  ], NAVY);
  hdr.height = 36;

  applyAutoFilter(ws, hdr.number, COL);

  employees.forEach(emp => {
    const branchLabel = (emp.branches || []).map(b => b.name).join(' | ');

    (emp.days || []).forEach(d => {
      const bg = DAY_FILL[d.decisionType] || WHITE;

      const status =
        d.decisionType === 'NON_WORKING_DAY'
          ? d.nonWorkingReason === 'HOLIDAY'  ? 'Holiday'
          : d.nonWorkingReason === 'WEEKLY_OFF' ? 'Weekly Off'
          : 'Non-Working'
          : DAY_LBL?.[d.decisionType] || d.dayStatus || d.decisionType || '';

      // Notes: admin notes + override + policy name
      const noteParts = [
        ...(d.adminNotes || []),
        d.adminOverride
          ? `Override: ${d.adminOverride.decision}`
          : null,
        d.policySnapshot?.name
          ? `Policy: ${d.policySnapshot.name}`
          : null,
        (d.branchesVisited || []).length
          ? `Branches: ${(d.branchesVisited || []).map(b => b.name).join(', ')}`
          : null,
      ].filter(Boolean);

      const row = ws.addRow([
        emp.name  || '',
        branchLabel,
        d.date    || '',
        (d.weekday || '').slice(0, 3),
        status,
        d.workMode === 'REMOTE' ? 'Remote' : 'Onsite',

        d.firstCheckInTime
          ? fmtTime(d.firstCheckInTime,  d.firstCheckInTimezone  || d.shiftTimezone || TZ)
          : '',

        d.lastCheckOutTime
          ? fmtTime(d.lastCheckOutTime,  d.lastCheckOutTimezone  || d.shiftTimezone || TZ)
          : '',

        d.totalLateMinutes             ?? 0,
        d.totalEarlyLeaveMinutes       ?? 0,
        d.totalTransitDeductionMinutes ?? 0,

        d.totalGapMinutes              ? fmtMin(d.totalGapMinutes)          : '',
        d.totalGapDeductionMinutes     ? fmtMin(d.totalGapDeductionMinutes) : '',

        d.earlyArrivalMinutes          ?? 0,
        d.lateDepartureMinutes         ?? 0,

        d.allInvalid           ? '⚠️ Yes' : '',
        d.payrollLocked        ? '🔒 Yes' : '',

        noteParts.join(' | '),
      ]);

      row.height = 18;

      row.eachCell({ includeEmpty: true }, cell => {
        cell.fill      = fill(bg);
        cell.font      = { size: 8.5, name: 'Arial' };
        cell.alignment = center();
        cell.border    = hairBorder();
      });

      // Left-align text columns
      row.getCell(1).alignment  = { horizontal: 'left', vertical: 'middle', indent: 1 };
      row.getCell(2).alignment  = { horizontal: 'left', vertical: 'middle', indent: 1 };
      row.getCell(18).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      // Highlight invalid
      if (d.allInvalid) {
        row.getCell(16).fill = fill('FEE2E2');
        row.getCell(16).font = { bold: true, size: 8.5, name: 'Arial' };
      }

      // Highlight break deduction
      if ((d.totalGapDeductionMinutes ?? 0) > 0) {
        row.getCell(13).fill = fill('FEF3C7');
      }

      // Highlight late
      if ((d.totalLateMinutes ?? 0) > 0) {
        row.getCell(9).fill = fill('FEF3C7');
      }
    });
  });
};