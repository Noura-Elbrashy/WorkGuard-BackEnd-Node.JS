// // excel/user/sheets/attendanceSheet.js

// const {
//   NAVY,
//   BLUE,
//   WHITE,
//   GREY,
//   YELLOW,
//   DAY_FILL,
//   DAY_LBL,
// } = require('../../shared/constants');

// const {
//   fill,
//   hairBorder,
//   center,
//   styleRow,
// } = require('../../shared/styles');

// const {
//   titleRow,
//   sectionRow,
//   headerRow,
// } = require('../../shared/sections');

// const {
//   fmtDate,
//   fmtTime,
//   fmtMin,
//    fmtMoney,
//   periodLabel,
// } = require('../../shared/formatters');

// const {
//   createSheet,
// } = require('../../shared/worksheetHelpers');

// const {
//   renderAttendancePolicies,
// } = require('../../shared/policyTables');




//      const renderDayStatus = (day) => {
//   if (day.decisionType === 'NON_WORKING_DAY') {
//     if (day.nonWorkingReason === 'HOLIDAY') return 'Holiday';
//     if (day.nonWorkingReason === 'WEEKLY_OFF') return 'Weekly Off';
//     return 'Non-Working Day';
//   }

//   if (day.decisionType === 'NOT_EMPLOYED') {
//     return 'Not Employed Yet';
//   }

//   if (day.decisionType === 'PRE_WORKGUARD') {
//     return 'Before WorkGuard Tracking';
//   }

//   return DAY_LBL[day.decisionType] || day.dayStatus || '';
// };

// function buildAttendanceSheet(
//   wb,
//   reportData
// ) {
//   const ws = createSheet(
//     wb,
//     'Daily Details'
//   );

//   const {
//     userBasic,
//     days,
//     attendanceStats,
//     attendancePolicies,
//     timezone,
//   } = reportData;

//   const TZ = timezone || 'UTC';

//   const t = attendanceStats || {};

//   ws.columns = [
//     { width: 20 },
//     { width: 18 },
//     { width: 18 },
//     { width: 18 },
//     { width: 18 },
//     { width: 22 },
//     { width: 12 },
//     { width: 12 },
//     { width: 12 },
//     { width: 12 },
//     { width: 55 },
//     { width: 12 },
//     { width: 18 },
//     { width: 35 },
//   ];

//   titleRow(
//     ws,
//     `Daily Attendance — ${userBasic?.name || ''} — ${periodLabel(reportData)}`,
//     14,
//     NAVY,
//     12
//   );

//   ws.addRow([]);

//   /*
//    ═══════════════════════════════
//    LEGEND
//    ═══════════════════════════════
//   */

//   sectionRow(
//     ws,
//     '🎨 Legend',
//     14,
//     BLUE
//   );

//   const legendItems = [
//     ['Working Day', 'E2EFDA'],
//     ['Absent', 'FCE4D6'],
//     ['Paid Leave', 'D9EAD3'],
//     ['Unpaid Leave', 'FFDDC1'],
//     ['Non-Working / Holiday', 'EFEFEF'],
//      ['Not Employed Yet', 'E7E6E6'],
//   ['Before WorkGuard Tracking', 'F2F2F2'],
//   ];

//   const legendRow = ws.addRow(
//     legendItems.flatMap(
//       ([label]) => [label, '']
//     )
//   );

//   legendRow.height = 16;

//   legendItems.forEach(
//     ([, color], index) => {
//       const cell =
//         legendRow.getCell(
//           index * 2 + 1
//         );

//       cell.fill = fill(color);

//       cell.font = {
//         bold: true,
//         size: 8,
//       };

//       cell.border = hairBorder();

//       legendRow.getCell(
//         index * 2 + 2
//       ).fill = fill(color);
//     }
//   );

//   ws.addRow([]);

//   /*
//    ═══════════════════════════════
//    REPORT TIMEZONE
//    ═══════════════════════════════
//   */

