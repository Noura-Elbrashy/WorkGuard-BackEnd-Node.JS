// // excel/user/sheets/summarySheet.js

// const {
//   NAVY,
//   BLUE,
//   WHITE,
//   GREY,
//   GREEN,
//   RED,
//   YELLOW,
//   PAYROLL_FILL,
//   PAYROLL_LBL,
// } = require('../../shared/constants');

// const {
//   styleRow,
//   fill,
//   hairBorder,
// } = require('../../shared/styles');

// const {
//   titleRow,
//   sectionRow,
//   headerRow,
//   kvRow,
// } = require('../../shared/sections');

// const {
//   fmtNum,
//   fmtMin,
//   fmtDate,
//   fmtDateTime,
//   periodLabel,
// } = require('../../shared/formatters');

// const {
//   createSheet,
// } = require('../../shared/worksheetHelpers');

// function buildSummarySheet(wb, reportData) {
//   const ws = createSheet(wb, 'Summary');

//   ws.columns = [
//     { width: 28 },
//     { width: 42 },
//     { width: 10 },
//     { width: 28 },
//     { width: 42 },
//   ];

//   const {
//     userBasic: u,
//     attendanceStats: att,
//     payrollStatus,
//     payrollRun: pr,
//     timezone,
//   } = reportData;

//   const TZ = timezone || 'UTC';
//   const periodStr = periodLabel(reportData);
//   const t = att || {};

//   titleRow(
//     ws,
//     `Employee Report — ${periodStr}`,
//     5,
//     NAVY,
//     13
//   );

//   ws.addRow([]);

//   sectionRow(
//     ws,
//     '👤 Employee Information',
//     5,
//     NAVY
//   );

//   // const rehireDate =
//   //   u?.employmentHistory?.length > 1
//   //     ? u.employmentHistory[
//   //         u.employmentHistory.length - 1
//   //       ]?.startDate
//   //     : null;

// // ✅ lastHistoryEntry تُستخدم فقط لمنطق الـ rehire (تاريخ آخر إعادة توظيف)
// const lastHistoryEntry =
//     u?.employmentHistory?.length > 1
//       ? u.employmentHistory[u.employmentHistory.length - 1]
//       : null;
//   const rehireDate = lastHistoryEntry?.startDate || null;

//   // ✅ تواريخ التوظيف "التعاقدية" لازم تتعرض بالـ timezone اللي اتسجلت بيه فعليًا
//   // (snapshot ثابت) — مش بتايم زون التقرير المتغيّر. ده بيحافظ على "18 أغسطس"
//   // يفضل "18 أغسطس" في كل مكان، مهما كان مين بيفتح التقرير ومنين.
//   const hireTz    = u.employmentHistory?.[0]?.startTimezoneSnapshot || u.workTimezone || TZ;
//   const rehireTz  = lastHistoryEntry?.startTimezoneSnapshot || hireTz;
// // const endTz =
// //   lastHistoryEntry?.endTimezoneSnapshot ||
// //   hireTz;

// // ✅ endTz لازم ياخد آخر سجل فعلي في الـ history (سواء الموظف
// // اتوظف مرة واحدة أو أكتر) — مش بس في حالة الـ rehire
// const historyLength = u?.employmentHistory?.length || 0;
// const latestHistoryEntry =
//   historyLength > 0
//     ? u.employmentHistory[historyLength - 1]
//     : null;

// const endTz =
//   latestHistoryEntry?.endTimezoneSnapshot ||
//  hireTz;

//   const rows = [
//     ['Name', u.name || '', 'Email', u.email || ''],
// [
//   'Phone',
//   u.phone || '—',
//   'Address',
//   u.address || '—',
// ],
//     // ['Role', u.role || '', 
//     //   'Status', u.currentEmploymentStatus || '_'],
//     [
//   'Role',
//   u.role || '',
//   'Status',
//   u.currentEmploymentStatus || '—',
// ],

