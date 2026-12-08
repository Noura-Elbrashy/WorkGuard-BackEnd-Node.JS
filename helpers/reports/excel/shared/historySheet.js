const { NAVY, WHITE, GREY } = require('./constants');
const { fill, hairBorder, thinBorder } = require('./styles');
const { titleRow } = require('./sections');
const { fmtDateTime } = require('./formatters');
const { createSheet } = require('./worksheetHelpers');
const { FIELD_LABELS, SOURCE_LABELS, describeChange } =
  require('../../../history/historyPresenter');

const ENTITY_LABEL = { user: 'Employee', department: 'Department' };

/**
 * يبني شيت Change History. بيرجّع null لو مفيش صفوف (إلا لو allowEmpty).
 * @param {object[]} rows  بعد attachNames (+ attachEntityNames لو showEntity)
 */
function buildHistorySheet(wb, rows, {
  tz = 'UTC', title = 'Change History', sheetName = 'Change History',
  showEntity = false, truncated = false, generatedBy = null, allowEmpty = false,subject = null,
} = {}) {
  if (!rows?.length && !allowEmpty) return null;

  const ws = createSheet(wb, sheetName);

  const cols = [
    { width: 6 }, { width: 24 },
    ...(showEntity ? [{ width: 30 }] : []),
    { width: 24 }, { width: 36 }, { width: 36 }, { width: 24 }, { width: 14 },
  ];
  ws.columns = cols;
  const COL = cols.length;

  titleRow(ws, title, COL, NAVY, 13);

    if (subject?.name) {
    const sNum = ws.rowCount + 1;
    ws.mergeCells(sNum, 1, sNum, COL);
    const sc = ws.getCell(sNum, 1);
    sc.value = `${subject.label}: ${subject.name}`;
    sc.font = { bold: true, size: 11, name: 'Arial', color: { argb: 'FF1F3864' } };
    sc.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(sNum).height = 20;
  }
  
  const metaNum = ws.rowCount + 1;
  ws.mergeCells(metaNum, 1, metaNum, COL);
  const mc = ws.getCell(metaNum, 1);
  mc.value = `Timezone: ${tz}  ·  Generated: ${fmtDateTime(new Date(), tz)}` +
             (generatedBy ? `  ·  By: ${generatedBy}` : '');
  mc.font = { italic: true, size: 9, name: 'Arial', color: { argb: 'FF555555' } };
  mc.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.addRow([]);

  const headers = [
    '#', 'Date & Time',
    ...(showEntity ? ['Employee / Department'] : []),
    'Field', 'Old Value', 'New Value', 'Changed By', 'Source',
  ];
  const hdr = ws.addRow(headers);
  hdr.height = 20;
  hdr.eachCell({ includeEmpty: true }, (c) => {
    c.fill = fill(NAVY);
    c.font = { bold: true, size: 9, name: 'Arial', color: { argb: 'FFFFFFFF' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = thinBorder();
  });
  const headerRowNum = hdr.number;

  if (!rows?.length) {
    const er = ws.addRow(['No changes recorded for the selected filters.']);
    ws.mergeCells(er.number, 1, er.number, COL);
    er.getCell(1).font = { italic: true, size: 9, name: 'Arial', color: { argb: 'FF888888' } };
    er.getCell(1).alignment = { horizontal: 'center' };
    return ws;
  }

  rows.forEach((r, i) => {
    const { oldText, newText } = describeChange(r);
    const entity = showEntity
      ? `${ENTITY_LABEL[r.entityType] || r.entityType}: ${r.entityName || '(deleted)'}`
      : null;

    const row = ws.addRow([
      i + 1,
      fmtDateTime(r.createdAt, tz),
      ...(showEntity ? [entity] : []),
      FIELD_LABELS[r.field] || r.field,
      oldText, newText,
      r.changedByName || '—',
      SOURCE_LABELS[r.source] || r.source,
    ]);

    const bg = i % 2 === 0 ? WHITE : GREY;
    row.eachCell({ includeEmpty: true }, (c) => {
      c.fill = fill(bg);
      c.font = { size: 9, name: 'Arial' };
      c.border = hairBorder();
      c.alignment = { vertical: 'middle', wrapText: true, horizontal: 'left', indent: 1 };
    });
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  if (truncated) {
    ws.addRow([]);
    const tr = ws.addRow([`⚠ Output limited to the most recent ${rows.length} changes. Narrow the filters (field / date range) to see older records.`]);
    ws.mergeCells(tr.number, 1, tr.number, COL);
    tr.getCell(1).font = { italic: true, bold: true, size: 9, name: 'Arial', color: { argb: 'FFB91C1C' } };
  }

  ws.views = [{ state: 'frozen', ySplit: headerRowNum }];
  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum, column: COL } };
  return ws;
}

module.exports = buildHistorySheet;