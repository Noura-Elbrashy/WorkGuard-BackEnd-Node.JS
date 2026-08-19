// excel/shared/formatters.js

function fmtNum(value, decimals = 2) {
  if (value == null) {
    return '';
  }

  const number = Number(value);

  if (Number.isNaN(number)) {
    return '';
  }

  return Number(number.toFixed(decimals));
}

function fmtMin(minutes) {
  if (!minutes) {
    return '';
  }

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  return `${hours}h ${mins}m`;
}

function fmtDateTime(value, timezone = 'UTC') {
  if (!value) {
    return '';
  }

  try {
    return new Date(value).toLocaleString('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function fmtDate(value, timezone = 'UTC') {
  if (!value) {
    return '';
  }

  try {
    return new Date(value).toLocaleDateString('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '';
  }
}

function fmtTime(value, timezone = 'UTC') {
  if (!value) {
    return '';
  }

  try {
    const time = new Date(value).toLocaleTimeString('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
    });

    return `${time} (${timezone})`;
  } catch {
    return '';
  }
}

function fmtPolicyRate(value) {
  if (value == null) {
    return '';
  }

  return `${(Number(value) * 100).toFixed(0)}% / hr`;
}

function periodLabel(reportData) {
  const period = reportData?.period || {};

  const months = [
    '',
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  if (!period.month) {
    return String(period.year || '');
  }

  return `${months[period.month]} ${period.year}`;
}


// function fmtMoney(value) {
//   if (value == null || Number.isNaN(Number(value))) return '0.00';
//   return Number(value).toFixed(2);
// }

module.exports = {
  fmtNum,
  fmtMin,
  fmtDate,
  fmtTime,
  fmtDateTime,
  fmtPolicyRate,
  periodLabel,
  // fmtMoney,
};