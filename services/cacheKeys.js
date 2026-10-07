

// services/cacheKeys.js
// ✅ tenantId جزء من كل key — شركتين مختلفتين مش بيشتركوش في نفس الـ cache

// ── Attendance Summary ────────────────────────────────────────────
function attSummary(adminId, query = {}, tenantId = '') {
  const {
    page         = 1,  limit       = 10,
    branchId     = '',  name        = '',
    decisionType = '',  invalidated = '',
    from         = '',  to          = '',
  } = query;

  return ['att:summary', tenantId, adminId, branchId, decisionType, invalidated, from, to, name, `p${page}`, `l${limit}`].join(':');
}

function attSummaryPattern(adminId, tenantId = '') {
  return `att:summary:${tenantId}:${adminId}:*`;
}

// ── Attendance By User ────────────────────────────────────────────
function attByUser(userId, query = {}, tenantId = '') {
  const {
    page         = 1,  limit       = 20,
    decisionType = '',  from        = '',  to = '',
  } = query;

  return ['att:byuser', tenantId, userId, decisionType, from, to, `p${page}`, `l${limit}`].join(':');
}

function attByUserPattern(userId, tenantId = '') {
  return `att:byuser:${tenantId}:${userId}:*`;
}

// ── Day Details ───────────────────────────────────────────────────
function attDayDetails(userId, date, tenantId = '') {
  return `att:day:${tenantId}:${userId}:${date}`;
}


function docsSSO(token) {
  return `docs:sso:${token}`;
}

function webauthnRegistrationChallenge(tenantId, deviceId) {
  return `webauthn:registration:${tenantId}:${deviceId}`;
}

function webauthnAuthenticationChallenge(tenantId, deviceId) {
  return `webauthn:authentication:${tenantId}:${deviceId}`;
}

function webauthnAuthenticationSession(tenantId, userId) {
  return `webauthn:session:${tenantId}:${userId}`;
}

module.exports = {
  attSummary,
  attSummaryPattern,
  attByUser,
  attByUserPattern,
  attDayDetails,
  docsSSO,
  webauthnRegistrationChallenge,
webauthnAuthenticationChallenge,
webauthnAuthenticationSession
};