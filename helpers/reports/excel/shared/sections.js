// excel/shared/sections.js

const {
  fill,
  border,
  hairBorder,
  center,
} = require('./styles');

const {
  NAVY,
  WHITE,
} = require('./constants');

function titleRow(
  worksheet,
  text,
  colCount,
  bgHex = NAVY,
  size = 13
) {
  worksheet.mergeCells(1, 1, 1, colCount);

  const cell = worksheet.getCell('A1');

  cell.value = text;

  cell.fill = fill(bgHex);

  cell.font = {
    bold: true,
    size,
    color: {
      argb: 'FFFFFFFF',
    },
  };

  cell.alignment = center();

  worksheet.getRow(1).height = 30;
}

function sectionRow(
  worksheet,
  text,
  colCount,
  bgHex = NAVY
) {
  const rowNumber = worksheet.rowCount + 1;

  worksheet.mergeCells(
    rowNumber,
    1,
    rowNumber,
    colCount
  );

  const cell = worksheet.getCell(rowNumber, 1);

  cell.value = text;

  cell.fill = fill(bgHex);

  cell.font = {
    bold: true,
    size: 10,
    color: {
      argb: 'FFFFFFFF',
    },
  };

  cell.alignment = {
    horizontal: 'left',
    vertical: 'middle',
    indent: 1,
  };

  worksheet.getRow(rowNumber).height = 20;

  return rowNumber + 1;
}

function headerRow(
  worksheet,
  values,
  bgHex = NAVY
) {
  const row = worksheet.addRow(values);

  row.height = 20;

  row.eachCell({ includeEmpty: true }, cell => {
    cell.fill = fill(bgHex);

    cell.font = {
      bold: true,
      size: 9,
      color: {
        argb: 'FFFFFFFF',
      },
    };

    cell.alignment = center();

    cell.border = border();
  });

  return row;
}

function kvRow(
  worksheet,
  label1,
  value1,
  label2,
  value2,
  bgHex = WHITE
) {
  const row = worksheet.addRow([
    label1,
    value1,
    '',
    label2,
    value2,
  ]);

  row.height = 17;

  [1, 4].forEach(column => {
    const cell = row.getCell(column);

    cell.font = {
      bold: true,
      size: 9,
    };

    cell.fill = fill(bgHex);

    cell.border = hairBorder();

    cell.alignment = {
      horizontal: 'left',
      vertical: 'middle',
      indent: 1,
    };
  });

  [2, 5].forEach(column => {
    const cell = row.getCell(column);

    cell.font = {
      size: 9,
    };

    cell.fill = fill(bgHex);

    cell.border = hairBorder();

    cell.alignment = center();
  });

  return row;
}

module.exports = {
  titleRow,
  sectionRow,
  headerRow,
  kvRow,
};