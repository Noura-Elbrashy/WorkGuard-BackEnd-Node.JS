// //helpers/tenantJobScheduling.js
// /**
//  * Tenant-aware job scheduling.
//  *
//  * IMPORTANT:
//  * - null preference = legacy Production behavior.
//  * - custom preference = interpreted in Tenant timezone.
//  *
//  * Legacy schedules are intentionally UTC to preserve
//  * existing Production behavior for tenants that did not customize.
//  */

// const LEGACY_DEFAULTS = {
//   dailyAttendanceSummary: Number(
//     process.env.LEGACY_ATTENDANCE_SUMMARY_HOUR_UTC ?? 3
//   ),

//   autoPayroll: Number(
//     process.env.LEGACY_AUTO_PAYROLL_HOUR_UTC ?? 6
//   ),

//   yearlyLeaveReset: Number(
//     process.env.LEGACY_YEARLY_LEAVE_RESET_HOUR_UTC ?? 0
//   ),
// };

// function isValidHour(hour) {
//   return Number.isInteger(hour) && hour >= 0 && hour <= 23;
// }

// /**
//  * Returns the effective schedule for a tenant.
//  *
//  * customized:
//  *   true  -> hour is interpreted in tenant timezone
//  *   false -> hour is interpreted as UTC legacy schedule
//  */
// function getTenantJobSchedule(tenant, jobKey) {
//   const customHour =
//     tenant?.jobSchedulePreferences?.[jobKey]?.hour;

//   if (isValidHour(customHour)) {
//     return {
//       customized: true,
//       hour: customHour,
//       timezoneMode: 'tenant',
//     };
//   }

//   const legacyHour = LEGACY_DEFAULTS[jobKey];

//   if (!isValidHour(legacyHour)) {
//     throw new Error(
//       `Invalid legacy schedule hour for job "${jobKey}"`
//     );
//   }

//   return {
//     customized: false,
//     hour: legacyHour,
//     timezoneMode: 'utc',
//   };
// }

// function getHourInTimezone(date, timezone) {
//   const parts = new Intl.DateTimeFormat('en-US', {
//     timeZone: timezone,
//     hour: '2-digit',
//     hour12: false,
//   }).formatToParts(date);

//   const hourPart = parts.find(
//     (part) => part.type === 'hour'
//   );

//   const hour = Number(hourPart?.value);

//   // Some Intl implementations can represent midnight as 24.
//   return hour === 24 ? 0 : hour;
// }

// function isJobDueNow({
//   tenant,
//   jobKey,
//   timezone,
//   now = new Date(),
// }) {
//   const schedule = getTenantJobSchedule(
//     tenant,
//     jobKey
//   );

//   // Customized Tenant:
//   // configured hour is LOCAL tenant time.
//   if (schedule.customized) {
//     if (!timezone) {
//       throw new Error(
//         `Timezone is required for customized job "${jobKey}"`
//       );
//     }

//     return (
//       getHourInTimezone(now, timezone) === schedule.hour
//     );
//   }

//   // Legacy Tenant:
//   // preserve the exact original UTC trigger behavior.
//   return now.getUTCHours() === schedule.hour;
// }

// function isCustomized(tenant, jobKey) {
//   return getTenantJobSchedule(
//     tenant,
//     jobKey
//   ).customized;
// }

// module.exports = {
//   getTenantJobSchedule,
//   isJobDueNow,
//   isCustomized,
//   getHourInTimezone,
// };



// helpers/tenantJobScheduling.js

/**
 * Tenant-aware automated job scheduling.
 *
 * Architecture:
 * ---------------------------------------------------------
 * Backend  = Source of Truth for scheduling/business logic.
 * Frontend = Presentation only.
 *
 * IMPORTANT:
 * - null preference = legacy Production behavior.
 * - custom preference = interpreted in Tenant timezone.
 * - legacy preference = interpreted in UTC.
 *
 * Legacy schedules intentionally preserve the original
 * Production UTC behavior.
 */

