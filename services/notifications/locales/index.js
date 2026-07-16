//services/notifications/locales/index.js
const en = require('./en');
const ar = require('./ar');

// ── To add a new language ────────────────────────────────────────
// 1. Create ./fr.js (or whatever) exporting the same keys as en.js
// 2. Register it below.
// That's it — no other file in the app needs to change.
const REGISTRY = { en, ar };

const DEFAULT_LOCALE = 'en';
const SUPPORTED_LOCALES = Object.keys(REGISTRY);

function isSupportedLocale(locale) {
  return SUPPORTED_LOCALES.includes(locale);
}

function resolveLocale(locale) {
  return isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
}

/**
 * Render a notification's title/message for a given type + params + locale.
 * Falls back to GENERIC (and then to the default locale) if the type or
 * locale is unknown, so a bad/legacy `type` never crashes notification creation.
 */
function renderNotification(type, params = {}, locale = DEFAULT_LOCALE) {
  const templates = REGISTRY[resolveLocale(locale)];
  const build = templates[type] || templates.GENERIC;

  try {
    return build(params || {});
  } catch (err) {
    return templates.GENERIC({ text: params?.text });
  }
}

module.exports = {
  renderNotification,
  resolveLocale,
  isSupportedLocale,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
};
