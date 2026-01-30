async function applyAdminOverrideEffects(summary, decision) {
  if (decision !== 'count_as_working') return;

  const previousDecision = summary.decisionType;

  if (
    previousDecision !== 'LEAVE_PAID' &&
    previousDecision !== 'LEAVE_UNPAID'
  ) {
    return;
  }

  const year = summary.date.getFullYear();

  const leave = await Leave.findOne({
    user: summary.user,
    status: 'approved',
    startDate: { $lte: summary.date },
    endDate: { $gte: summary.date }
  });

  if (!leave) return;

  const inc = {};

  if (leave.leaveType === 'annual') {
    inc['annual.usedPaid'] = -1;
  }

  if (leave.leaveType === 'sick') {
    inc['sick.usedPaid'] = -1;
  }

  if (previousDecision === 'LEAVE_UNPAID') {
    inc['unpaid.unpaidLeaveDays'] = -1;
  }

  if (Object.keys(inc).length === 0) return;

  await UserLeaveYear.updateOne(
    { user: summary.user, year },
    { $inc: inc }
  );
}

module.exports = { applyAdminOverrideEffects };
