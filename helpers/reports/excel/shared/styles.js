// excel/shared/styles.js

// function fill(hex) {
//   return {
//     type: 'pattern',
//     pattern: 'solid',
//     fgColor: {
//       argb: `FF${hex}`,
//     },
//   };
// }


function fill(hex) {
  const clean = String(hex).replace(/^#/, '').toUpperCase();
  const rgb = clean.length === 8 ? clean.slice(2) : clean;   // يشيل أي FF زيادة
  return { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${rgb}` } };
}

function border() {
  const style = { style: 'thin' };

  return {
    top: style,
    bottom: style,
    left: style,
    right: style,
  };
}
function thinBorder () {
  const s = { style: 'thin' };
  return { top: s, bottom: s, left: s, right: s };
};
function hairBorder() {
  const style = { style: 'hair' };

  return {
    top: style,
    bottom: style,
    left: style,
    right: style,
  };
}

function center() {
  return {
    horizontal: 'center',
    vertical: 'middle',
  };
}

function styleRow(
  row,
  bgHex,
  bold = false,
  size = 9,
  fgHex = '000000'
) {
  row.height = bold ? 22 : 17;

  row.eachCell({ includeEmpty: true }, cell => {
    cell.fill = fill(bgHex);

    cell.font = {
      bold,
      size,
      color: {
        argb: `FF${fgHex}`,
      },
    };

    cell.alignment = center();

    cell.border = hairBorder();
  });
}

module.exports = {
  fill,
  border,
  hairBorder,
  thinBorder,
  center,
  styleRow,
};