// excel/user/sheets/advancesSheet.js
//
// شيت "Advances" في تقرير الموظف:
//   - المخصوم في الفترة (من الـ run المحفوظ = مصدر الحقيقة لما اتخصم فعلًا)
//   - الرصيد المتبقي (لحظة التصدير)
//   - كل سلفة بتفاصيلها وجدول أقساطها (المستحق / المخصوم / المرحَّل)

const {
  NAVY, BLUE, WHITE, GREY, GREEN, RED,
} = require('../../shared/constants');

const { fill, hairBorder, styleRow } = require('../../shared/styles');

const { titleRow, sectionRow, headerRow } = require('../../shared/sections');

const { fmtNum, fmtDateTime, periodLabel } = require('../../shared/formatters');

const { createSheet } = require('../../shared/worksheetHelpers');

const ADVANCE_STATUS = {
  requested: 'Requested (pending review)',
  approved:  'Approved (not disbursed yet)',
  disbursed: 'Disbursed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected:  'Rejected',
};

const INSTALLMENT_STATUS = {
  scheduled: 'Scheduled',
  deducted:  'Deducted',
  cancelled: 'Cancelled',
};

const SETTLEMENT = {
  written_off:      'Written off',
  repaid_cash:      'Repaid in cash',
  final_settlement: 'Final settlement',
};

const COL = 5;

function infoRow(ws, label, value, bg) {
  const row = ws.addRow([label, value ?? '—']);
  ws.mergeCells(row.number, 2, row.number, COL);
  styleRow(row, bg);
  row.getCell(1).font = { bold: true, size: 9, name: 'Arial' };
  row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 };
  return row;
}

module.exports = function buildAdvancesSheet(wb, reportData) {
  const ws = createSheet(wb, 'Advances');

  ws.columns = [
    { width: 28 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 24 },
  ];

  const TZ      = reportData.timezone || 'UTC';
  const pr      = reportData.payrollRun;
  const records = reportData.salaryAdvances?.items || [];
  const outstanding = reportData.salaryAdvances?.outstandingTotal ?? 0;

  titleRow(ws, `Salary Advances — ${periodLabel(reportData)}`, COL, NAVY, 13);
  ws.addRow([]);

  /* ── Summary ── */
  sectionRow(ws, '💸 Summary', COL, NAVY);

  infoRow(
    ws,
    'Deducted This Period',
    pr ? fmtNum(pr.advances?.total ?? 0) : 'No payroll generated',
    WHITE
  );
  infoRow(ws, 'Outstanding Balance (as of export)', fmtNum(outstanding), GREY);

  // ملاحظة: الرصيد لحظي مش تاريخي
  const noteRow = ws.addRow([
    'ℹ️ "Deducted This Period" comes from the stored payroll. "Outstanding Balance" is the remaining scheduled amount of disbursed advances at export time, regardless of the report period.',
  ]);
  ws.mergeCells(noteRow.number, 1, noteRow.number, COL);
  noteRow.height = 30;
  noteRow.getCell(1).font = { italic: true, size: 8.5, color: { argb: 'FF555555' }, name: 'Arial' };
  noteRow.getCell(1).fill = fill('EEF4FB');
  noteRow.getCell(1).border = hairBorder();
  noteRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 };

  ws.addRow([]);

  /* ── Records ── */
  if (!records.length) {
    const empty = ws.addRow(['No salary advances for this employee in this period.']);
    ws.mergeCells(empty.number, 1, empty.number, COL);
    empty.getCell(1).font = { italic: true, size: 9, color: { argb: 'FF888888' }, name: 'Arial' };
    return;
  }

  records.forEach((a) => {
    sectionRow(
      ws,
      `Advance ${fmtNum(a.amount)} — ${ADVANCE_STATUS[a.status] || a.status}`,
      COL,
      BLUE
    );

    infoRow(ws, 'Reason', a.reason || '—', WHITE);
    infoRow(ws, 'Approved At', a.approvedAt ? fmtDateTime(a.approvedAt, TZ) : '—', GREY);
    infoRow(
      ws,
      'Disbursed At',
      a.disbursedAt
        ? `${fmtDateTime(a.disbursedAt, TZ)}${a.disbursedBy ? ` — ${a.disbursedBy}` : ''}`
        : '—',
      WHITE
    );
    infoRow(ws, 'Installments', `${a.installmentsCount ?? '—'}`, GREY);
    infoRow(ws, 'Deducted So Far', fmtNum(a.deductedAmount), WHITE);
    infoRow(ws, 'Remaining', fmtNum(a.remainingAmount), GREY);

    if (a.thisPeriod) {
      infoRow(
        ws,
        'This Period',
        `Due ${fmtNum(a.thisPeriod.amount)} · Deducted ${fmtNum(a.thisPeriod.deductedAmount)}` +
          (a.thisPeriod.carriedAmount > 0 ? ` · Carried over ${fmtNum(a.thisPeriod.carriedAmount)}` : ''),
        WHITE
      );
    }

    if (a.cancellation) {
      infoRow(ws, 'Cancellation Reason', a.cancellation.reason || '—', WHITE);
      infoRow(
        ws,
        'Settlement',
        `${SETTLEMENT[a.cancellation.settlementMethod] || '—'} — remaining ${fmtNum(a.cancellation.remainingAmount ?? 0)}`,
        GREY
      );
    }

    headerRow(ws, ['Period', 'Due', 'Deducted', 'Carried Over', 'Status']);

    (a.installments || []).forEach((i, idx) => {
      const row = ws.addRow([
        `${String(i.month).padStart(2, '0')}/${i.year}`,
        fmtNum(i.amount),
        fmtNum(i.deductedAmount ?? 0),
        fmtNum(i.carriedAmount ?? 0),
        INSTALLMENT_STATUS[i.status] || i.status,
      ]);

      const bg =
        i.status === 'deducted' ? GREEN :
        i.status === 'cancelled' ? RED :
        idx % 2 === 0 ? WHITE : GREY;

      styleRow(row, bg);

      // الفترة الحالية للتقرير: نبرزها
      if (a.thisPeriod && i.year === a.thisPeriod.year && i.month === a.thisPeriod.month) {
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.font = { bold: true, size: 9, name: 'Arial' };
        });
      }
    });

    ws.addRow([]);
  });
};