const LEGACY_DEFAULTS = Object.freeze({
  dailyAttendanceSummary: Number(
    process.env.LEGACY_ATTENDANCE_SUMMARY_HOUR_UTC ?? 3
  ),

  autoPayroll: Number(
    process.env.LEGACY_AUTO_PAYROLL_HOUR_UTC ?? 6
  ),

  yearlyLeaveReset: Number(
    process.env.LEGACY_YEARLY_LEAVE_RESET_HOUR_UTC ?? 0
  ),
});


/* ============================================================
   Job Definitions
============================================================ */

const JOB_DEFINITIONS = Object.freeze({
  dailyAttendanceSummary: {
    frequency: 'daily',
    scheduleType: 'DAILY',

    /**
     * Runs every day.
     *
     * The job itself calculates/recalculates
     * the previous business day.
     */
    processingType: 'PREVIOUS_BUSINESS_DAY',
  },

  autoPayroll: {
    frequency: 'monthly',
    scheduleType: 'MONTHLY_FIRST_DAY',

    /**
     * Runs on the first day of every month
     * and generates payroll for the previous month.
     */
    dayOfMonth: 1,
    processingType: 'PREVIOUS_MONTH',
  },

  yearlyLeaveReset: {
    frequency: 'yearly',
    scheduleType: 'YEARLY_FIRST_DAY',

    /**
     * Runs on January 1st.
     */
    month: 1,
    dayOfMonth: 1,
    processingType: 'CURRENT_YEAR',
  },
});


/* ============================================================
   Validation
============================================================ */

function isValidHour(hour) {
  return (
    Number.isInteger(hour) &&
    hour >= 0 &&
    hour <= 23
  );
}

function assertKnownJob(jobKey) {
  if (!JOB_DEFINITIONS[jobKey]) {
    throw new Error(
      `Unknown automated job "${jobKey}"`
    );
  }
}

function assertValidTimezone(timezone) {
  try {
    Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
    });

    return true;
  } catch {
    throw new Error(
      `Invalid timezone "${timezone}"`
    );
  }
}


/* ============================================================
   Effective Schedule
============================================================ */

/**
 * Returns the effective schedule for a Tenant.
 *
 * customized = true
 *   hour is interpreted in Tenant timezone.
 *
 * customized = false
 *   hour is interpreted as UTC legacy Production schedule.
 */
function getTenantJobSchedule(
  tenant,
  jobKey
) {
  assertKnownJob(jobKey);

  const customHour =
    tenant
      ?.jobSchedulePreferences
      ?.[jobKey]
      ?.hour;

  if (isValidHour(customHour)) {
    return {
      customized: true,
      hour: customHour,
      timezoneMode: 'tenant',
    };
  }

  const legacyHour =
    LEGACY_DEFAULTS[jobKey];

  if (!isValidHour(legacyHour)) {
    throw new Error(
      `Invalid legacy schedule hour for job "${jobKey}"`
    );
  }

  return {
    customized: false,
    hour: legacyHour,
    timezoneMode: 'utc',
  };
}


/* ============================================================
   Timezone Utilities
============================================================ */

function getDatePartsInTimezone(
  date,
  timezone
) {
  assertValidTimezone(timezone);

  const parts =
    new Intl.DateTimeFormat(
      'en-US',
      {
        timeZone: timezone,

        year: 'numeric',
        month: '2-digit',
        day: '2-digit',

        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',

        hourCycle: 'h23',
      }
    ).formatToParts(date);

  const getNumber = (type) =>
    Number(
      parts.find(
        (part) =>
          part.type === type
      )?.value
    );

  return {
    year: getNumber('year'),
    month: getNumber('month'),
    day: getNumber('day'),
    hour: getNumber('hour'),
    minute: getNumber('minute'),
    second: getNumber('second'),
  };
}


