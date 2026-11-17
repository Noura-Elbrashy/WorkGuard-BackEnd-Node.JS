// helpers/getUserHolidaysMap.js
const getHolidaysMap = require('./getHolidaysMap');

/**
 * Single-branch user  → exactly the same as getHolidaysMap (no behavior change).
 * Multi-branch user   → union of holidays across ALL of the user's branches
 *                       (+ the selected branch), matching the recalculate rule
 *                       for "did not attend": any branch holiday counts.
 */
module.exports = async function getUserHolidaysMap({
  startDate,
  endDate,
  branchId,
  userId,
  tenantId,
  timezone,
  userBranches = [],
}) {
  const userBranchIds = (userBranches || []).map(String);

  // Single-branch (or unknown) → original behavior
  if (userBranchIds.length <= 1) {
    return getHolidaysMap({ startDate, endDate, branchId, userId, tenantId, timezone });
  }

  const ids = [...new Set([...(branchId ? [String(branchId)] : []), ...userBranchIds])];

  const maps = await Promise.all(
    ids.map(b =>
      getHolidaysMap({ startDate, endDate, branchId: b, userId, tenantId, timezone })
    )
  );

  const union = new Map();
  for (const m of maps) {
    for (const [iso, holiday] of m) {
      if (!union.has(iso)) union.set(iso, holiday);
    }
  }
  return union;
};