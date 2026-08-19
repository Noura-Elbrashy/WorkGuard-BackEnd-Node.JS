// excel/shared/constants.js

const NAVY = '1F3864';
const BLUE = '2F75B6';
const GREEN = 'E2EFDA';
const RED = 'FCE4D6';
const YELLOW = 'FFF2CC';
const GREY = 'F2F7FC';
const WHITE = 'FFFFFF';
const LBLUE = 'D6E4F7';

const DAY_FILL = {
  WORKING_DAY: 'E2EFDA',
  ABSENT_NO_PERMISSION: 'FCE4D6',
  LEAVE_PAID: 'D9EAD3',
  LEAVE_UNPAID: 'FFDDC1',
  NON_WORKING_DAY: 'EFEFEF',
  NO_DATA: 'F8F8F8',
  NOT_EMPLOYED: 'E7E6E6',
  PRE_WORKGUARD: 'F2F2F2',
};

const DAY_LBL = {
  WORKING_DAY: 'Working Day',
  ABSENT_NO_PERMISSION: 'Absent',
  LEAVE_PAID: 'Paid Leave',
  LEAVE_UNPAID: 'Unpaid Leave',
  NON_WORKING_DAY: 'Non-Working',
  NO_DATA: 'No Data',
  NOT_EMPLOYED: 'Not Employed Yet',
  PRE_WORKGUARD: 'Before WorkGuard Tracking',
};

const PAYROLL_FILL = {
  approved: GREEN,
  draft: YELLOW,
  not_generated: RED,
};

const PAYROLL_LBL = {
  approved: 'Approved ✓',
  draft: 'Draft ⏳',
  not_generated: 'Not Generated ✗',
};

const OT_TYPE_LBL = {
  BEFORE_SHIFT: 'Before Shift',
  AFTER_SHIFT_DAY: 'After Shift (Day)',
  AFTER_SHIFT_NIGHT: 'After Shift (Night)',
  WEEKLY_OFF: 'Weekly Off',
  HOLIDAY: 'Holiday',
  EXCEPTIONAL: 'Exceptional',
};

const LEAVE_LBL = {
  annual: 'Annual',
  sick: 'Sick',
  unpaid: 'Unpaid',
};

module.exports = {
  NAVY,
  BLUE,
  GREEN,
  RED,
  YELLOW,
  GREY,
  WHITE,
  LBLUE,

  DAY_FILL,
  DAY_LBL,

  PAYROLL_FILL,
  PAYROLL_LBL,

  OT_TYPE_LBL,
  LEAVE_LBL,
};