function getHourInTimezone(
  date,
  timezone
) {
  return getDatePartsInTimezone(
    date,
    timezone
  ).hour;
}


/* ============================================================
   Zoned Local Time -> UTC
============================================================ */

/**
 * Converts:
 *
 * local calendar date/time + IANA timezone
 *
 * into an actual UTC Date.
 *
 * No external timezone library is required.
 */
function zonedDateTimeToUtc({
  year,
  month,
  day,
  hour,
  minute = 0,
  second = 0,
  timezone,
}) {
  assertValidTimezone(timezone);

  /*
   * Initial approximation:
   * treat local components as UTC.
   */
  const desiredAsUTC =
    Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute,
      second,
      0
    );

  let candidate =
    new Date(desiredAsUTC);

  /*
   * Resolve timezone offset iteratively.
   *
   * Two passes are sufficient for normal IANA timezone
   * offset resolution and DST transitions.
   */
  for (let i = 0; i < 3; i++) {
    const actual =
      getDatePartsInTimezone(
        candidate,
        timezone
      );

    const actualAsUTC =
      Date.UTC(
        actual.year,
        actual.month - 1,
        actual.day,
        actual.hour,
        actual.minute,
        actual.second,
        0
      );

    const difference =
      desiredAsUTC -
      actualAsUTC;

    if (difference === 0) {
      break;
    }

    candidate =
      new Date(
        candidate.getTime() +
        difference
      );
  }

  return candidate;
}


/* ============================================================
   Calendar Helpers
============================================================ */

function addCalendarDays(
  year,
  month,
  day,
  amount
) {
  const date =
    new Date(
      Date.UTC(
        year,
        month - 1,
        day + amount
      )
    );

  return {
    year:
      date.getUTCFullYear(),

    month:
      date.getUTCMonth() + 1,

    day:
      date.getUTCDate(),
  };
}


function getPreviousMonth(
  year,
  month
) {
  if (month === 1) {
    return {
      year: year - 1,
      month: 12,
    };
  }

  return {
    year,
    month: month - 1,
  };
}


function pad2(value) {
  return String(value).padStart(
    2,
    '0'
  );
}


function toDateString({
  year,
  month,
  day,
}) {
  return (
    `${year}-` +
    `${pad2(month)}-` +
    `${pad2(day)}`
  );
}


function toYearMonthString({
  year,
  month,
}) {
  return (
    `${year}-` +
    `${pad2(month)}`
  );
}


/* ============================================================
   Schedule Metadata
============================================================ */

function getJobDefinition(jobKey) {
  assertKnownJob(jobKey);

  return {
    ...JOB_DEFINITIONS[jobKey],
  };
}


/* ============================================================
   Next Run
============================================================ */

/**
 * Calculates the exact next scheduled execution.
 *
 * IMPORTANT:
 *
 * Legacy schedule:
 *   calendar + hour are evaluated in UTC.
 *
 * Customized schedule:
 *   calendar + hour are evaluated in Tenant timezone.
 */
