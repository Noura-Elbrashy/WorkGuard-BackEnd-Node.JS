// excel/shared/policyTables.js

const {
  NAVY,
  BLUE,
  WHITE,
  GREY,
} = require('./constants');

const {
  fill,
  border,
  styleRow,
} = require('./styles');

const {
  headerRow,
  sectionRow,
} = require('./sections');

const {
  fmtDate,
  fmtMin,
  fmtNum,
  fmtPolicyRate,
} = require('./formatters');

function renderAttendancePolicies(
  worksheet,
  policies = [],
  timezone = 'UTC'
) {
  if (!policies.length) {
    return;
  }

  sectionRow(
    worksheet,
    '🛡 Applied Attendance Policies',
    14,
    BLUE
  );

  policies.forEach((policy, index) => {
    const scopeLabel = [
      policy.scope,
      policy.role || null,
    ]
      .filter(Boolean)
      .join(' • ');

    const title = worksheet.addRow([
      `${policy.name || 'Attendance Policy'} • v${policy.version || 1}`,
    ]);

    worksheet.mergeCells(
      title.number,
      1,
      title.number,
      14
    );

    title.getCell(1).fill = fill(NAVY);

    title.getCell(1).font = {
      bold: true,
      size: 10,
      color: {
        argb: 'FFFFFFFF',
      },
    };

    title.getCell(1).border = border();

    headerRow(worksheet, [
      'Scope',
      'From',
      'To',
      'Late Allowance',
      'Early Leave Allowance',
      'Break Allowance',
    ]);

    const row = worksheet.addRow([
      scopeLabel || 'Global',

      policy.effectiveFrom
        ? fmtDate(policy.effectiveFrom, timezone)
        : '',

      policy.effectiveTo
        ? fmtDate(policy.effectiveTo, timezone)
        : 'Active',

      fmtMin(policy.grace?.lateMinutes || 0),

      fmtMin(policy.grace?.earlyLeaveMinutes || 0),

      fmtMin(policy.grace?.gapMinutes || 0),
    ]);

    styleRow(
      row,
      index % 2 === 0
        ? WHITE
        : GREY
    );

    headerRow(worksheet, [
      'Late Deduction Rate',
      'Early Leave Deduction Rate',
      'Transit Deduction Rate',
      'Break Deduction Rate',
      'Absence Deduction',
      '',
    ]);

    const rateRow = worksheet.addRow([
      fmtPolicyRate(policy.rates?.latePerMinute),

      fmtPolicyRate(policy.rates?.earlyLeavePerMinute),

      fmtPolicyRate(policy.rates?.transitPerMinute),

      fmtPolicyRate(policy.rates?.gapPerMinute),

      policy.absence?.deductSalary === false
        ? 'No Deduction'
        : `${((policy.absence?.dayRate || 1) * 100).toFixed(0)}%`,

      '',
    ]);

    styleRow(
      rateRow,
      index % 2 === 0
        ? GREY
        : WHITE
    );

    worksheet.addRow([]);
  });
}

function renderOvertimePolicies(
  worksheet,
  policies = [],
  timezone = 'UTC'
) {
  if (!policies.length) {
    return;
  }

  sectionRow(
    worksheet,
    '⚡ Applied Overtime Policies',
    10,
    BLUE
  );

  policies.forEach((policy, index) => {
    const scopeLabel = [
      policy.scope,
      policy.role,
      policy.branchName,
      policy.scopeId,
    ]
      .filter(Boolean)
      .join(' • ');

    const title = worksheet.addRow([
      `${policy.name || 'Overtime Policy'} • v${policy.version || 1}`,
    ]);

    worksheet.mergeCells(
      title.number,
      1,
      title.number,
      10
    );

    title.getCell(1).fill = fill(NAVY);

    title.getCell(1).font = {
      bold: true,
      size: 10,
      color: {
        argb: 'FFFFFFFF',
      },
    };

    title.getCell(1).border = border();

    headerRow(worksheet, [
      'Scope',
      'Timezone',
      'Types',
      'Cap',
    ]);

    const types = [
      {
        key: 'beforeShift',
        label: 'Before Shift',
      },
      {
        key: 'afterShiftDay',
        label: 'After Shift (Day)',
      },
      {
        key: 'afterShiftNight',
        label: 'After Shift (Night)',
      },
      {
        key: 'weeklyOff',
        label: 'Weekly Off',
      },
      {
        key: 'holiday',
        label: 'Holiday',
      },
    ]
      .filter(type => policy.rules?.[type.key]?.enabled)
      .map(type => {
        const rule = policy.rules[type.key];

        if (rule.rateType === 'multiplier') {
          return `${type.label} (×${rule.multiplier})`;
        }

        return `${type.label} (${fmtNum(rule.fixedRatePerHour)}/h)`;
      })
      .join('\n');

    const row = worksheet.addRow([
      scopeLabel || 'Global',
      policy.timezone || timezone,
      types,
      policy.monthlyCap?.enabled
        ? `${policy.monthlyCap.maxHours || 0}h`
        : 'Unlimited',
    ]);

    styleRow(
      row,
      index % 2 === 0
        ? WHITE
        : GREY
    );

    row.eachCell(cell => {
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true,
      };
    });

    row.height = 42;

    worksheet.addRow([]);
  });
}

module.exports = {
  renderAttendancePolicies,
  renderOvertimePolicies,
};