// [
//   'Employment Ended',
//   u.employmentEndedAt
//     ? fmtDate(u.employmentEndedAt, endTz)
//     : '—',
//   'End Reason',
//   u.employmentEndReason || '—',
// ],

//     [
//       'Base Salary',
//       fmtNum(u.salary),
//       'Work Hours',
//       u.workStartTime && u.workEndTime
//         ? `${u.workStartTime} → ${u.workEndTime}`
//         : '',
//     ],

//     [
//       'Work Days',
//       (u.workingDaysNames || []).join(', '),
//       'Night Shift',
//       u.isNightShift ? 'Yes' : 'No',
//     ],

//     [
//       'Branch',
//       (u.branches || [])
//         .map(branch => branch.name)
//         .join(', '),

//       'Department',
//       (u.departments || [])
//         .map(dep => dep.name)
//         .join(', '),
//     ],
// [
//       'Employment Start',
//       fmtDate(u.employmentStartDate, hireTz),

//       'Original Hire Date',
//       u.originalEmploymentStartDate
//         ? fmtDate(u.originalEmploymentStartDate, hireTz)
//         : '—',
//     ],

//     [
//       'Rehire Date',
//       fmtDate(rehireDate, rehireTz),
//       '', '',
//     ],
//     // [
//     //   'Employment Start',
//     //   fmtDate(u.employmentStartDate, TZ),

//     //   'Rehire Date',
//     //   fmtDate(rehireDate, TZ),
//     // ],

//     [
//       'Transit Allowance',

//       u.allowedTransitMinutes != null
//         ? fmtMin(u.allowedTransitMinutes)
//         : 'Branch Default',

//       'Work TZ',
//       u.workTimezone || '—',
//     ],

//     [
//       'Report Timezone',
//       TZ,

//       'Generated At',
//       fmtDateTime(new Date(), TZ),
//     ],
//   ];

//   rows.forEach((row, index) => {
//     kvRow(
//       ws,
//       row[0],
//       row[1],
//       row[2],
//       row[3],
//       index % 2 === 0
//         ? WHITE
//         : GREY
//     );
//   });

//   ws.addRow([]);

//   sectionRow(
//     ws,
//     '📋 Employment Timeline',
//     5,
//     NAVY
//   );

//   headerRow(
//     ws,
//     [
//       'Status',
//       'Start Date',
//       'End Date',
//        'Reason',
//       '',
//     ]
//   );

//   (u.employmentHistory || []).forEach(history => {
//     // ✅ كل سجل توظيف له snapshot تايم زون خاص بيه (وقت بدايته ووقت نهايته
//     // ممكن يكونوا مختلفين لو الموظف اتنقل فرع/تايم زون خلال فترة توظيفه)
//     const startTz = history.startTimezoneSnapshot || u.workTimezone || TZ;
//     const endTz   = history.endTimezoneSnapshot   || startTz;
//     const row = ws.addRow([
//       history.status,
//       fmtDate(history.startDate, startTz),
//       fmtDate(history.endDate, endTz),
//        history.reason || '—',
//       '',
//     ]);

//     const bg =
//       history.status === 'active'
//         ? GREEN
//         : history.status === 'terminated'
//         ? RED
//         : GREY;

//     styleRow(row, bg);
//   });

//   ws.addRow([]);

//   if (u.adminScope?.type) {
//     sectionRow(
//       ws,
//       '🔐 Administrative Access',
//       5,
//       BLUE
//     );

//     kvRow(
//       ws,
//       'Admin Scope',
//       u.adminScope?.type || '—',

//       'Access Level',
//       u.role || '—'
//     );

//     kvRow(
//       ws,
//       'Managed Branches',

//       u.adminScope?.type === 'GLOBAL'
//         ? 'All Branches'
//         : (u.adminScope?.branches || [])
//             .map(branch => branch.name)
//             .join(', ') || '—',