function getNextJobRun({
  tenant,
  jobKey,
  timezone,
  now = new Date(),
}) {
  assertKnownJob(jobKey);

  const schedule =
    getTenantJobSchedule(
      tenant,
      jobKey
    );

  const definition =
    JOB_DEFINITIONS[jobKey];

  const effectiveTimezone =
    schedule.customized
      ? timezone
      : 'UTC';

  if (!effectiveTimezone) {
    throw new Error(
      `Timezone is required for job "${jobKey}"`
    );
  }

  assertValidTimezone(
    effectiveTimezone
  );

  const current =
    getDatePartsInTimezone(
      now,
      effectiveTimezone
    );

  let nextCalendarDate;


  /* ----------------------------------------------------------
     DAILY
  ---------------------------------------------------------- */

  if (
    definition.scheduleType ===
    'DAILY'
  ) {
    nextCalendarDate = {
      year: current.year,
      month: current.month,
      day: current.day,
    };

    let candidate =
      zonedDateTimeToUtc({
        ...nextCalendarDate,

        hour:
          schedule.hour,

        timezone:
          effectiveTimezone,
      });

    /*
     * If today's scheduled time has already passed,
     * use tomorrow.
     */
    if (
      candidate.getTime() <=
      now.getTime()
    ) {
      nextCalendarDate =
        addCalendarDays(
          current.year,
          current.month,
          current.day,
          1
        );

      candidate =
        zonedDateTimeToUtc({
          ...nextCalendarDate,

          hour:
            schedule.hour,

          timezone:
            effectiveTimezone,
        });
    }

    return buildNextRunResult({
      candidate,
      calendarDate:
        nextCalendarDate,
      schedule,
      definition,
      effectiveTimezone,
    });
  }


  /* ----------------------------------------------------------
     MONTHLY — FIRST DAY
  ---------------------------------------------------------- */

  if (
    definition.scheduleType ===
    'MONTHLY_FIRST_DAY'
  ) {
    let year =
      current.year;

    let month =
      current.month;

    let candidate =
      zonedDateTimeToUtc({
        year,
        month,
        day:
          definition.dayOfMonth,

        hour:
          schedule.hour,

        timezone:
          effectiveTimezone,
      });

    /*
     * If this month's first-day run already passed,
     * move to next month.
     */
    if (
      candidate.getTime() <=
      now.getTime()
    ) {
      if (month === 12) {
        year += 1;
        month = 1;
      } else {
        month += 1;
      }

      candidate =
        zonedDateTimeToUtc({
          year,
          month,
          day:
            definition.dayOfMonth,

          hour:
            schedule.hour,

          timezone:
            effectiveTimezone,
        });
    }

    nextCalendarDate = {
      year,
      month,
      day:
        definition.dayOfMonth,
    };

    return buildNextRunResult({
      candidate,
      calendarDate:
        nextCalendarDate,
      schedule,
      definition,
      effectiveTimezone,
    });
  }


  /* ----------------------------------------------------------
     YEARLY — JANUARY 1
  ---------------------------------------------------------- */

  if (
    definition.scheduleType ===
    'YEARLY_FIRST_DAY'
  ) {
    let year =
      current.year;

    let candidate =
      zonedDateTimeToUtc({
        year,

        month:
          definition.month,

        day:
          definition.dayOfMonth,

        hour:
          schedule.hour,

        timezone:
          effectiveTimezone,
      });

    if (
      candidate.getTime() <=
      now.getTime()
    ) {
      year += 1;

      candidate =
        zonedDateTimeToUtc({
          year,

          month:
            definition.month,

          day:
            definition.dayOfMonth,

          hour:
            schedule.hour,

          timezone:
            effectiveTimezone,
        });
    }

    nextCalendarDate = {
      year,

      month:
        definition.month,

      day:
        definition.dayOfMonth,
    };

    return buildNextRunResult({
      candidate,
      calendarDate:
        nextCalendarDate,
      schedule,
      definition,
      effectiveTimezone,
    });
  }


  throw new Error(
    `Unsupported schedule type for job "${jobKey}"`
  );
}


function buildNextRunResult({
  candidate,
  calendarDate,
  schedule,
  definition,
  effectiveTimezone,
}) {
  return {
    iso:
      candidate.toISOString(),

    date:
      toDateString(
        calendarDate
      ),

    hour:
      schedule.hour,

    time:
      `${pad2(schedule.hour)}:00`,

    timezone:
      effectiveTimezone,

    timezoneMode:
      schedule.timezoneMode,

    frequency:
      definition.frequency,

    scheduleType:
      definition.scheduleType,
  };
}


/* ============================================================
   Processing Period
============================================================ */

/**
 * Describes WHAT the next execution will process.
 *
 * This is business metadata only.
 * Actual payroll / attendance / leave calculations remain
 * inside their respective job implementations.
 */
