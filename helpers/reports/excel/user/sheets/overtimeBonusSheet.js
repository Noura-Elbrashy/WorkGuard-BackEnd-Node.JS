// excel/user/sheets/overtimeSheet.js

const {
  NAVY,
  BLUE,
  WHITE,
  GREY,
  YELLOW,
  OT_TYPE_LBL,
} = require('../../shared/constants');

const {
  styleRow,
  fill,
  border,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
  headerRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtDate,
  periodLabel,
} = require('../../shared/formatters');

const {
  createSheet,
  applyAutoFilter,
} = require('../../shared/worksheetHelpers');

const {
  renderOvertimePolicies,
} = require('../../shared/policyTables');

function buildOvertimeSheet(
  workbook,
  reportData
) {
  const ws = createSheet(
    workbook,
    'Overtime'
  );

  ws.columns = [
    { width: 14 }, // Date
    { width: 30 }, // Policy
    { width: 34 }, // Type
    { width: 10 }, // Min
    { width: 10 }, // Capped
    { width: 16 }, // Rate
    { width: 14 }, // Amount
    { width: 12 }, // Source
    { width: 10 }, // Status
    { width: 18 }, // Timezone
    { width: 55 }, // Notes
  ];

  const {
    overtime,
    overtimePolicies,
    bonusPolicies,
    payrollRun,
    timezone,
  } = reportData;

  const TZ = timezone || 'UTC';

  titleRow(
    ws,
    `Overtime — ${periodLabel(reportData)}`,
    10,
    NAVY,
    12
  );

  ws.addRow([]);

  headerRow(ws, [
    'Date',
    'Policy',
    'Type',
    'Min',
    'Capped',
    'Rate',
    'Amount',
    'Source',
    'Status',
    'Timezone',
    'Notes',
  ]);

  applyAutoFilter(
    ws,
    3,
    10
  );

  const overtimeOnly = (
    overtime || []
  ).filter(
    item =>
      item.type !== 'EXCEPTIONAL'
  );

  if (overtimeOnly.length) {
    let totalAmount = 0;

    overtimeOnly.forEach(
      (item, index) => {

        const itemTZ =
  item.timezoneSnapshot?.timezone ||
  item.policySnapshot?.timezone ||
  TZ;


        totalAmount +=
          item.amount || 0;

        const row = ws.addRow([
          fmtDate(item.date, itemTZ),

          item.policySnapshot?.name ||
            item.policyName ||
            'Overtime Policy',

          OT_TYPE_LBL[item.type] ||
            item.type,

          fmtNum(item.minutes, 0),

          fmtNum(
            item.cappedMinutes,
            0
          ),

          item.rateType ===
          'multiplier'
            ? `×${item.multiplier}`
            : `${fmtNum(
                item.fixedRatePerHour,
                2
              )}/h`,

          fmtNum(item.amount),

          item.source || '',

          item.status || '',

          itemTZ,

          item.notes || '',
        ]);

        styleRow(
          row,
          index % 2 === 0
            ? WHITE
            : GREY
        );

        row.eachCell(cell => {
          cell.alignment = {
            horizontal:
              'center',
            vertical:
              'middle',
            wrapText: true,
          };
        });

        row.getCell(10).alignment = {
          horizontal: 'left',
          vertical: 'middle',
          wrapText: true,
        };

        row.height = 32;
      }
    );

    ws.addRow([]);

    const totalRow = ws.addRow([
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      fmtNum(totalAmount),
      '',
      '',
      '',
    ]);

    styleRow(
      totalRow,
      YELLOW,
      true,
      10
    );
  } else {
    const row = ws.addRow([
      'No overtime entries this month',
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
      9,
      '888888'
    );
  }

  ws.addRow([]);

  renderOvertimePolicies(
    ws,
    overtimePolicies,
    TZ
  );

  /*
   ═══════════════════════════════
   BONUSES
   ═══════════════════════════════
  */

  if (
    payrollRun?.bonus
      ?.breakdown?.length ||
    bonusPolicies?.length
  ) {
    ws.addRow([]);

    sectionRow(
      ws,
      '🎁 Bonuses',
      10,
      BLUE
    );
ws.getColumn(1).width = 14;
ws.getColumn(2).width = 24;
ws.getColumn(3).width = 30;
ws.getColumn(4).width = 14;
ws.getColumn(5).width = 12;
ws.getColumn(6).width = 18;
ws.getColumn(7).width = 45;
    // ws.getColumn(1).width = 14;
    // ws.getColumn(2).width = 18;
    // ws.getColumn(3).width = 30;
    // ws.getColumn(4).width = 14;
    // ws.getColumn(5).width = 12;
    // ws.getColumn(6).width = 45;

   headerRow(ws, [
  'Date',
  'Type',
  'Policy',
  'Amount',
  'Status',
  'Timezone',
  'Notes',
]);

    payrollRun.bonus.breakdown.forEach(
      (bonus, index) => {
        const bonusTZ =
      bonus.policySnapshot?.timezone ||
      TZ;
      
const bonusPolicy =
  bonus.type === 'EXCEPTIONAL'
    ? 'Manual'
    : (
        bonus.policyName ||
        bonus.policySnapshot?.name ||
        'Bonus Policy'
      );

        const row = ws.addRow([
          fmtDate(
            bonus.date,
             bonusTZ
          ),

          bonus.type ||
            'Bonus',

            bonusPolicy,

          // bonus.policyName ||
          //   bonus
          //     .policySnapshot
          //     ?.name ||
          //   'Bonus Policy',

          fmtNum(
            bonus.amount
          ),

          bonus.status ||
            'approved',
         bonusTZ,
          bonus.notes || '',
        ]);

        styleRow(
          row,
          index % 2 === 0
            ? WHITE
            : GREY
        );

        row.eachCell(cell => {
          cell.alignment = {
            horizontal:
              'center',
            vertical:
              'middle',
            wrapText: true,
          };
        });

        row.getCell(6).alignment = {
          horizontal: 'left',
          vertical: 'middle',
          wrapText: true,
        };

        row.height = 42;
      }
    );

    ws.addRow([]);

    const totalBonus =
      payrollRun.bonus.breakdown.reduce(
        (sum, item) =>
          sum +
          (item.amount || 0),
        0
      );

    const totalRow = ws.addRow([
      'TOTAL',
      '',
      '',
      fmtNum(totalBonus),
      '',
      '',
    ]);

    styleRow(
      totalRow,
      YELLOW,
      true,
      10
    );

    /*
     ═══════════════════════════════
     BONUS POLICIES
     ═══════════════════════════════
    */

    if (bonusPolicies?.length) {
      ws.addRow([]);

      sectionRow(
        ws,
        '🎁 Applied Bonus Policies',
        10,
        BLUE
      );

      bonusPolicies.forEach(
        (policy, index) => {
          const scopeLabel = [
            policy.scope,

            policy.role ||

              policy.branchName ||

            //   policy.scopeId ||

              null,
          ]
            .filter(Boolean)
            .join(' • ');

          const title =
            ws.addRow([
              `${
                policy.name ||
                'Bonus Policy'
              } • v${
                policy.version ||
                1
              }`,
            ]);

          ws.mergeCells(
            title.number,
            1,
            title.number,
            10
          );

          title.getCell(1).fill =
            {
              type: 'pattern',
              pattern:
                'solid',
              fgColor: {
                argb:
                  'FF' +
                  NAVY,
              },
            };

          title.getCell(1).font =
            {
              bold: true,
              size: 10,
              color: {
                argb:
                  'FFFFFFFF',
              },
            };

          headerRow(ws, [
            'Scope',
            'Timezone',
            'Type',
            'Value',
            'Conditions',
          ]);
ws.getColumn(1).width = 28;
ws.getColumn(2).width = 18;
ws.getColumn(3).width = 28;
ws.getColumn(4).width = 14;
ws.getColumn(5).width = 55;


          const enabledRules =
            [];

          if (
            policy.rules
              ?.attendanceBonus
              ?.enabled
          ) {
            enabledRules.push({
              type:
                'Attendance Bonus',

              value:
                policy.rules
                  .attendanceBonus
                  .reward
                  .type ===
                'fixed'
                  ? fmtNum(
                      policy
                        .rules
                        .attendanceBonus
                        .reward
                        .value
                    )
                  : `${policy.rules.attendanceBonus.reward.value}%`,

              conditions: [
                policy.rules
                  .attendanceBonus
                  .condition
                  ?.maxAbsences !=
                  null &&
                  `Max Absences: ${policy.rules.attendanceBonus.condition.maxAbsences}`,

                policy.rules
                  .attendanceBonus
                  .condition
                  ?.maxLateDays !=
                  null &&
                  `Max Late Days: ${policy.rules.attendanceBonus.condition.maxLateDays}`,

                policy.rules
                  .attendanceBonus
                  .condition
                  ?.maxLateMinutesTotal !=
                  null &&
                  `Max Late Minutes: ${policy.rules.attendanceBonus.condition.maxLateMinutesTotal}`,

                policy.rules
                  .attendanceBonus
                  .condition
                  ?.maxUnpaidDays !=
                  null &&
                  `Max Unpaid Leave Days: ${policy.rules.attendanceBonus.condition.maxUnpaidDays}`,
              ]
                .filter(Boolean)
                .join('\n'),
            });
          }

          if (
            policy.rules
              ?.fixedBonus
              ?.enabled
          ) {
            enabledRules.push({
              type:
                'Fixed Bonus',

              value: fmtNum(
                policy.rules
                  .fixedBonus
                  .amount
              ),

              conditions:
                policy.rules
                  .fixedBonus
                  .condition ||
                'always',
            });
          }

          enabledRules.forEach(
            rule => {
              const row =
                ws.addRow([
                  scopeLabel ||
                    'Global',

                  TZ,

                  rule.type,

                  rule.value,

                  rule.conditions,
                ]);

              styleRow(
                row,
                index % 2 === 0
                  ? WHITE
                  : GREY
              );

              row.eachCell(
                cell => {
                  cell.alignment =
                    {
                      horizontal:
                        'left',
                      vertical:
                        'middle',
                      wrapText: true,
                    };
                }
              );

              row.height = 65;
            }
          );

          ws.addRow([]);
        }
      );
    }
  }
}

module.exports =
  buildOvertimeSheet;