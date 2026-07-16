//middleware/locale.js
//notifications
const { isSupportedLocale, DEFAULT_LOCALE } = require('../services/notifications/locales');

/**
 * Resolves the locale to render notifications in, in priority order:
 * 1. ?locale= query param (explicit override, e.g. a language switcher)
 * 2. req.user.language / req.user.locale (user's saved preference)
 * 3. Accept-Language header
 * 4. default locale ('en')
 */
module.exports = function resolveLocale(req, res, next) {
  const fromQuery  = req.query.locale;
  const fromUser   = req.user?.language || req.user?.locale;
  const fromHeader = req.headers['accept-language']?.split(',')[0]?.split('-')[0];

  const candidate = fromQuery || fromUser || fromHeader;
  req.locale = isSupportedLocale(candidate) ? candidate : DEFAULT_LOCALE;

  next();
};
