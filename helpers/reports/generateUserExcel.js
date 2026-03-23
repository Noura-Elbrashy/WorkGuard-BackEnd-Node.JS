'use strict';
/**
 * helpers/reports/generateUserExcel.js
 * Excel تقرير موظف واحد — شهري كامل
 * Requires: npm install exceljs
 *
 * Sheet 1: Employee Info + Payroll Status + Summary
 * Sheet 2: Leave Balance + Leaves
 * Sheet 3: Overtime Entries
 * Sheet 4: Daily Attendance (30 rows + color coded)
 */

const ExcelJS = require('exceljs');

/* ═══════════════════════════════════════════
   THEME
═══════════════════════════════════════════ */
const NAVY   = '1F3864';
const BLUE   = '2F75B6';
const GREEN  = 'E2EFDA';
const RED    = 'FCE4D6';
const YELLOW = 'FFF2CC';
const ORANGE = 'FCE4C8';
const GREY   = 'F2F7FC';
const WHITE  = 'FFFFFF';

const DAY_FILL = {
  WORKING_DAY:          'E2EFDA',
  ABSENT_NO_PERMISSION: 'FCE4D6',
  LEAVE_PAID:           'D9EAD3',
  LEAVE_UNPAID:         'FFDDC1',
  NON_WORKING_DAY:      'EFEFEF',
  NO_DATA:              'F8F8F8',
};
const DAY_LBL = {
  WORKING_DAY:          'Working',
  ABSENT_NO_PERMISSION: 'Absent',
  LEAVE_PAID:           'Paid Leave',
  LEAVE_UNPAID:         'Unpaid Leave',
  NON_WORKING_DAY:      'Non-Working',
  NO_DATA:              'No Data',
};
const PAYROLL_FILL = {
  approved:      GREEN,
  draft:         YELLOW,
  not_generated: RED,
};
const PAYROLL_LBL = {
  approved:      'Approved ✓',
  draft:         'Draft ⏳',
  not_generated: 'Not Generated ✗',
};
const OT_TYPE_LBL = {
  BEFORE_SHIFT:      'Before Shift',
  AFTER_SHIFT_DAY:   'After Shift (Day)',
  AFTER_SHIFT_NIGHT: 'After Shift (Night)',
  WEEKLY_OFF:        'Weekly Off',
  HOLIDAY:           'Holiday',
  EXCEPTIONAL:       'Exceptional',
};
const LEAVE_LBL = { annual:'Annual', sick:'Sick', unpaid:'Unpaid' };

/* ═══════════════════════════════════════════
   STYLE HELPERS
═══════════════════════════════════════════ */
function fill(hex)  { return { type:'pattern', pattern:'solid', fgColor:{ argb:'FF'+hex } }; }
function border()   {
  const s = { style:'thin' };
  return { top:s, bottom:s, left:s, right:s };
}
function hairBorder() {
  const s = { style:'hair' };
  return { top:s, bottom:s, left:s, right:s };
}
function center()   { return { horizontal:'center', vertical:'middle' }; }

function fmtNum(v, dec = 2) {
  if (v == null) return '';
  const n = Number(v);
  return isNaN(n) ? '' : Number(n.toFixed(dec));
}
function fmtMin(m)  {
  if (!m) return '';
  return `${Math.floor(m/60)}h ${m%60}m`;
}
function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' });
}
function fmtDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-GB');
}

/** Apply style to a range of cells in a row */
function styleRow(row, bgHex, bold = false, size = 9, fgHex = '000000') {
  row.height = bold ? 22 : 17;
  row.eachCell({ includeEmpty: true }, cell => {
    cell.fill      = fill(bgHex);
    cell.font      = { bold, size, color: { argb: 'FF'+fgHex } };
    cell.alignment = center();
    cell.border    = hairBorder();
  });
}

/** Title row spanning full width */
function titleRow(ws, text, colCount, bgHex, size = 13) {
  ws.mergeCells(1, 1, 1, colCount);
  const cell    = ws.getCell('A1');
  cell.value    = text;
  cell.fill     = fill(bgHex);
  cell.font     = { bold:true, size, color:{ argb:'FFFFFFFF' } };
  cell.alignment= { horizontal:'center', vertical:'middle' };
  ws.getRow(1).height = 30;
}

/** Section heading row */
function sectionRow(ws, text, colCount, bgHex = NAVY) {
  const rowNum = ws.rowCount + 1;
  ws.mergeCells(rowNum, 1, rowNum, colCount);
  const cell    = ws.getCell(rowNum, 1);
  cell.value    = text;
  cell.fill     = fill(bgHex);
  cell.font     = { bold:true, size:10, color:{ argb:'FFFFFFFF' } };
  cell.alignment= { horizontal:'left', vertical:'middle', indent:1 };
  ws.getRow(rowNum).height = 20;
  return rowNum + 1;
}

