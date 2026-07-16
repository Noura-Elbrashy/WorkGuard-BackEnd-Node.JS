//helpers/formatDateWithTZ.js
/**
 * Formats a date using the provided IANA timezone.
 * Returns format like: 13 Jul 2026
 */
function formatDateWithTZ(date, timezone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

module.exports = {formatDateWithTZ}