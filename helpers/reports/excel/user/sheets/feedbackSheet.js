// excel/user/sheets/feedbackSheet.js

const {
  NAVY,
  RED,
  GREY,
  LBLUE,
} = require('../../shared/constants');

const {
  styleRow,
} = require('../../shared/styles');

const {
  titleRow,
  sectionRow,
  headerRow,
  kvRow,
} = require('../../shared/sections');

const {
  fmtNum,
  fmtDateTime,
} = require('../../shared/formatters');

const {
  createSheet,
} = require('../../shared/worksheetHelpers');

function buildFeedbackSheet(wb, reportData) {
  const ws = createSheet(wb, 'Feedback');

  ws.columns = [
    { width: 12 },
    { width: 80 },
    { width: 16 },
    { width: 20 },
    { width: 10 },
  ];

  const {
    feedback,
    timezone,
    userBasic,
  } = reportData;

  const TZ = timezone || 'UTC';

  titleRow(
    ws,
    `Employee Feedback — ${userBasic?.name || ''}`,
    5,
    NAVY,
    12
  );

  ws.addRow([]);

  if (feedback) {
    sectionRow(
      ws,
      '📋 Feedback Summary',
      5,
      NAVY
    );

    kvRow(
      ws,
      'Total Entries',
      fmtNum(feedback.total, 0),

      'Warnings',
      fmtNum(feedback.warnings, 0),

      GREY
    );

    kvRow(
      ws,
      'Notes',
      fmtNum(feedback.notes, 0),
      '',
      ''
    );

    ws.addRow([]);
  }

  sectionRow(
    ws,
    '📝 Feedback Entries',
    5,
    NAVY
  );

  headerRow(
    ws,
    [
      'Type',
      'Message',
      'Visible To Employee',
      'Created At',
      'Edited',
    ]
  );

  const entries = feedback?.entries || [];

  if (entries.length) {
    entries.forEach(entry => {
      const bg =
        entry.isWarning
          ? RED
          : LBLUE;

      const row = ws.addRow([
        entry.isWarning
          ? '⚠️ Warning'
          : '📝 Note',

        entry.message || '',

        entry.visibleToEmployee
          ? 'Yes'
          : 'No',

        fmtDateTime(entry.createdAt, TZ),

        entry.isEdited
          ? `Yes (${fmtDateTime(entry.editedAt, TZ)})`
          : 'No',
      ]);

      row.height = 18;

      row.getCell(2).alignment = {
        horizontal: 'left',
        vertical: 'middle',
        wrapText: true,
      };

      styleRow(row, bg);
    });
  } else {
    const row = ws.addRow([
      'No feedback entries',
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
}

module.exports = buildFeedbackSheet;