//       '',
//       '',
//       GREY
//     );
//   }

//   sectionRow(
//     ws,
//     '💰 Payroll Status',
//     5,
//     NAVY
//   );

//   const payrollRow = ws.addRow([
//     'Status',
//     PAYROLL_LBL[payrollStatus] || payrollStatus,
//     '',
//     'Approved At',
//     pr?.approvedAt
//       ? fmtDateTime(pr.approvedAt, TZ)
//       : '',
//   ]);

//   payrollRow.getCell(2).fill =
//     fill(PAYROLL_FILL[payrollStatus] || WHITE);

//   payrollRow.eachCell(
//     { includeEmpty: true },
//     cell => {
//       cell.border = hairBorder();
//     }
//   );

//   if (pr) {
//     kvRow(
//       ws,
//       'Generated By',
//       pr.generatedBy?.name ||
//         pr.generatedBy?.email ||
//         'System',

//       'Generated At',

//       pr.generatedAt
//         ? fmtDateTime(pr.generatedAt, TZ)
//         : '—',

//       GREY
//     );

//     kvRow(
//       ws,
//       'Approved By',
//       pr.approvedBy?.name ||
//         pr.approvedBy?.email ||
//         '—',

//       'Approved At',

//       pr.approvedAt
//         ? fmtDateTime(pr.approvedAt, TZ)
//         : '—',

//       WHITE
//     );
//   }

//   if (pr) {
//     const payRows = [
//       [
//         'Base Salary',
//         fmtNum(pr.baseSalary),

//         'Expected Days',
//         fmtNum(pr.expectedWorkingDays, 0),
//       ],

//       [
//         'Daily Rate',
//         fmtNum(pr.dailySalary),

//         'Actual Days',
//         fmtNum(pr.actualWorkingDays, 0),
//       ],

//       [
//         'Hourly Rate',
//         fmtNum(pr.hourlySalary),

//         'Absences',
//         fmtNum(pr.details?.absences, 0),
//       ],

//       [
//         'Absence Deduction',
//         fmtNum(pr.deductions.absence),

//         'Paid Leave Days',
//         fmtNum(pr.details?.paidLeaveDays, 0),
//       ],

//       [
//         'Late Deduction',
//         fmtNum(pr.deductions.late),

//         'Unpaid Days',
//         fmtNum(pr.details?.approvedUnpaidDays, 0),
//       ],

//       [
//         'Early Deduction',
//         fmtNum(pr.deductions.earlyLeave),

//         'Late Deduct Days',
//         fmtNum(pr.details?.lateDeductionDays, 0),
//       ],

//       [
//         'Transit Deduction',
//         fmtNum(pr.deductions.transit),

//         'OT Total',
//         fmtNum(pr.overtime.total),
//       ],

//       [
//         'Break Deduction',
//         fmtNum(pr.deductions.gap ?? 0),

//         'Bonus Total',
//         fmtNum(pr.bonus.total),
//       ],

//       [
//         'Not Employed Ded.',
//         fmtNum(pr.deductions.notEmployed ?? 0),
//         '',
//         '',
//       ],
// [
//         'Historical Import Ded.',
//         fmtNum(pr.deductions.historical ?? 0),
//         '',
//         '',
//       ],
//       [
//         'Total Deductions',
//         fmtNum(pr.deductions.total),
//         '',
//         '',
//       ],

//       [
//         'System Calculated Net',
//         fmtNum(pr.netSalaryBeforeAdjustment ?? pr.netSalary),
//         '',
//         '',
//       ],

//       [
//         'Manual Adjustment',
//         pr.manualAdjustment?.amount
//           ? `${pr.manualAdjustment.amount > 0 ? '+' : ''}${fmtNum(pr.manualAdjustment.amount)}`
//           : '—',
//         'Reason',
//         pr.manualAdjustment?.reason || '—',
//       ],

//       [
//         'NET SALARY',
//         fmtNum(pr.netSalary),
//         '',
//         '',
//       ],
//     ];