//   const tzRow = ws.addRow([
//     'Report Timezone',
//     TZ,
//   ]);

//   tzRow.getCell(1).font = {
//     bold: true,
//     size: 9,
//   };

//   tzRow.getCell(1).fill =
//     fill(GREY);

//   tzRow.getCell(2).fill =
//     fill(GREY);

//   tzRow.eachCell(cell => {
//     cell.border = hairBorder();
//     cell.alignment = center();
//   });

//   /*
//    ═══════════════════════════════
//    ATTENDANCE POLICIES
//    ═══════════════════════════════
//   */

//   renderAttendancePolicies(
//     ws,
//     attendancePolicies,
//     TZ
//   );

//   /*
//    ═══════════════════════════════
//    MULTI POLICY WARNING
//    ═══════════════════════════════
//   */

//   if (
//     attendancePolicies?.length > 1
//   ) {
//     ws.addRow([]);

//     const warn = ws.addRow([
//       '⚠ This attendance report includes multiple applied attendance policies due to policy changes during the reporting period.',
//     ]);

//     ws.mergeCells(
//       warn.number,
//       1,
//       warn.number,
//       14
//     );

//     warn.height = 22;

//     warn.getCell(1).fill =
//       fill(YELLOW);

//     warn.getCell(1).font = {
//       italic: true,
//       bold: true,
//       size: 9,
//       color: {
//         argb: 'FF9C6500',
//       },
//     };

//     warn.getCell(1).alignment = {
//       horizontal: 'left',
//       vertical: 'middle',
//       indent: 1,
//       wrapText: true,
//     };

//     warn.getCell(1).border =
//       hairBorder();
//   }

//   /*
//    ═══════════════════════════════
//    DAILY TABLE
//    ═══════════════════════════════
//   */

//   const headers = [
//     'Date',
//     'Day',
//     'Status',
//     'Check In',
//     'Check Out',
//     'Deductions',
//     'Break Time',
//     'OT In',
//     'OT Out',
//     'Mode',
//     'Branch / Notes',
//   ];

//   headerRow(
//     ws,
//     headers,
//     NAVY
//   );

//   ws.autoFilter = {
//     from: {
//       row: ws.rowCount,
//       column: 1,
//     },

//     to: {
//       row: ws.rowCount,
//       column: headers.length,
//     },
//   };

//   const sortedDays = [
//     ...(days || []),
//   ].sort((a, b) =>
//     a.date.localeCompare(b.date)
//   );

//   sortedDays.forEach(day => {
//     const bg =
//       DAY_FILL[
//         day.decisionType
//       ] || WHITE;

//     const notes = [
//       ...(day.adminNotes || []),

//       day.adminOverride
//         ? `Override: ${day.adminOverride.decision}`
//         : null,

//       (day.branchesVisited || [])
//         .map(branch => branch.name)
//         .join(', '),
//     ]
//       .filter(Boolean)
//       .join(' | ');


 
// const status = renderDayStatus(day);
//     // const status =
//     //   day.decisionType ===
//     //   'NON_WORKING_DAY'
//     //     ? day.nonWorkingReason ===
//     //       'HOLIDAY'
//     //       ? 'Holiday'
//     //       : day.nonWorkingReason ===
//     //         'WEEKLY_OFF'
//     //       ? 'Weekly Off'
//     //       : 'Non-Working'
//     //     : DAY_LBL[
//     //         day.decisionType
//     //       ] ||
//     //       day.dayStatus ||
//     //       '';

//     const deductions = [
//       day.totalLateMinutes >
//         0 &&
//         `Late: ${fmtMin(day.totalLateMinutes)}`,

//       day.totalEarlyLeaveMinutes >
//         0 &&
//         `Early: ${fmtMin(day.totalEarlyLeaveMinutes)}`,

//       day.totalTransitDeductionMinutes >
//         0 &&
//         `Transit: ${fmtMin(day.totalTransitDeductionMinutes)}`,

