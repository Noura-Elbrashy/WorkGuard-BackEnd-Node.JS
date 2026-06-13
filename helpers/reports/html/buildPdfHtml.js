// buildPdfHtml.js
'use strict';

/* ═══════════════════════════════════
   FORMAT HELPERS
═══════════════════════════════════ */
function fmtNum(v, dec = 2) {
  if (v == null || v === '') return '—';
  const n = Number(v);
  if (isNaN(n)) return '—';
  return n.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function fmtMin(m) {
  if (!m) return '—';
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
function fmtTime(ts, tz) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleTimeString('en-GB', {
      timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit',
    });
  } catch { return '—'; }
}
function fmtDate(v, tz) {
  if (!v) return '—';
  try {
    return new Date(v).toLocaleDateString('en-GB', {
      timeZone: tz || 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
    });
  } catch { return '—'; }
}
function fmtDateTime(v, tz) {
  if (!v) return '—';
  try {
    return new Date(v).toLocaleString('en-GB', {
      timeZone: tz || 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return '—'; }
}
function periodLabel(r) {
  const p = r.period || {};
  const M = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${M[p.month] || p.month} ${p.year}`;
}
function esc(s) {
  if (s == null) return '—';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/* ═══════════════════════════════════
   COLORS
═══════════════════════════════════ */
const DAY_BG = {
  WORKING_DAY:          '#E2EFDA',
  ABSENT_NO_PERMISSION: '#FCE4D6',
  LEAVE_PAID:           '#D9EAD3',
  LEAVE_UNPAID:         '#FFDDC1',
  NON_WORKING_DAY:      '#EFEFEF',
  NO_DATA:              '#F8F8F8',
};
const DAY_LBL = {
  WORKING_DAY:          'Working',
  ABSENT_NO_PERMISSION: 'Absent',
  LEAVE_PAID:           'Paid Leave',
  LEAVE_UNPAID:         'Unpaid Leave',
  NON_WORKING_DAY:      'Non-Working',
  NO_DATA:              'No Data',
};
const PAYROLL_BG = {
  approved:      '#E2EFDA',
  draft:         '#FFF2CC',
  not_generated: '#FCE4D6',
};
const PAYROLL_LBL = {
  approved:      '✓ Approved',
  draft:         '⏳ Draft',
  not_generated: '✗ Not Generated',
};
const OT_TYPE_LBL = {
  BEFORE_SHIFT:      'Before Shift',
  AFTER_SHIFT_DAY:   'After Shift (Day)',
  AFTER_SHIFT_NIGHT: 'After Shift (Night)',
  WEEKLY_OFF:        'Weekly Off',
  HOLIDAY:           'Holiday',
  EXCEPTIONAL:       'Exceptional',
};
const LEAVE_LBL = { annual: 'Annual', sick: 'Sick', unpaid: 'Unpaid' };

/* ═══════════════════════════════════
   REUSABLE COMPONENTS
═══════════════════════════════════ */
function sectionTitle(text, color = '#1F3864') {
  return `
    <div class="section-title" style="background:${color}">
      ${esc(text)}
    </div>`;
}

function kvTable(rows, cols = 2) {
  // rows = [{label, value}, ...]
  // cols = عدد الأعمدة الأزواج (label+value)
  let html = '<table class="kv-table"><tbody>';
  for (let i = 0; i < rows.length; i += cols) {
    html += '<tr>';
    for (let j = 0; j < cols; j++) {
      const row = rows[i + j];
      if (row) {
        html += `<td class="kv-label">${esc(row.label)}</td>
                 <td class="kv-value">${esc(String(row.value ?? '—'))}</td>`;
      } else {
        html += '<td></td><td></td>';
      }
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  return html;
}

function dataTable(headers, rows, rowColors = []) {
  let html = '<table class="data-table"><thead><tr>';
  headers.forEach(h => { html += `<th>${esc(h)}</th>`; });
  html += '</tr></thead><tbody>';
  rows.forEach((row, i) => {
    const bg = rowColors[i] ? `style="background:${rowColors[i]}"` : '';
    html += `<tr ${bg}>`;
    row.forEach(cell => { html += `<td>${esc(String(cell ?? '—'))}</td>`; });
    html += '</tr>';
  });
  html += '</tbody></table>';
  return html;
}

/* ═══════════════════════════════════
   MAIN HTML BUILDER
═══════════════════════════════════ */
function buildPdfHtml(reportData) {
  const {
    userBasic: u,
    payrollStatus,
    payrollRun: pr,
    attendanceStats: att,
    days,
    leaves,
    overtime,
    attendancePolicies,
    overtimePolicies,
    bonusPolicies,
    leaveBalance: lb,
    feedback: fb,
    timezone: tz,
  } = reportData;

  const t       = att || {};
  const TZ      = tz  || 'UTC';
  const periStr = periodLabel(reportData);

  const rehireDate = u?.employmentHistory?.length > 1
    ? u.employmentHistory[u.employmentHistory.length - 1].startDate
    : null;

  /* ── CSS ── */
  const css = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 8pt; color: #000; }

    /* Page breaks */
    .page-break { page-break-before: always; }
    .no-break   { page-break-inside: avoid; }

    /* Header */
    .page-header {
      background: #1F3864; color: #fff;
      padding: 6px 10px; font-size: 10pt; font-weight: bold;
      margin-bottom: 10px;
    }

    /* Section title */
    .section-title {
      color: #fff; font-weight: bold; font-size: 9pt;
      padding: 4px 8px; margin: 10px 0 4px;
      border-radius: 2px;
    }

    /* KV Table */
    .kv-table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
    .kv-table tr:nth-child(even) { background: #F2F7FC; }
    .kv-table tr:nth-child(odd)  { background: #fff; }
    .kv-label {
      font-weight: bold; font-size: 7.5pt; padding: 3px 6px;
      width: 18%; color: #000;
    }
    .kv-value {
      font-size: 7.5pt; padding: 3px 6px;
      width: 32%; color: #1F3864;
    }

    /* Data Table */
    .data-table {
      width: 100%; border-collapse: collapse;
      margin-bottom: 8px; font-size: 7pt;
    }
    .data-table th {
      background: #1F3864; color: #fff;
      padding: 4px 3px; text-align: center;
      font-size: 7pt; border: 1px solid #999;
    }
    .data-table td {
      padding: 3px 3px; text-align: center;
      border: 1px solid #ddd; vertical-align: middle;
    }
    .data-table tbody tr:nth-child(even):not([style]) { background: #F2F7FC; }

    /* Payroll badge */
    .badge {
      display: inline-block; padding: 3px 12px;
      border-radius: 3px; font-weight: bold;
      font-size: 9pt; border: 1px solid #aaa;
      margin-bottom: 6px;
    }

    /* Net salary highlight */
    .net-row td { background: #FFF2CC !important; font-weight: bold; font-size: 9pt; }

    /* Two-column layout */
    .two-col { display: flex; gap: 8px; }
    .two-col > div { flex: 1; }

    /* Legend */
    .legend { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 6px; }
    .legend-item { display: flex; align-items: center; gap: 4px; font-size: 7pt; }
    .legend-box { width: 12px; height: 12px; border: 1px solid #999; }

    /* Daily table — text-align left للنوتس */
    .daily-table td:last-child { text-align: left; }
    .daily-table .ded-cell { text-align: left; white-space: pre-line; }
  `;

  /* ══════════════════════════
     PAGE 1 — Summary
  ══════════════════════════ */

  // Employee Info
  const empKV = [
    { label: 'Name',             value: u.name  || '—' },
    { label: 'Email',            value: u.email || '—' },
    { label: 'Role',             value: u.role  || '—' },
    { label: 'Status',           value: u.currentStatus || 'active' },
    { label: 'Base Salary',      value: fmtNum(u.salary) },
    { label: 'Work Hours',       value: u.workStartTime && u.workEndTime ? `${u.workStartTime} → ${u.workEndTime}` : '—' },
    { label: 'Work Days',        value: (u.workingDaysNames || []).join(', ') || '—' },
    { label: 'Night Shift',      value: u.isNightShift ? 'Yes' : 'No' },
    { label: 'Branch',           value: (u.branches || []).map(b => b.name).join(', ') || '—' },
    { label: 'Department',       value: (u.departments || []).map(d => d.name).join(', ') || '—' },
    { label: 'Employment Start', value: fmtDate(u.employmentStartDate, TZ) },
    { label: 'Rehire Date',      value: fmtDate(rehireDate, TZ) },
    { label: 'Transit Allowance',value: u.allowedTransitMinutes != null ? fmtMin(u.allowedTransitMinutes) : 'Branch Default' },
    { label: 'Work Timezone',    value: u.workTimezone || '—' },
    { label: 'Report Timezone',  value: TZ },
    { label: 'Generated At',     value: fmtDateTime(new Date(), TZ) },
  ];

  // Employment Timeline
  const timelineRows = (u.employmentHistory || []).map(e => {
    const bg = e.status === 'active' ? '#E2EFDA'
             : e.status === 'terminated' ? '#FCE4D6' : '#F2F7FC';
    return { row: [e.status, fmtDate(e.startDate, TZ), fmtDate(e.endDate, TZ)], bg };
  });

  // Payroll
  let payrollHtml = '';
  if (pr) {
    const payKV = [
      { label: 'Base Salary',       value: fmtNum(pr.baseSalary) },
      { label: 'Expected Days',     value: fmtNum(pr.expectedWorkingDays, 0) },
      { label: 'Daily Rate',        value: fmtNum(pr.dailySalary) },
      { label: 'Actual Days',       value: fmtNum(pr.actualWorkingDays, 0) },
      { label: 'Hourly Rate',       value: fmtNum(pr.hourlySalary) },
      { label: 'Absences',          value: fmtNum(pr.details?.absences, 0) },
      { label: 'Absence Deduction', value: fmtNum(pr.deductions.absence) },
      { label: 'Paid Leave Days',   value: fmtNum(pr.details?.paidLeaveDays, 0) },
      { label: 'Late Deduction',    value: fmtNum(pr.deductions.late) },
      { label: 'Unpaid Days',       value: fmtNum(pr.details?.approvedUnpaidDays, 0) },
      { label: 'Early Deduction',   value: fmtNum(pr.deductions.earlyLeave) },
      { label: 'OT Total',          value: fmtNum(pr.overtime.total) },
      { label: 'Transit Deduction', value: fmtNum(pr.deductions.transit) },
      { label: 'Bonus Total',       value: fmtNum(pr.bonus.total) },
      { label: 'Break Deduction',   value: fmtNum(pr.deductions.gap ?? 0) },
      { label: 'Total Deductions',  value: fmtNum(pr.deductions.total) },
    ];

    payrollHtml = `
      ${sectionTitle('💰 Payroll Summary', '#1F3864')}
      <div class="badge" style="background:${PAYROLL_BG[payrollStatus] || '#fff'}">
        ${PAYROLL_LBL[payrollStatus] || payrollStatus}
      </div>
      ${kvTable(payKV, 2)}
      <table class="data-table">
        <tbody>
          <tr class="net-row">
            <td style="text-align:left;padding-left:8px">NET SALARY</td>
            <td>${fmtNum(pr.netSalary)}</td>
          </tr>
        </tbody>
      </table>`;
  }

  // Attendance Summary
  const attKV = [
    { label: 'Working Days',        value: fmtNum(t.workingDays, 0) },
    { label: 'Late Minutes',        value: fmtMin(t.totalLateMinutes) },
    { label: 'Absent Days',         value: fmtNum(t.absentDays, 0) },
    { label: 'Early Leave',         value: fmtMin(t.totalEarlyLeaveMinutes) },
    { label: 'Paid Leave',          value: fmtNum(t.paidLeaveDays, 0) },
    { label: 'Transit Deduction',   value: fmtMin(t.totalTransitDeductionMinutes) },
    { label: 'Unpaid Leave',        value: fmtNum(t.unpaidLeaveDays, 0) },
    { label: 'Break Deduction',     value: fmtMin(t.totalGapDeductionMinutes) },
    { label: 'Holiday Days',        value: fmtNum(t.holidayDays, 0) },
    { label: 'Break Violations',    value: fmtNum(t.daysWithBreakViolations, 0) },
    { label: 'Weekly Off Days',     value: fmtNum(t.nonWorkingDays, 0) },
    { label: 'Remote Days',         value: fmtNum(t.remoteWorkDays, 0) },
    { label: 'Invalid Days',        value: fmtNum(t.invalidDays, 0) },
    { label: 'Onsite Days',         value: fmtNum(t.onsiteWorkDays, 0) },
    { label: 'Perfect Att. Days',   value: fmtNum(t.perfectAttendanceDays, 0) },
    { label: 'Days With Late',      value: fmtNum(t.daysWithLate, 0) },
    { label: 'Days Early Leave',    value: fmtNum(t.daysWithEarlyLeave, 0) },
    { label: 'Late Departure',      value: fmtMin(t.totalLateDepartureMinutes) },
  ];

  /* ══════════════════════════
     PAGE 2 — Leaves + OT
  ══════════════════════════ */

  // Leave Balance
  let leaveBalHtml = '';
  if (lb) {
    leaveBalHtml = `
      ${sectionTitle(`📋 Leave Balance — ${lb.year}`, '#1F3864')}
      ${dataTable(
        ['Type', 'Total', 'Used', 'Remaining'],
        [
          ['Annual',       fmtNum(lb.annual.total,0), fmtNum(lb.annual.usedPaid,0), fmtNum(lb.annual.remaining,0)],
          ['Sick',         fmtNum(lb.sick.total,0),   fmtNum(lb.sick.usedPaid,0),   fmtNum(lb.sick.remaining,0)],
          ['Unpaid Leave', '—', fmtNum(lb.unpaid.unpaidLeaveDays,0), '—'],
          ['Absent Days',  '—', fmtNum(lb.unpaid.absentDays,0),      '—'],
        ],
        ['#E2EFDA','#F2F7FC','#EFEFEF','#EFEFEF']
      )}`;
  }

  // Leaves
  let leavesHtml = '';
  if (leaves?.length) {
    const leaveRows = leaves.map(l => [
      LEAVE_LBL[l.leaveType] || l.leaveType,
      fmtDate(l.startDate, TZ),
      fmtDate(l.endDate, TZ),
      fmtNum(l.totalDays, 0),
      l.isPaid ? 'Paid' : 'Unpaid',
      l.status,
      l.reason || '—',
      l.decidedBy || '—',
    ]);
    const leaveColors = leaves.map(l =>
      l.status === 'approved' ? '#E2EFDA'
      : l.status === 'pending' ? '#FFF2CC' : '#FCE4D6'
    );
    leavesHtml = `
      ${sectionTitle('🏖 Leave Requests This Month', '#2F75B6')}
      ${dataTable(['Type','Start','End','Days','Paid?','Status','Reason','Decided By'], leaveRows, leaveColors)}`;
  }

  // Overtime
  let otHtml = '';
  const overtimeOnly = (overtime || []).filter(e => e.type !== 'EXCEPTIONAL');
  if (overtimeOnly.length) {
    const otRows = overtimeOnly.map(e => [
      fmtDate(e.date, TZ),
      e.policySnapshot?.name || e.policyName || '—',
      OT_TYPE_LBL[e.type] || e.type,
      fmtNum(e.minutes, 0),
      fmtNum(e.cappedMinutes, 0),
      e.rateType === 'multiplier' ? `×${e.multiplier}` : `${fmtNum(e.fixedRatePerHour)}/h`,
      fmtNum(e.amount),
      e.status,
    ]);
    const otTotal = overtimeOnly.reduce((s, e) => s + (e.amount || 0), 0);
    otHtml = `
      ${sectionTitle('⚡ Overtime', '#1F3864')}
      ${dataTable(['Date','Policy','Type','Min','Capped','Rate','Amount','Status'], otRows)}
      <div style="text-align:right;font-weight:bold;font-size:9pt;margin:4px 0">
        Total: ${fmtNum(otTotal)}
      </div>`;
  }

  // Feedback
  let feedbackHtml = '';
  if (fb?.entries?.length) {
    const fbRows = fb.entries.map(f => [
      f.isWarning ? '⚠ Warning' : '📝 Note',
      f.message || '—',
      f.visibleToEmployee ? 'Yes' : 'No',
      fmtDateTime(f.createdAt, TZ),
    ]);
    const fbColors = fb.entries.map(f => f.isWarning ? '#FCE4D6' : '#D6E4F7');
    feedbackHtml = `
      <div class="page-break"></div>
      <div class="page-header">Feedback — ${esc(u.name)} — ${esc(periStr)}</div>
      ${sectionTitle('📝 Feedback', '#1F3864')}
      ${dataTable(['Type','Message','Visible','Created At'], fbRows, fbColors)}`;
  }

  /* ══════════════════════════
     PAGE 3+ — Daily Details
  ══════════════════════════ */
  const sorted = [...(days || [])].sort((a, b) => a.date.localeCompare(b.date));

  let dailyHtml = `
    <div class="page-break"></div>
    <div class="page-header">Daily Attendance — ${esc(u.name)} — ${esc(periStr)}</div>
    ${sectionTitle('📅 Daily Details', '#1F3864')}
    <table class="data-table daily-table">
      <thead><tr>
        <th>Date</th><th>Day</th><th>Status</th>
        <th>In</th><th>Out</th>
        <th>Deductions</th><th>Break Time</th>
        <th>OT In</th><th>OT Out</th>
        <th>Mode</th><th>Notes</th>
      </tr></thead>
      <tbody>`;

  const totDedLines = [
    t.totalLateMinutes             > 0 ? `Late: ${fmtMin(t.totalLateMinutes)}`             : null,
    t.totalEarlyLeaveMinutes       > 0 ? `Early: ${fmtMin(t.totalEarlyLeaveMinutes)}`       : null,
    t.totalTransitDeductionMinutes > 0 ? `Transit: ${fmtMin(t.totalTransitDeductionMinutes)}`: null,
    t.totalGapDeductionMinutes     > 0 ? `Break Ded.: ${fmtMin(t.totalGapDeductionMinutes)}` : null,
  ].filter(Boolean);

  sorted.forEach((d, i) => {
    const bg = DAY_BG[d.decisionType] || '#fff';

    const statusLabel = d.decisionType === 'NON_WORKING_DAY'
      ? (d.nonWorkingReason === 'HOLIDAY' ? 'Holiday'
       : d.nonWorkingReason === 'WEEKLY_OFF' ? 'Weekly Off' : 'Non-Working')
      : (DAY_LBL[d.decisionType] || d.dayStatus || '—');

    const dedLines = [
      d.totalLateMinutes             > 0 ? `Late: ${fmtMin(d.totalLateMinutes)}`              : null,
      d.totalEarlyLeaveMinutes       > 0 ? `Early: ${fmtMin(d.totalEarlyLeaveMinutes)}`        : null,
      d.totalTransitDeductionMinutes > 0 ? `Transit: ${fmtMin(d.totalTransitDeductionMinutes)}`: null,
      d.totalGapDeductionMinutes     > 0 ? `Break Ded.: ${fmtMin(d.totalGapDeductionMinutes)}` : null,
    ].filter(Boolean).join('\n');

    const notesStr = [
      ...(d.adminNotes || []),
      d.adminOverride ? `Override: ${d.adminOverride.decision}` : null,
      (d.branchesVisited || []).map(b => b.name).join(', '),
    ].filter(Boolean).join(' | ');

    dailyHtml += `
      <tr style="background:${bg}">
        <td>${esc(d.date)}</td>
        <td>${esc((d.weekday || '').slice(0, 3))}</td>
        <td>${esc(statusLabel)}</td>
        <td>${esc(fmtTime(d.firstCheckInTime, TZ))}</td>
        <td>${esc(fmtTime(d.lastCheckOutTime, TZ))}</td>
        <td class="ded-cell">${esc(dedLines || '—')}</td>
        <td>${esc(d.totalGapMinutes ? fmtMin(d.totalGapMinutes) : '—')}</td>
        <td>${esc(d.earlyArrivalMinutes  ? fmtMin(d.earlyArrivalMinutes)  : '—')}</td>
        <td>${esc(d.lateDepartureMinutes ? fmtMin(d.lateDepartureMinutes) : '—')}</td>
        <td>${esc(d.workMode === 'REMOTE' ? 'Remote' : 'Onsite')}</td>
        <td style="text-align:left">${esc(notesStr || '—')}</td>
      </tr>`;
  });

  // TOTAL row
  dailyHtml += `
    <tr style="background:#1F3864;color:#fff;font-weight:bold">
      <td colspan="5" style="text-align:right;color:#fff">TOTAL</td>
      <td class="ded-cell" style="color:#fff;text-align:left">${esc(totDedLines.join('\n') || '—')}</td>
      <td style="color:#fff">${esc(fmtMin(t.totalGapMinutes))}</td>
      <td style="color:#fff">${esc(fmtMin(t.totalEarlyArrivalMinutes))}</td>
      <td style="color:#fff">${esc(fmtMin(t.totalLateDepartureMinutes))}</td>
      <td colspan="2"></td>
    </tr>
  </tbody></table>

  <div class="legend">
    <div class="legend-item"><div class="legend-box" style="background:#E2EFDA"></div> Working Day</div>
    <div class="legend-item"><div class="legend-box" style="background:#FCE4D6"></div> Absent</div>
    <div class="legend-item"><div class="legend-box" style="background:#D9EAD3"></div> Paid Leave</div>
    <div class="legend-item"><div class="legend-box" style="background:#FFDDC1"></div> Unpaid Leave</div>
    <div class="legend-item"><div class="legend-box" style="background:#EFEFEF"></div> Non-Working</div>
  </div>`;

  /* ══════════════════════════
     ASSEMBLE
  ══════════════════════════ */
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>${css}</style>
</head>
<body>

  <!-- PAGE 1: Summary -->
  <div class="page-header">Employee Report — ${esc(u.name)} — ${esc(periStr)}</div>

  ${sectionTitle('👤 Employee Information', '#1F3864')}
  ${kvTable(empKV, 2)}

  ${sectionTitle('📋 Employment Timeline', '#1F3864')}
  <table class="data-table"><thead><tr>
    <th>Status</th><th>Start Date</th><th>End Date</th>
  </tr></thead><tbody>
  ${timelineRows.map(({ row, bg }) =>
    `<tr style="background:${bg}"><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td></tr>`
  ).join('')}
  </tbody></table>

  ${u.adminScope?.type ? `
    ${sectionTitle('🔐 Administrative Access', '#2F75B6')}
    ${kvTable([
      { label: 'Admin Scope',      value: u.adminScope.type },
      { label: 'Access Level',     value: u.role || '—' },
      { label: 'Managed Branches', value: u.adminScope.type === 'GLOBAL'
          ? 'All Branches'
          : (u.adminScope.branches || []).map(b => b.name).join(', ') || '—' },
    ], 2)}` : ''}

  ${payrollHtml}

  ${sectionTitle('📅 Attendance Summary', '#1F3864')}
  ${kvTable(attKV, 2)}

  <!-- PAGE 2: Leaves + OT -->
  <div class="page-break"></div>
  <div class="page-header">Leaves & Overtime — ${esc(u.name)} — ${esc(periStr)}</div>

  ${leaveBalHtml}
  ${leavesHtml}
  ${otHtml}

  <!-- PAGE 3+: Daily + Feedback -->
  ${dailyHtml}
  ${feedbackHtml}

</body>
</html>`;
}

module.exports = { buildPdfHtml };