//     payRows.forEach((row, index) => {
//       const r = ws.addRow([
//         row[0],
//         row[1],
//         '',
//         row[2],
//         row[3],
//       ]);

//       const bg =
//         row[0] === 'NET SALARY'
//           ? YELLOW
//           : index % 2 === 0
//           ? WHITE
//           : GREY;

//       [1, 2, 4, 5].forEach(col => {
//         const cell = r.getCell(col);

//         cell.fill = fill(bg);

//         cell.border = hairBorder();
//       });
//     });
//   }

//   ws.addRow([]);

// /*
//  ═══════════════════════════════
//  ATTENDANCE SUMMARY
//  ═══════════════════════════════
// */

// sectionRow(
//   ws,
//   '📅 Attendance Summary',
//   5,
//   NAVY
// );

// const attData = [
//   [
//     'Working Days',
//     fmtNum(t.workingDays, 0),

//     'Late Minutes',
//     fmtMin(t.totalLateMinutes),
//   ],

//   [
//     'Absent Days',
//     fmtNum(t.absentDays, 0),

//     'Early Leave',
//     fmtMin(t.totalEarlyLeaveMinutes),
//   ],

//   [
//     'Paid Leave',
//     fmtNum(t.paidLeaveDays, 0),

//     'Transit Deduction',
//     fmtMin(t.totalTransitDeductionMinutes),
//   ],

//   [
//     'Unpaid Leave',
//     fmtNum(t.unpaidLeaveDays, 0),

//     'Break Deduction',
//     fmtMin(t.totalGapDeductionMinutes),
//   ],

//   [
//     'Holiday Days',
//     fmtNum(t.holidayDays, 0),

//     'Break Violations',
//     fmtNum(
//       t.daysWithBreakViolations,
//       0
//     ),
//   ],

//   [
//     'Weekly Off Days',
//     fmtNum(t.nonWorkingDays, 0),

//     'Remote Days',
//     fmtNum(t.remoteWorkDays, 0),
//   ],

//   [
//     'Invalid Days',
//     fmtNum(t.invalidDays, 0),

//     'Onsite Days',
//     fmtNum(t.onsiteWorkDays, 0),
//   ],
// ];

// attData.forEach((row, index) => {
//   kvRow(
//     ws,
//     row[0],
//     row[1],
//     row[2],
//     row[3],
//     index % 2 === 0
//       ? WHITE
//       : GREY
//   );
// });

// ws.addRow([]);

// /*
//  ═══════════════════════════════
//  ATTENDANCE INSIGHTS
//  ═══════════════════════════════
// */

// sectionRow(
//   ws,
//   '📊 Attendance Insights',
//   5,
//   BLUE
// );

// const insights = [
//   [
//     'Days Without Invalid Attendance Records',

//     fmtNum(
//       t.perfectAttendanceDays,
//       0
//     ),

//     'Days With Late Arrival',

//     fmtNum(
//       t.daysWithLate,
//       0
//     ),
//   ],

//   [
//     'Days With Early Leave',

//     fmtNum(
//       t.daysWithEarlyLeave,
//       0
//     ),

//     'Days With Break Violation',

//     fmtNum(
//       t.daysWithBreakViolations,
//       0
//     ),
//   ],

//   [
//     'Fully Invalid Attendance Days',

//     fmtNum(
//       t.daysWithInvalidRecords,
//       0
//     ),

//     'Days With Invalid Attendance Records',

//     fmtNum(
//       t.daysWithIncompleteRecords,
//       0
//     ),
//   ],

//   [
//     'Early Arrival (total)',

//     fmtMin(
//       t.totalEarlyArrivalMinutes
//     ),

//     'Late Departure (total)',

//     fmtMin(
//       t.totalLateDepartureMinutes
//     ),
//   ],
// ];