//       day.totalGapDeductionMinutes >
//         0 &&
//         `Break Ded.: ${fmtMin(day.totalGapDeductionMinutes)}`,

//         day.deductions?.notEmployed > 0 &&
//   `Not Employed: ${fmtMoney(day.deductions.notEmployed)}`,

//     ]
//       .filter(Boolean)
//       .join('\n');

//     const row = ws.addRow([
//       day.date,

//       (day.weekday || '').slice(
//         0,
//         3
//       ),

//       status,

//       fmtTime(
//         day.firstCheckInTime,
//         day.firstCheckInTimezone ||
//           day.shiftTimezone ||
//           TZ
//       ),

//       fmtTime(
//         day.lastCheckOutTime,
//         day.lastCheckOutTimezone ||
//           day.shiftTimezone ||
//           TZ
//       ),

//       deductions || '—',

//       day.totalGapMinutes
//         ? fmtMin(day.totalGapMinutes)
//         : '',

//       day.earlyArrivalMinutes
//         ? fmtMin(
//             day.earlyArrivalMinutes
//           )
//         : '',

//       day.lateDepartureMinutes
//         ? fmtMin(
//             day.lateDepartureMinutes
//           )
//         : '',

//       day.workMode === 'REMOTE'
//         ? 'Remote'
//         : 'Onsite',

//       notes,
//     ]);

//     row.height = deductions
//       ? Math.max(
//           16,
//           deductions.split('\n')
//             .length * 14
//         )
//       : 16;

//     row.eachCell(
//       { includeEmpty: true },
//       cell => {
//         cell.fill = fill(bg);

//         cell.font = {
//           size: 8.5,
//         };

//         cell.alignment = center();

//         cell.border =
//           hairBorder();
//       }
//     );

//     row.getCell(6).alignment = {
//       horizontal: 'left',
//       vertical: 'middle',
//       wrapText: true,
//     };

//     row.getCell(11).alignment =
//       {
//         horizontal: 'left',
//         vertical: 'middle',
//       };
//   });

//   /*
//    ═══════════════════════════════
//    TOTALS
//    ═══════════════════════════════
//   */

//   ws.addRow([]);

//   const totalLines = [
//     t.totalLateMinutes >
//       0 &&
//       `Late: ${fmtMin(t.totalLateMinutes)}`,

//     t.totalEarlyLeaveMinutes >
//       0 &&
//       `Early: ${fmtMin(t.totalEarlyLeaveMinutes)}`,

//     t.totalTransitDeductionMinutes >
//       0 &&
//       `Transit: ${fmtMin(t.totalTransitDeductionMinutes)}`,

//     t.totalGapDeductionMinutes >
//       0 &&
//       `Break Ded.: ${fmtMin(t.totalGapDeductionMinutes)}`,
//       t.totalNotEmployedDeduction > 0 &&
//   `Not Employed: ${fmtMoney(t.totalNotEmployedDeduction)}`,
//   ].filter(Boolean);

//   const totalRow = ws.addRow([
//     'TOTAL',
//     '',
//     '',
//     '',
//     '',

//     totalLines.join('\n') || '—',

//     fmtMin(t.totalGapMinutes),

//     fmtMin(
//       t.totalEarlyArrivalMinutes
//     ),

//     fmtMin(
//       t.totalLateDepartureMinutes
//     ),

//     '',
//     '',
//   ]);

//   styleRow(
//     totalRow,
//     NAVY,
//     true,
//     9,
//     'FFFFFF'
//   );

//   totalRow.height = Math.max(
//     22,
//     totalLines.length * 16
//   );

//   totalRow.getCell(6).alignment =
//     {
//       horizontal: 'left',
//       vertical: 'top',
//       wrapText: true,
//     };

//   totalRow.getCell(7).alignment =
//     {
//       horizontal: 'center',
//       vertical: 'top',
//     };

