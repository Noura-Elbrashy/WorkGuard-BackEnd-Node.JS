// helpers/workforce.js
const WORKFORCE_PARTICIPATION = {
  INCLUDED:     'INCLUDED',
  VIEW_CONTROL: 'VIEW_CONTROL',
};

// ✅ query fragment — يستبعد VIEW_CONTROL فقط، يستوعب undefined كـ INCLUDED (backward compatible)
const workforceFilter = () => ({
  workforceParticipation: { $ne: WORKFORCE_PARTICIPATION.VIEW_CONTROL },
});

const isWorkforceMember = (user) =>
  user?.workforceParticipation !== WORKFORCE_PARTICIPATION.VIEW_CONTROL;

module.exports = { WORKFORCE_PARTICIPATION, workforceFilter, isWorkforceMember };