function headerRow(ws, values, bgHex) {
  const row = ws.addRow(values);
  row.height = 20;
  row.eachCell({ includeEmpty: true }, cell => {
    cell.fill      = fill(bgHex);
    cell.font      = { bold:true, size:9, color:{ argb:'FFFFFFFF' } };
    cell.alignment = center();
    cell.border    = border();
  });
  return row;
}

function periodLabel(r) {
  const p = r.period || {};
  const M = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${M[p.month] || p.month} ${p.year}`;
}

/* ═══════════════════════════════════════════
   MAIN
═══════════════════════════════════════════ */
async function generateUserExcel(reportData, outputPath) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WorkGuard';
  wb.modified = new Date();

  const {
    userBasic: u,
    period,
    payrollStatus,
    payrollRun: pr,
    attendanceStats: att,
    days,
    leaves,
    overtime,
    leaveBalance: lb,
  } = reportData;

  const t       = att    || {};
  const periStr = periodLabel(reportData);

  /* ══════════════════════════════════════════
     SHEET 1 — Summary
  ══════════════════════════════════════════ */
  {
    const ws = wb.addWorksheet('Summary', { views:[{ showGridLines:false }] });
    // ws.columns = [
    //   { width:22 },{ width:28 },{ width:5 },{ width:22 },{ width:28 }
    // ];
ws.columns = [
  { width:22 },
  { width:24 },
  { width:14 }, // كان 5
  { width:22 },
  { width:24 }
];
    titleRow(ws, `Employee Report — ${periStr}`, 5, NAVY, 13);
    ws.addRow([]);

    // ── Employee Info ──────────────────────────
    sectionRow(ws, '👤 Employee Information', 5, NAVY);

    // const emp = [
    //   ['Name',          u.name||'',   'Email',       u.email||''],
    //   ['Role',          u.role||'',   'Status',      u.currentStatus||'active'],
    //   ['Base Salary',   fmtNum(u.salary), 'Work Hours', u.workStartTime&&u.workEndTime?`${u.workStartTime}→${u.workEndTime}`:''],
    //   ['Work Days',     (u.workingDaysNames||[]).join(', '), 'Night Shift', u.isNightShift?'Yes':'No'],
    //   ['Branch',        (u.branches||[]).map(b=>b.name).join(', '), 'Department', (u.departments||[]).map(d=>d.name).join(', ')],
    //   ['Employment Start', fmtDate(u.employmentStartDate), '', ''],
    // ];

    const rehireDate =
  u?.employmentHistory?.length > 1
    ? u.employmentHistory[u.employmentHistory.length - 1].startDate
    : null;

const emp = [
  ['Name', u.name || '', 'Email', u.email || ''],

  ['Role', u.role || '', 'Status', u.currentStatus || 'active'],

  ['Admin Scope', u.adminScope?.type || '',
   'Admin Branches',
   u.adminScope?.type === 'GLOBAL'
     ? 'All Branches'
     : (u.adminScope?.branches || []).map(b => b.name).join(', ') || '—'],

  ['Base Salary', fmtNum(u.salary),
   'Work Hours',
   u.workStartTime && u.workEndTime
     ? `${u.workStartTime} → ${u.workEndTime}`
     : ''],

  ['Work Days',
   (u.workingDaysNames || []).join(', '),
   'Night Shift',
   u.isNightShift ? 'Yes' : 'No'],

  ['Branch',
   (u.branches || []).map(b => b.name).join(', '),
   'Department',
   (u.departments || []).map(d => d.name).join(', ')],

  ['Employment Start', fmtDate(u.employmentStartDate),
   'Rehire Date', fmtDate(rehireDate)],
];

    emp.forEach((row, i) => {
      const r = ws.addRow([row[0], row[1], '', row[2], row[3]]);
      r.height = 17;
      // Label cells
      [1, 4].forEach(ci => {
        const cell = r.getCell(ci);
        cell.font = { bold:true, size:9 };
        cell.fill = fill(i%2===0 ? WHITE : GREY);
        cell.border = hairBorder();
      });
      // Value cells
      [2, 5].forEach(ci => {
        const cell = r.getCell(ci);
        cell.font = { size:9, color:{ argb:'FF'+NAVY } };
        cell.fill = fill(i%2===0 ? WHITE : GREY);
        cell.border = hairBorder();
      });
    });

    ws.addRow([]);

    //Employment Timeline

    ws.addRow([]);

sectionRow(ws, 'Employment Timeline', 5, NAVY);

headerRow(ws, ['Status','Start Date','End Date','',''], NAVY);

(u.employmentHistory || []).forEach((e, i) => {
  const r = ws.addRow([
    (e.status || '').charAt(0).toUpperCase() + (e.status || '').slice(1),
    fmtDate(e.startDate),
    fmtDate(e.endDate),
    '',
    ''
  ]);

  // styleRow(r, i % 2 === 0 ? WHITE : GREY);
  let bg = WHITE;

if (e.status === 'active') bg = GREEN;
else if (e.status === 'terminated') bg = RED;
else bg = GREY;

styleRow(r, bg);
});
    // ── Payroll Status ─────────────────────────
    sectionRow(ws, '💰 Payroll Status', 5, NAVY);
    {
      const r = ws.addRow([
        'Status', PAYROLL_LBL[payrollStatus]||payrollStatus,
        '', 'Approved At', pr?.approvedAt ? fmtDate(pr.approvedAt) : ''
      ]);
      r.height = 20;
      r.getCell(1).font = { bold:true, size:10 };
      r.getCell(2).fill = fill(PAYROLL_FILL[payrollStatus]||WHITE);
      r.getCell(2).font = { bold:true, size:10 };
      r.getCell(2).alignment = center();
      r.getCell(4).font = { bold:true, size:9 };
      r.getCell(5).font = { size:9 };
      r.eachCell({ includeEmpty: true }, c => { c.border = hairBorder(); });
    }

    if (pr) {
      const payRows = [
        ['Base Salary',       fmtNum(pr.baseSalary),          'Expected Days',    fmtNum(pr.expectedWorkingDays,0)],
        ['Daily Rate',        fmtNum(pr.dailySalary),          'Actual Days',      fmtNum(pr.actualWorkingDays,0)],
        ['Hourly Rate',       fmtNum(pr.hourlySalary),         'Absences',         fmtNum(pr.details?.absences,0)],
        ['Absence Deduction', fmtNum(pr.deductions.absence),   'Paid Leave Days',  fmtNum(pr.details?.paidLeaveDays,0)],
        ['Late Deduction',    fmtNum(pr.deductions.late),      'Unpaid Days',      fmtNum(pr.details?.approvedUnpaidDays,0)],
        ['Early Deduction',   fmtNum(pr.deductions.earlyLeave),'Late Deduct Days', fmtNum(pr.details?.lateDeductionDays,0)],
        ['Transit Deduction', fmtNum(pr.deductions.transit),   'OT Total',         fmtNum(pr.overtime.total)],
        ['Total Deductions',  fmtNum(pr.deductions.total),     'Bonus Total',      fmtNum(pr.bonus.total)],
        ['NET SALARY',        fmtNum(pr.netSalary),            '', ''],
      ];

      payRows.forEach((row, i) => {
        const r = ws.addRow([row[0], row[1], '', row[2], row[3]]);
        r.height = 17;
        const bg = row[0]==='NET SALARY' ? YELLOW : (i%2===0?WHITE:GREY);
        [1,2,4,5].forEach(ci => {
          const c = r.getCell(ci);
          c.fill      = fill(bg);
          c.font      = row[0]==='NET SALARY'
            ? { bold:true, size:10, color:{ argb:'FF'+NAVY } }
            : { size:9, bold: ci===1||ci===4 };
          c.alignment = ci===1||ci===4
            ? { horizontal:'left', vertical:'middle', indent:1 }
            : center();
          c.border = hairBorder();
          if (ci===1||ci===4) c.font.bold = true;
        });
      });

      // OT Breakdown
      if (pr.overtime?.breakdown?.length) {
        ws.addRow([]);
        sectionRow(ws, '⚡ Overtime Breakdown', 5, BLUE);
        headerRow(ws, ['Type','Minutes','Capped','Rate','Amount'], NAVY);
        pr.overtime.breakdown.forEach((b, i) => {
          const r = ws.addRow([
            OT_TYPE_LBL[b.type]||b.type,
            fmtNum(b.minutes,0), fmtNum(b.cappedMinutes,0),
            b.rateType==='multiplier' ? `×${b.multiplier}` : `${b.fixedRatePerHour}/h`,
            fmtNum(b.amount)
          ]);
          styleRow(r, i%2===0?WHITE:GREY);
        });
      }
    }

    ws.addRow([]);

    // ── Attendance Summary ─────────────────────
    sectionRow(ws, '📅 Attendance Summary', 5, NAVY);

    const attData = [
      ['Working Days',    fmtNum(t.workingDays,0),   'Late Minutes',        fmtMin(t.totalLateMinutes)],
      ['Absent Days',     fmtNum(t.absentDays,0),    'Early Leave',         fmtMin(t.totalEarlyLeaveMinutes)],
      ['Paid Leave',      fmtNum(t.paidLeaveDays,0), 'Transit Deduction',   fmtMin(t.totalTransitDeductionMinutes)],
      ['Unpaid Leave',    fmtNum(t.unpaidLeaveDays,0),'Remote Days',        fmtNum(t.remoteWorkDays,0)],
      ['Holiday Days',    fmtNum(t.holidayDays,0),   'Onsite Days',         fmtNum(t.onsiteWorkDays,0)],
      ['Non-Working Days',fmtNum(t.nonWorkingDays,0),'Invalid Days',        fmtNum(t.invalidDays,0)],
    ];
    attData.forEach((row, i) => {
      const r = ws.addRow([row[0], row[1], '', row[2], row[3]]);
      r.height = 17;
      [1,2,4,5].forEach(ci => {
        const c = r.getCell(ci);
        c.fill   = fill(i%2===0?WHITE:GREY);
        c.font   = { bold: ci===1||ci===4, size:9 };
        c.border = hairBorder();
        c.alignment = ci===1||ci===4
          ? { horizontal:'left', vertical:'middle', indent:1 } : center();
      });
    });
  }

  /* ══════════════════════════════════════════
     SHEET 2 — Leaves & Balance
  ══════════════════════════════════════════ */
  {
    const ws = wb.addWorksheet('Leaves', { views:[{ showGridLines:false }] });
    ws.columns = [
      {width:14},{width:14},{width:14},{width:9},{width:10},
      {width:12},{width:20},{width:14},{width:20}
    ];

    titleRow(ws, `Leaves — ${periStr}`, 9, BLUE, 12);
    ws.addRow([]);

    // Leave Balance
    if (lb) {
      sectionRow(ws, `Leave Balance — Year ${lb.year}`, 9, NAVY);
      headerRow(ws, ['Type','Total Days','Used','Remaining','','','','',''], NAVY);

      const balRows = [
        ['Annual', fmtNum(lb.annual.total,0), fmtNum(lb.annual.usedPaid,0), fmtNum(lb.annual.remaining,0)],
        ['Sick',   fmtNum(lb.sick.total,0),   fmtNum(lb.sick.usedPaid,0),   fmtNum(lb.sick.remaining,0)],
        ['Unpaid/Absent', '—',
          fmtNum(lb.unpaid.unpaidLeaveDays+lb.unpaid.absentDays,0), '—'],
      ];
      // const balColors = [GREEN, GREY, RED.replace('FCE4D6','EFEFEF')];
      const balColors = [GREEN, GREY, 'EFEFEF'];
      balRows.forEach((row, i) => {
        const r = ws.addRow([...row, '', '', '', '', '']);
        styleRow(r, balColors[i] || WHITE);
      });

      ws.addRow([]);
    }

    // Leaves List
    sectionRow(ws, 'Leave Requests This Month', 9, NAVY);
    headerRow(ws,
      ['Type','Start','End','Days','Paid?','Status','Reason','Decided By','Decided At'],
      NAVY
    );

    if (leaves && leaves.length > 0) {
      leaves.forEach((l, i) => {
        const bg = l.status==='approved' ? GREEN
          : l.status==='pending' ? YELLOW : RED;
        const r = ws.addRow([
          LEAVE_LBL[l.leaveType]||l.leaveType,
          fmtDate(l.startDate), fmtDate(l.endDate),
          fmtNum(l.totalDays,0),
          l.isPaid ? 'Paid' : 'Unpaid',
          l.status,
          l.reason || '',
          l.decidedBy ? String(l.decidedBy) : '',
          fmtDate(l.decidedAt),
        ]);
        styleRow(r, bg);
      });
    } else {
      const r = ws.addRow(['No leave requests this month','','','','','','','','']);
      styleRow(r, GREY, false, 9, '888888');
    }
  }

  /* ══════════════════════════════════════════
     SHEET 3 — Overtime
  ══════════════════════════════════════════ */
  {
    const ws = wb.addWorksheet('Overtime', { views:[{ showGridLines:false }] });
    ws.columns = [
      {width:12},{width:20},{width:10},{width:10},
      {width:10},{width:12},{width:12},{width:10},{width:25}
    ];

    titleRow(ws, `Overtime — ${periStr}`, 9, NAVY, 12);
    ws.addRow([]);
    headerRow(ws,
      ['Date','Type','Min','Capped','Rate','Amount','Source','Status','Notes'],
      NAVY
    );
    ws.autoFilter = { from:{row:3,column:1}, to:{row:3,column:9} };

    if (overtime && overtime.length > 0) {
      let totalAmt = 0;
      overtime.forEach((e, i) => {
        totalAmt += e.amount || 0;
        const r = ws.addRow([
          fmtDate(e.date),
          OT_TYPE_LBL[e.type]||e.type,
          fmtNum(e.minutes,0),
          fmtNum(e.cappedMinutes,0),
          e.rateType==='multiplier' ? `×${e.multiplier}` : `${fmtNum(e.fixedRatePerHour,2)}/h`,
          fmtNum(e.amount),
          e.source,
          e.status,
          e.notes || '',
        ]);
        styleRow(r, i%2===0?WHITE:GREY);
      });

      ws.addRow([]);
      const tot = ws.addRow(['TOTAL','','','','',fmtNum(totalAmt),'','','']);
      styleRow(tot, YELLOW, true, 10);
    } else {
      const r = ws.addRow(['No overtime entries this month','','','','','','','','']);
      styleRow(r, GREY, false, 9, '888888');
    }
  }

  /* ══════════════════════════════════════════
     SHEET 4 — Daily Details
  ══════════════════════════════════════════ */
  {
    const ws = wb.addWorksheet('Daily Details', { views:[{ showGridLines:false }] });
    ws.columns = [
      {width:12},{width:10},{width:14},{width:12},{width:12},
      {width:12},{width:12},{width:12},{width:12},{width:12},
      {width:12},{width:18},{width:60}
      //{width:30}
    ];

    titleRow(ws, `Daily Attendance — ${u?.name||''} — ${periStr}`, 13, NAVY, 12);
    ws.addRow([]);

    const hdrs = [
      'Date','Day','Status',
      'Check In','Check Out','Late','Early Lv','Transit',
      'OT In','OT Out','Mode','Branch','Notes'
    ];
    headerRow(ws, hdrs, NAVY);
    ws.autoFilter = { from:{row:3,column:1}, to:{row:3,column:13} };

    const sorted = [...(days||[])].sort((a,b) => a.date.localeCompare(b.date));
    sorted.forEach(d => {
      const bg = DAY_FILL[d.decisionType] || WHITE;

      const transitStr = d.transits?.length
        ? d.transits.map(t => `${t.fromBranchName||'?'}(${t.deductionMinutes}m)`).join(', ')
        : '';

      const notesStr = [
        ...(d.adminNotes||[]),
        d.adminOverride ? `Override:${d.adminOverride.decision}` : null,
      ].filter(Boolean).join(' | ');

      const branchStr = (d.branchesVisited||[]).map(b=>b.name).join(', ');

      const r = ws.addRow([
        d.date,
        (d.weekday||'').slice(0,3),
        DAY_LBL[d.decisionType]||d.dayStatus||'',
        fmtTime(d.firstCheckInTime),
        fmtTime(d.lastCheckOutTime),
        d.totalLateMinutes             ? fmtMin(d.totalLateMinutes)             : '',
        d.totalEarlyLeaveMinutes       ? fmtMin(d.totalEarlyLeaveMinutes)       : '',
        d.totalTransitDeductionMinutes ? fmtMin(d.totalTransitDeductionMinutes) : '',
        d.earlyArrivalMinutes          ? fmtMin(d.earlyArrivalMinutes)          : '',
        d.lateDepartureMinutes         ? fmtMin(d.lateDepartureMinutes)         : '',
        d.workMode==='REMOTE' ? 'Remote' : 'Onsite',
        branchStr,
        notesStr,
      ]);

      r.height = 16;
      r.eachCell({ includeEmpty:true }, cell => {
        cell.fill      = fill(bg);
        cell.font      = { size:8.5 };
        cell.alignment = center();
        cell.border    = hairBorder();
      });
      // Notes left-aligned
      r.getCell(13).alignment = { horizontal:'left', vertical:'middle' };
    });

    // Totals row
    ws.addRow([]);
    const tot = ws.addRow([
      'TOTAL','','',
      '','',
      fmtMin(t.totalLateMinutes),
      fmtMin(t.totalEarlyLeaveMinutes),
      fmtMin(t.totalTransitDeductionMinutes),
      '','','','',''
    ]);
    styleRow(tot, NAVY, true, 9, 'FFFFFF');
  }

  await wb.xlsx.writeFile(outputPath);
}

module.exports = generateUserExcel;