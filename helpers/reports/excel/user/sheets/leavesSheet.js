// excel/user/sheets/leavesSheet.js

const {
  NAVY,
  BLUE,
  GREEN,
  GREY,
  RED,
  YELLOW,
  WHITE,
  LEAVE_LBL,
} = require('../../shared/constants');

const {
  styleRow,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
  headerRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtDate,
  fmtDateTime,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

function buildLeavesSheet(
  wb,
  reportData
) {
  const ws = createSheet(
    wb,
    'Leaves'
  );

  ws.columns = [
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 9 },
    { width: 10 },
    { width: 12 },
    { width: 20 },
    { width: 14 },
    { width: 20 },
    { width: 22 },
  ];

  const {
    leaveBalance,
    leaves,
    timezone,
  } = reportData;

  const TZ = timezone || 'UTC';

  titleRow(
    ws,
    `Leaves — ${periodLabel(reportData)}`,
    10,
    BLUE,
    12
  );

  ws.addRow([]);

  /*
   ═══════════════════════════════
   LEAVE BALANCE
   ═══════════════════════════════
  */

  if (leaveBalance) {
    sectionRow(
      ws,
      `Leave Balance — Year ${leaveBalance.year}`,
      10,
      NAVY
    );

    headerRow(ws, [
      'Type',
      'Total Days',
      'Used',
      'Remaining',
      '',
      '',
      '',
      '',
      '',
      '',
    ]);

    const balanceRows = [
      [
        'Annual',

        fmtNum(
          leaveBalance.annual.total,
          0
        ),

        fmtNum(
          leaveBalance.annual.usedPaid,
          0
        ),

        fmtNum(
          leaveBalance.annual.remaining,
          0
        ),
      ],

      [
        'Sick',

        fmtNum(
          leaveBalance.sick.total,
          0
        ),

        fmtNum(
          leaveBalance.sick.usedPaid,
          0
        ),

        fmtNum(
          leaveBalance.sick.remaining,
          0
        ),
      ],

      [
        'Unpaid Leave',

        '—',

        fmtNum(
          leaveBalance.unpaid
            .unpaidLeaveDays,
          0
        ),

        '—',
      ],

      [
        'Absent Days',

        '—',

        fmtNum(
          leaveBalance.unpaid
            .absentDays,
          0
        ),

        '—',
      ],
    ];

    const colors = [
      GREEN,
      GREY,
      'EFEFEF',
      WHITE,
    ];

    balanceRows.forEach(
      (row, index) => {
        const r = ws.addRow([
          ...row,
          '',
          '',
          '',
          '',
          '',
          '',
        ]);

        styleRow(
          r,
          colors[index] || WHITE
        );
      }
    );

    ws.addRow([]);
  }

  /*
   ═══════════════════════════════
   LEAVE REQUESTS
   ═══════════════════════════════
  */

  sectionRow(
    ws,
    'Leave Requests This Month',
    10,
    NAVY
  );

  headerRow(ws, [
    'Type',
    'Start',
    'End',
    'Days',
    'Paid?',
    'Status',
    'Reason',
    'Decided By',
    'Decided At',
    'Timezone'
  ]);

  if (leaves?.length) {
    leaves.forEach(
      (leave, index) => {
        const bg =
          leave.status ===
          'approved'
            ? GREEN
            : leave.status ===
              'pending'
            ? YELLOW
            : RED;


const leaveTZ = leave.timezone || TZ;

        const row = ws.addRow([
          LEAVE_LBL[
            leave.leaveType
          ] || leave.leaveType,

          // fmtDate(
          //   leave.startDate,
          //   TZ
          // ),

          // fmtDate(
          //   leave.endDate,
          //   TZ
          // ),
fmtDate(
  leave.startDate,
  leaveTZ
),

fmtDate(
  leave.endDate,
  leaveTZ
),
          fmtNum(
            leave.totalDays,
            0
          ),

          leave.isPaid
            ? 'Paid'
            : 'Unpaid',

          leave.status,

          leave.reason || '',

          leave.decidedBy
            ? String(
                leave.decidedBy
              )
            : '',

          fmtDateTime(
            leave.decidedAt,
            // TZ
            leaveTZ
          ),
           leaveTZ,
        ]);

        styleRow(row, bg);

        row.eachCell(cell => {
          cell.alignment = {
            horizontal:
              'center',
            vertical:
              'middle',
            wrapText: true,
          };
        });

        row.getCell(7).alignment = {
          horizontal: 'left',
          vertical: 'middle',
          wrapText: true,
        };

        row.height = 22;
      }
    );
  } else {
    const row = ws.addRow([
      'No leave requests this month',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ]);

    styleRow(
      row,
      GREY,
      false,
      10,
      '888888'
    );
  }
}

module.exports =
  buildLeavesSheet;