// insights.forEach((row, index) => {
//   kvRow(
//     ws,
//     row[0],
//     row[1],
//     row[2],
//     row[3],
//     index % 2 === 0
//       ? WHITE
//       : GREY
//   );
// });

// //   attData.forEach((row, index) => {
// //     kvRow(
// //       ws,
// //       row[0],
// //       row[1],
// //       row[2],
// //       row[3],
// //       index % 2 === 0
// //         ? WHITE
// //         : GREY
// //     );
// //   });
// }

// module.exports = buildSummarySheet;


// excel/user/sheets/summarySheet.js

const {
  NAVY,
  BLUE,
  WHITE,
  GREY,
  GREEN,
  RED,
  YELLOW,
  PAYROLL_FILL,
  PAYROLL_LBL,
} = require('../../shared/constants');

const {
  styleRow,
  fill,
  hairBorder,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
  headerRow,
  kvRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtMin,
  fmtDate,
  fmtDateTime,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

/* ══════════════════════════════════════
   ✅ محلي فقط لهذا الشيت — بيلف fmtDate
   ويضيف التايم زون جنب التاريخ، من غير
   ما يأثر على fmtDate نفسها ولا باقي
   الشيتات التانية اللي بتستخدمها
══════════════════════════════════════ */
function fmtDateWithTz(value, tz) {
  const dateStr = fmtDate(value, tz);
  return dateStr ? `${dateStr} (${tz})` : dateStr;
}

function buildSummarySheet(wb, reportData) {
  const ws = createSheet(wb, 'Summary');

  ws.columns = [
    { width: 28 },
    { width: 42 },
    { width: 10 },
    { width: 28 },
    { width: 42 },
  ];

  const {
    userBasic: u,
    attendanceStats: att,
    payrollStatus,
    payrollRun: pr,
    timezone,
  } = reportData;

  const TZ = timezone || 'UTC';
  const periodStr = periodLabel(reportData);
  const t = att || {};

  titleRow(
    ws,
    `Employee Report — ${periodStr}`,
    5,
    NAVY,
    13
  );

  ws.addRow([]);

  sectionRow(
    ws,
    '👤 Employee Information',
    5,
    NAVY
  );

  // const rehireDate =
  //   u?.employmentHistory?.length > 1
  //     ? u.employmentHistory[
  //         u.employmentHistory.length - 1
  //       ]?.startDate
  //     : null;

// ✅ lastHistoryEntry تُستخدم فقط لمنطق الـ rehire (تاريخ آخر إعادة توظيف)
const lastHistoryEntry =
    u?.employmentHistory?.length > 1
      ? u.employmentHistory[u.employmentHistory.length - 1]
      : null;
  const rehireDate = lastHistoryEntry?.startDate || null;

  // ✅ تواريخ التوظيف "التعاقدية" لازم تتعرض بالـ timezone اللي اتسجلت بيه فعليًا
  // (snapshot ثابت) — مش بتايم زون التقرير المتغيّر. ده بيحافظ على "18 أغسطس"
  // يفضل "18 أغسطس" في كل مكان، مهما كان مين بيفتح التقرير ومنين.
  const hireTz    = u.employmentHistory?.[0]?.startTimezoneSnapshot || u.workTimezone || TZ;
  const rehireTz  = lastHistoryEntry?.startTimezoneSnapshot || hireTz;

// ✅ endTz لازم ياخد آخر سجل فعلي في الـ history (سواء الموظف
// اتوظف مرة واحدة أو أكتر) — مش بس في حالة الـ rehire
const historyLength = u?.employmentHistory?.length || 0;
const latestHistoryEntry =
  historyLength > 0
    ? u.employmentHistory[historyLength - 1]
    : null;

const endTz =
  latestHistoryEntry?.endTimezoneSnapshot ||
 hireTz;

  const rows = [
    ['Name', u.name || '', 'Email', u.email || ''],
[
  'Phone',
  u.phone || '—',
  'Address',
  u.address || '—',
],
[
  'Birth Date',
  u.birthDate ? fmtDate(u.birthDate, 'UTC') : '—',   // UTC عن قصد: تاريخ تقويمي
  '', '',
],

    // ['Role', u.role || '', 
    //   'Status', u.currentEmploymentStatus || '_'],
    [
  'Role',
  u.role || '',
  'Status',
  u.currentEmploymentStatus || '—',
],

[
  'Employment Ended',
  u.employmentEndedAt
    ? fmtDateWithTz(u.employmentEndedAt, endTz)
    : '—',
  'End Reason',
  u.employmentEndReason || '—',
],

    [
      'Base Salary',
      fmtNum(u.salary),
      'Work Hours',
      u.workStartTime && u.workEndTime
        ? `${u.workStartTime} → ${u.workEndTime}`
        : '',
    ],

    [
      'Work Days',
      (u.workingDaysNames || []).join(', '),
      'Night Shift',
      u.isNightShift ? 'Yes' : 'No',
    ],

    [
      'Branch',
      (u.branches || [])
        .map(branch => branch.name)
        .join(', '),

      'Department',
      (u.departments || [])
        .map(dep => dep.name)
        .join(', '),
    ],
[
      'Employment Start',
      fmtDateWithTz(u.employmentStartDate, hireTz),

      'Original Hire Date',
      u.originalEmploymentStartDate
        ? fmtDateWithTz(u.originalEmploymentStartDate, hireTz)
        : '—',
    ],

    [
      'Rehire Date',
      rehireDate ? fmtDateWithTz(rehireDate, rehireTz) : '—',
      '', '',
    ],
    // [
    //   'Employment Start',
    //   fmtDate(u.employmentStartDate, TZ),

    //   'Rehire Date',
    //   fmtDate(rehireDate, TZ),
    // ],

    [
      'Transit Allowance',

      u.allowedTransitMinutes != null
        ? fmtMin(u.allowedTransitMinutes)
        : 'Branch Default',

      'Work TZ',
      u.workTimezone || '—',
    ],

    [
      'Report Timezone',
      TZ,

      'Generated At',
      fmtDateTime(new Date(), TZ),
    ],
  ];

  rows.forEach((row, index) => {
    kvRow(
      ws,
      row[0],
      row[1],
      row[2],
      row[3],
      index % 2 === 0
        ? WHITE
        : GREY
    );
  });

  ws.addRow([]);

  sectionRow(
    ws,
    '📋 Employment Timeline',
    5,
    NAVY
  );

  headerRow(
    ws,
    [
      'Status',
      'Start Date',
      'End Date',
       'Reason',
      '',
    ]
  );

  (u.employmentHistory || []).forEach(history => {
    // ✅ كل سجل توظيف له snapshot تايم زون خاص بيه (وقت بدايته ووقت نهايته
    // ممكن يكونوا مختلفين لو الموظف اتنقل فرع/تايم زون خلال فترة توظيفه)
    const startTz = history.startTimezoneSnapshot || u.workTimezone || TZ;
    const endTz   = history.endTimezoneSnapshot   || startTz;
    const row = ws.addRow([
      history.status,
      fmtDateWithTz(history.startDate, startTz),
      history.endDate ? fmtDateWithTz(history.endDate, endTz) : '—',
       history.reason || '—',
      '',
    ]);

    const bg =
      history.status === 'active'
        ? GREEN
        : history.status === 'terminated'
        ? RED
        : GREY;

    styleRow(row, bg);
  });

  ws.addRow([]);

  if (u.adminScope?.type) {
    sectionRow(
      ws,
      '🔐 Administrative Access',
      5,
      BLUE
    );

    kvRow(
      ws,
      'Admin Scope',
      u.adminScope?.type || '—',

      'Access Level',
      u.role || '—'
    );

    kvRow(
      ws,
      'Managed Branches',

      u.adminScope?.type === 'GLOBAL'
        ? 'All Branches'
        : (u.adminScope?.branches || [])
            .map(branch => branch.name)
            .join(', ') || '—',

      '',
      '',
      GREY
    );
  }

  sectionRow(
    ws,
    '💰 Payroll Status',
    5,
    NAVY
  );

  const payrollRow = ws.addRow([
    'Status',
    PAYROLL_LBL[payrollStatus] || payrollStatus,
    '',
    'Approved At',
    pr?.approvedAt
      ? fmtDateTime(pr.approvedAt, TZ)
      : '',
  ]);

  payrollRow.getCell(2).fill =
    fill(PAYROLL_FILL[payrollStatus] || WHITE);

  payrollRow.eachCell(
    { includeEmpty: true },
    cell => {
      cell.border = hairBorder();
    }
  );

  if (pr) {
    kvRow(
      ws,
      'Generated By',
      pr.generatedBy?.name ||
        pr.generatedBy?.email ||
        'System',

      'Generated At',

      pr.generatedAt
        ? fmtDateTime(pr.generatedAt, TZ)
        : '—',

      GREY
    );

    kvRow(
      ws,
      'Approved By',
      pr.approvedBy?.name ||
        pr.approvedBy?.email ||
        '—',

      'Approved At',

      pr.approvedAt
        ? fmtDateTime(pr.approvedAt, TZ)
        : '—',

      WHITE
    );
  }

  if (pr) {
    const payRows = [
      [
        'Base Salary',
        fmtNum(pr.baseSalary),

        'Expected Days',
        fmtNum(pr.expectedWorkingDays, 0),
      ],

      [
        'Daily Rate',
        fmtNum(pr.dailySalary),

        'Actual Days',
        fmtNum(pr.actualWorkingDays, 0),
      ],

      [
        'Hourly Rate',
        fmtNum(pr.hourlySalary),

        'Absences',
        fmtNum(pr.details?.absences, 0),
      ],

      [
        'Absence Deduction',
        fmtNum(pr.deductions.absence),

        'Paid Leave Days',
        fmtNum(pr.details?.paidLeaveDays, 0),
      ],

      [
        'Late Deduction',
        fmtNum(pr.deductions.late),

        'Unpaid Days',
        fmtNum(pr.details?.approvedUnpaidDays, 0),
      ],

      [
        'Early Deduction',
        fmtNum(pr.deductions.earlyLeave),

        'Late Deduct Days',
        fmtNum(pr.details?.lateDeductionDays, 0),
      ],

      [
        'Transit Deduction',
        fmtNum(pr.deductions.transit),

        'OT Total',
        fmtNum(pr.overtime.total),
      ],

      [
        'Break Deduction',
        fmtNum(pr.deductions.gap ?? 0),

        'Bonus Total',
        fmtNum(pr.bonus.total),
      ],

     [
  'Not Employed Ded.',
  fmtNum(pr.deductions.notEmployed ?? 0),
  'Allowances Total',
  fmtNum(pr.allowances?.total ?? 0),
],
[
        'Historical Import Ded.',
        fmtNum(pr.deductions.historical ?? 0),
        '',
        '',
      ],
      [
        'Total Deductions',
        fmtNum(pr.deductions.total),
        '',
        '',
      ],
['Salary Advances (deducted)', fmtNum(pr.advances?.total ?? 0), '', ''],
      [
        'System Calculated Net',
        fmtNum(pr.netSalaryBeforeAdjustment ?? pr.netSalary),
        '',
        '',
      ],

      [
        'Manual Adjustment',
        pr.manualAdjustment?.amount
          ? `${pr.manualAdjustment.amount > 0 ? '+' : ''}${fmtNum(pr.manualAdjustment.amount)}`
          : '—',
        'Reason',
        pr.manualAdjustment?.reason || '—',
      ],

      [
        'NET SALARY',
        fmtNum(pr.netSalary),
        '',
        '',
      ],
    ];

    payRows.forEach((row, index) => {
      const r = ws.addRow([
        row[0],
        row[1],
        '',
        row[2],
        row[3],
      ]);

      const bg =
        row[0] === 'NET SALARY'
          ? YELLOW
          : index % 2 === 0
          ? WHITE
          : GREY;

      [1, 2, 4, 5].forEach(col => {
        const cell = r.getCell(col);

        cell.fill = fill(bg);

        cell.border = hairBorder();
      });
    });
  }

  ws.addRow([]);

/*
 ═══════════════════════════════
 ATTENDANCE SUMMARY
 ═══════════════════════════════
*/

sectionRow(
  ws,
  '📅 Attendance Summary',
  5,
  NAVY
);

const attData = [
  [
    'Working Days',
    fmtNum(t.workingDays, 0),

    'Late Minutes',
    fmtMin(t.totalLateMinutes),
  ],

  [
    'Absent Days',
    fmtNum(t.absentDays, 0),

    'Early Leave',
    fmtMin(t.totalEarlyLeaveMinutes),
  ],

  [
    'Paid Leave',
    fmtNum(t.paidLeaveDays, 0),

    'Transit Deduction',
    fmtMin(t.totalTransitDeductionMinutes),
  ],

  [
    'Unpaid Leave',
    fmtNum(t.unpaidLeaveDays, 0),

    'Break Deduction',
    fmtMin(t.totalGapDeductionMinutes),
  ],

  [
    'Holiday Days',
    fmtNum(t.holidayDays, 0),

    'Break Violations',
    fmtNum(
      t.daysWithBreakViolations,
      0
    ),
  ],

  [
    'Weekly Off Days',
    fmtNum(t.nonWorkingDays, 0),

    'Remote Days',
    fmtNum(t.remoteWorkDays, 0),
  ],

  [
    'Invalid Days',
    fmtNum(t.invalidDays, 0),

    'Onsite Days',
    fmtNum(t.onsiteWorkDays, 0),
  ],
];

attData.forEach((row, index) => {
  kvRow(
    ws,
    row[0],
    row[1],
    row[2],
    row[3],
    index % 2 === 0
      ? WHITE
      : GREY
  );
});

ws.addRow([]);

/*
 ═══════════════════════════════
 ATTENDANCE INSIGHTS
 ═══════════════════════════════
*/

sectionRow(
  ws,
  '📊 Attendance Insights',
  5,
  BLUE
);

const insights = [
  [
    'Days Without Invalid Attendance Records',

    fmtNum(
      t.perfectAttendanceDays,
      0
    ),

    'Days With Late Arrival',

    fmtNum(
      t.daysWithLate,
      0
    ),
  ],

  [
    'Days With Early Leave',

    fmtNum(
      t.daysWithEarlyLeave,
      0
    ),

    'Days With Break Violation',

    fmtNum(
      t.daysWithBreakViolations,
      0
    ),
  ],

  [
    'Fully Invalid Attendance Days',

    fmtNum(
      t.daysWithInvalidRecords,
      0
    ),

    'Days With Invalid Attendance Records',

    fmtNum(
      t.daysWithIncompleteRecords,
      0
    ),
  ],

  [
    'Early Arrival (total)',

    fmtMin(
      t.totalEarlyArrivalMinutes
    ),

    'Late Departure (total)',

    fmtMin(
      t.totalLateDepartureMinutes
    ),
  ],
];

insights.forEach((row, index) => {
  kvRow(
    ws,
    row[0],
    row[1],
    row[2],
    row[3],
    index % 2 === 0
      ? WHITE
      : GREY
  );
});

//   attData.forEach((row, index) => {
//     kvRow(
//       ws,
//       row[0],
//       row[1],
//       row[2],
//       row[3],
//       index % 2 === 0
//         ? WHITE
//         : GREY
//     );
//   });
}

module.exports = buildSummarySheet;