//   totalRow.getCell(8).alignment =
//     {
//       horizontal: 'center',
//       vertical: 'top',
//     };

//   totalRow.getCell(9).alignment =
//     {
//       horizontal: 'center',
//       vertical: 'top',
//     };
// }

// module.exports =
//   buildAttendanceSheet;


// excel/user/sheets/attendanceSheet.js

const {
  NAVY,
  BLUE,
  WHITE,
  GREY,
  YELLOW,
  DAY_FILL,
  DAY_LBL,
} = require('../../shared/constants');

const {
  fill,
  hairBorder,
  center,
  styleRow,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
  headerRow,
} = require('../../shared/sections');

const {
  fmtDate,
  fmtTime,
  fmtMin,
  //  fmtMoney,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

const {
  renderAttendancePolicies,
} = require('../../shared/policyTables');




     const renderDayStatus = (day) => {
  if (day.decisionType === 'NON_WORKING_DAY') {
    if (day.nonWorkingReason === 'HOLIDAY') return 'Holiday';
    if (day.nonWorkingReason === 'WEEKLY_OFF') return 'Weekly Off';
    return 'Non-Working Day';
  }

  if (day.decisionType === 'NOT_EMPLOYED') {
    return 'Not Employed Yet';
  }

  if (day.decisionType === 'PRE_WORKGUARD') {
    return 'Before WorkGuard Tracking';
  }

  if (day.decisionType === 'NO_DATA') {
    return 'No Data';
  }

  return DAY_LBL[day.decisionType] || day.dayStatus || '';
};

function buildAttendanceSheet(
  wb,
  reportData
) {
  const ws = createSheet(
    wb,
    'Daily Details'
  );

  const {
    userBasic,
    days,
    attendanceStats,
    attendancePolicies,
    timezone,
  } = reportData;

  const TZ = timezone || 'UTC';

  const t = attendanceStats || {};

  ws.columns = [
    { width: 20 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 22 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 55 },
    { width: 12 },
    { width: 18 },
    { width: 35 },
  ];

  titleRow(
    ws,
    `Daily Attendance — ${userBasic?.name || ''} — ${periodLabel(reportData)}`,
    14,
    NAVY,
    12
  );

  ws.addRow([]);

  /*
   ═══════════════════════════════
   LEGEND
   ═══════════════════════════════
  */

  sectionRow(
    ws,
    '🎨 Legend',
    14,
    BLUE
  );

  const legendItems = [
  //   ['Working Day', 'E2EFDA'],
  //   ['Absent', 'FCE4D6'],
  //   ['Paid Leave', 'D9EAD3'],
  //   ['Unpaid Leave', 'FFDDC1'],
  //   ['Non-Working / Holiday', 'EFEFEF'],
  //    ['Not Employed Yet', 'E7E6E6'],
  // ['Before WorkGuard Tracking', 'F2F2F2'],
  // ['No Data', 'D9D9D9'],
     [DAY_LBL.WORKING_DAY, DAY_FILL.WORKING_DAY],
  [DAY_LBL.ABSENT_NO_PERMISSION, DAY_FILL.ABSENT_NO_PERMISSION],
   [DAY_LBL.LEAVE_PAID, DAY_FILL.LEAVE_PAID],
   [DAY_LBL.LEAVE_UNPAID, DAY_FILL.LEAVE_UNPAID],
   ['Non-Working / Holiday', DAY_FILL.NON_WORKING_DAY],   [DAY_LBL.NOT_EMPLOYED, DAY_FILL.NOT_EMPLOYED],
   [DAY_LBL.PRE_WORKGUARD, DAY_FILL.PRE_WORKGUARD],
   [DAY_LBL.NO_DATA, DAY_FILL.NO_DATA],
  ];

  const legendRow = ws.addRow(
    legendItems.flatMap(
      ([label]) => [label, '']
    )
  );

  legendRow.height = 16;

  legendItems.forEach(
    ([, color], index) => {
      const cell =
        legendRow.getCell(
          index * 2 + 1
        );

      cell.fill = fill(color);

      cell.font = {
        bold: true,
        size: 8,
      };

      cell.border = hairBorder();

      legendRow.getCell(
        index * 2 + 2
      ).fill = fill(color);
    }
  );

  ws.addRow([]);

  /*
   ═══════════════════════════════
   REPORT TIMEZONE
   ═══════════════════════════════
  */

  const tzRow = ws.addRow([
    'Report Timezone',
    TZ,
  ]);

  tzRow.getCell(1).font = {
    bold: true,
    size: 9,
  };

  tzRow.getCell(1).fill =
    fill(GREY);

  tzRow.getCell(2).fill =
    fill(GREY);

  tzRow.eachCell(cell => {
    cell.border = hairBorder();
    cell.alignment = center();
  });

  /*
   ═══════════════════════════════
   ATTENDANCE POLICIES
   ═══════════════════════════════
  */

  renderAttendancePolicies(
    ws,
    attendancePolicies,
    TZ
  );

  /*
   ═══════════════════════════════
   MULTI POLICY WARNING
   ═══════════════════════════════
  */

  if (
    attendancePolicies?.length > 1
  ) {
    ws.addRow([]);

    const warn = ws.addRow([
      '⚠ This attendance report includes multiple applied attendance policies due to policy changes during the reporting period.',
    ]);

    ws.mergeCells(
      warn.number,
      1,
      warn.number,
      14
    );

    warn.height = 22;

    warn.getCell(1).fill =
      fill(YELLOW);

    warn.getCell(1).font = {
      italic: true,
      bold: true,
      size: 9,
      color: {
        argb: 'FF9C6500',
      },
    };

    warn.getCell(1).alignment = {
      horizontal: 'left',
      vertical: 'middle',
      indent: 1,
      wrapText: true,
    };

    warn.getCell(1).border =
      hairBorder();
  }

  /*
   ═══════════════════════════════
   DAILY TABLE
   ═══════════════════════════════
  */

  const headers = [
    'Date',
    'Day',
    'Status',
    'Check In',
    'Check Out',
    'Deductions',
    'Break Time',
    'OT In',
    'OT Out',
    'Mode',
    'Branch / Notes',
  ];

  headerRow(
    ws,
    headers,
    NAVY
  );

  ws.autoFilter = {
    from: {
      row: ws.rowCount,
      column: 1,
    },

    to: {
      row: ws.rowCount,
      column: headers.length,
    },
  };

  const sortedDays = [
    ...(days || []),
  ].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  sortedDays.forEach(day => {
    const bg =
      DAY_FILL[
        day.decisionType
      ] || WHITE;

    const notes = [
      ...(day.adminNotes || []),

      day.adminOverride
        ? `Override: ${day.adminOverride.decision}`
        : null,

      (day.branchesVisited || [])
        .map(branch => branch.name)
        .join(', '),
    ]
      .filter(Boolean)
      .join(' | ');


 
const status = renderDayStatus(day);
    // const status =
    //   day.decisionType ===
    //   'NON_WORKING_DAY'
    //     ? day.nonWorkingReason ===
    //       'HOLIDAY'
    //       ? 'Holiday'
    //       : day.nonWorkingReason ===
    //         'WEEKLY_OFF'
    //       ? 'Weekly Off'
    //       : 'Non-Working'
    //     : DAY_LBL[
    //         day.decisionType
    //       ] ||
    //       day.dayStatus ||
    //       '';

    const deductions = [
      day.totalLateMinutes >
        0 &&
        `Late: ${fmtMin(day.totalLateMinutes)}`,

      day.totalEarlyLeaveMinutes >
        0 &&
        `Early: ${fmtMin(day.totalEarlyLeaveMinutes)}`,

      day.totalTransitDeductionMinutes >
        0 &&
        `Transit: ${fmtMin(day.totalTransitDeductionMinutes)}`,

      day.totalGapDeductionMinutes >
        0 &&
        `Break Ded.: ${fmtMin(day.totalGapDeductionMinutes)}`,

  //       day.deductions?.notEmployed > 0 &&
  // `Not Employed: ${fmtMoney(day.deductions.notEmployed)}`,

    ]
      .filter(Boolean)
      .join('\n');

    const row = ws.addRow([
      day.date,

      (day.weekday || '').slice(
        0,
        3
      ),

      status,

      fmtTime(
        day.firstCheckInTime,
        day.firstCheckInTimezone ||
          day.shiftTimezone ||
          TZ
      ),

      fmtTime(
        day.lastCheckOutTime,
        day.lastCheckOutTimezone ||
          day.shiftTimezone ||
          TZ
      ),

      deductions || '—',

      day.totalGapMinutes
        ? fmtMin(day.totalGapMinutes)
        : '',

      day.earlyArrivalMinutes
        ? fmtMin(
            day.earlyArrivalMinutes
          )
        : '',

      day.lateDepartureMinutes
        ? fmtMin(
            day.lateDepartureMinutes
          )
        : '',

      day.workMode === 'REMOTE'
        ? 'Remote'
        : 'Onsite',

      notes,
    ]);

    row.height = deductions
      ? Math.max(
          16,
          deductions.split('\n')
            .length * 14
        )
      : 16;

    row.eachCell(
      { includeEmpty: true },
      cell => {
        cell.fill = fill(bg);

        cell.font = {
          size: 8.5,
        };

        cell.alignment = center();

        cell.border =
          hairBorder();
      }
    );

    row.getCell(6).alignment = {
      horizontal: 'left',
      vertical: 'middle',
      wrapText: true,
    };

    row.getCell(11).alignment =
      {
        horizontal: 'left',
        vertical: 'middle',
      };
  });

  /*
   ═══════════════════════════════
   TOTALS
   ═══════════════════════════════
  */

  ws.addRow([]);

  const totalLines = [
    t.totalLateMinutes >
      0 &&
      `Late: ${fmtMin(t.totalLateMinutes)}`,

    t.totalEarlyLeaveMinutes >
      0 &&
      `Early: ${fmtMin(t.totalEarlyLeaveMinutes)}`,

    t.totalTransitDeductionMinutes >
      0 &&
      `Transit: ${fmtMin(t.totalTransitDeductionMinutes)}`,

    t.totalGapDeductionMinutes >
      0 &&
      `Break Ded.: ${fmtMin(t.totalGapDeductionMinutes)}`,
  //     t.totalNotEmployedDeduction > 0 &&
  // `Not Employed: ${fmtMoney(t.totalNotEmployedDeduction)}`,
  ].filter(Boolean);

  const totalRow = ws.addRow([
    'TOTAL',
    '',
    '',
    '',
    '',

    totalLines.join('\n') || '—',

    fmtMin(t.totalGapMinutes),

    fmtMin(
      t.totalEarlyArrivalMinutes
    ),

    fmtMin(
      t.totalLateDepartureMinutes
    ),

    '',
    '',
  ]);

  styleRow(
    totalRow,
    NAVY,
    true,
    9,
    'FFFFFF'
  );

  totalRow.height = Math.max(
    22,
    totalLines.length * 16
  );

  totalRow.getCell(6).alignment =
    {
      horizontal: 'left',
      vertical: 'top',
      wrapText: true,
    };

  totalRow.getCell(7).alignment =
    {
      horizontal: 'center',
      vertical: 'top',
    };

  totalRow.getCell(8).alignment =
    {
      horizontal: 'center',
      vertical: 'top',
    };

  totalRow.getCell(9).alignment =
    {
      horizontal: 'center',
      vertical: 'top',
    };
}

module.exports =
  buildAttendanceSheet;