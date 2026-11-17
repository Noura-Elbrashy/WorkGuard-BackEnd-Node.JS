// helpers/billingCategory.js
const { isWorkforceMember } = require('../workforce');

/**
 * VIEW_CONTROL → null (مش بيدخل أي حد)
 * admin        → 'admins'
 * staff        → 'employees'
 */
function getBillingResource({ role, workforceParticipation }) {
  if (!isWorkforceMember({ workforceParticipation })) return null;
  return role === 'admin' ? 'admins' : 'employees';
}

module.exports = { getBillingResource };