function getJobProcessingPeriod({
  tenant,
  jobKey,
  timezone,
  now = new Date(),
}) {
  const nextRun =
    getNextJobRun({
      tenant,
      jobKey,
      timezone,
      now,
    });

  const definition =
    JOB_DEFINITIONS[jobKey];

  const runDate =
    getDatePartsInTimezone(
      new Date(nextRun.iso),
      nextRun.timezone
    );


  /* ----------------------------------------------------------
     Attendance
  ---------------------------------------------------------- */

  if (
    definition.processingType ===
    'PREVIOUS_BUSINESS_DAY'
  ) {
    const previousDay =
      addCalendarDays(
        runDate.year,
        runDate.month,
        runDate.day,
        -1
      );

    return {
      type:
        'PREVIOUS_BUSINESS_DAY',

      date:
        toDateString(
          previousDay
        ),
    };
  }


  /* ----------------------------------------------------------
     Payroll
  ---------------------------------------------------------- */

  if (
    definition.processingType ===
    'PREVIOUS_MONTH'
  ) {
    const previousMonth =
      getPreviousMonth(
        runDate.year,
        runDate.month
      );

    return {
      type:
        'PREVIOUS_MONTH',

      year:
        previousMonth.year,

      month:
        previousMonth.month,

      period:
        toYearMonthString(
          previousMonth
        ),
    };
  }


  /* ----------------------------------------------------------
     Leave Year
  ---------------------------------------------------------- */

  if (
    definition.processingType ===
    'CURRENT_YEAR'
  ) {
    return {
      type:
        'CURRENT_YEAR',

      year:
        runDate.year,
    };
  }


  return null;
}


/* ============================================================
   Complete Job Timing Metadata
============================================================ */

/**
 * Single backend Source of Truth for API presentation.
 *
 * Controllers can use this function directly instead of
 * reimplementing scheduling calculations.
 */
function getJobTimingMetadata({
  tenant,
  jobKey,
  timezone,
  now = new Date(),
}) {
  const definition =
    getJobDefinition(jobKey);

  const nextRun =
    getNextJobRun({
      tenant,
      jobKey,
      timezone,
      now,
    });

  const processingPeriod =
    getJobProcessingPeriod({
      tenant,
      jobKey,
      timezone,
      now,
    });

  return {
    frequency:
      definition.frequency,

    scheduleType:
      definition.scheduleType,

    processingType:
      definition.processingType,

    nextRun,

    processingPeriod,
  };
}


/* ============================================================
   Due Check
============================================================ */

function isJobDueNow({
  tenant,
  jobKey,
  timezone,
  now = new Date(),
}) {
  const schedule =
    getTenantJobSchedule(
      tenant,
      jobKey
    );

  /*
   * Customized Tenant:
   * configured hour is LOCAL Tenant time.
   */
  if (schedule.customized) {
    if (!timezone) {
      throw new Error(
        `Timezone is required for customized job "${jobKey}"`
      );
    }

    return (
      getHourInTimezone(
        now,
        timezone
      ) === schedule.hour
    );
  }

  /*
   * Legacy Tenant:
   * preserve exact original UTC trigger behavior.
   */
  return (
    now.getUTCHours() ===
    schedule.hour
  );
}


/* ============================================================
   Convenience
============================================================ */

function isCustomized(
  tenant,
  jobKey
) {
  return getTenantJobSchedule(
    tenant,
    jobKey
  ).customized;
}


/* ============================================================
   Exports
============================================================ */

module.exports = {
  LEGACY_DEFAULTS,
  JOB_DEFINITIONS,

  getTenantJobSchedule,
  getJobDefinition,
  getJobTimingMetadata,
  getNextJobRun,
  getJobProcessingPeriod,

  isJobDueNow,
  isCustomized,

  getHourInTimezone,
  getDatePartsInTimezone,
};