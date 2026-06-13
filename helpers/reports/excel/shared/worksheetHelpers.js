// excel/shared/worksheetHelpers.js

function addEmptyRow(worksheet, count = 1) {
  for (let i = 0; i < count; i += 1) {
    worksheet.addRow([]);
  }
}

function applyAutoFilter(
  worksheet,
  row,
  columnCount
) {
  worksheet.autoFilter = {
    from: {
      row,
      column: 1,
    },
    to: {
      row,
      column: columnCount,
    },
  };
}

function setColumns(
  worksheet,
  columns = []
) {
  worksheet.columns = columns;
}

function mergeAcross(
  worksheet,
  row,
  startColumn,
  endColumn
) {
  worksheet.mergeCells(
    row,
    startColumn,
    row,
    endColumn
  );
}

function createSheet(
  workbook,
  name
) {
  return workbook.addWorksheet(name, {
    views: [
      {
        showGridLines: false,
      },
    ],
  });
}

module.exports = {
  addEmptyRow,
  applyAutoFilter,
  setColumns,
  mergeAcross,
  createSheet,
};