// services/cacheKeys.js
// ════════════════════════════════════════════════════════════════
//  Cache Key Builders — كل الـ keys في مكان واحد
//  عشان لو غيرنا format نغيره هنا بس
// ════════════════════════════════════════════════════════════════



// ── Attendance Summary (الجدول الكبير) ───────────────────────────
// key per: adminId + كل query params
function attSummary (adminId, query = {}) {
  const {
    page        = 1,
    limit       = 10,
    branchId    = '',
    name        = '',
    decisionType = '',
    invalidated = '',
    from        = '',
    to          = '',
  } = query;

  return [
    'att:summary',
    adminId,
    branchId,
    decisionType,
    invalidated,
    from,
    to,
    name,
    `p${page}`,
    `l${limit}`,
  ].join(':');
}

// pattern لمسح كل كيز admin معين (بعد أي write)
function attSummaryPattern (adminId) {
  return `att:summary:${adminId}:*`;
}

// ── Attendance By User (profile الموظف) ──────────────────────────
function attByUser (userId, query = {}) {
  const {
    page        = 1,
    limit       = 20,
    decisionType = '',
    from        = '',
    to          = '',
  } = query;

  return [
    'att:byuser',
    userId,
    decisionType,
    from,
    to,
    `p${page}`,
    `l${limit}`,
  ].join(':');
}

function attByUserPattern (userId) {
  return `att:byuser:${userId}:*`;
}

// ── Day Details (modal) ───────────────────────────────────────────
function attDayDetails (userId, date) {
  return `att:day:${userId}:${date}`;
}

module.exports = {
  attSummary,
  attSummaryPattern,
  attByUser,
  attByUserPattern,
  attDayDetails,
};