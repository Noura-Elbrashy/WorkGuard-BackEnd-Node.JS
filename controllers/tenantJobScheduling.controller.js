// controllers/tenantJobScheduling.controller.js

const Tenant = require('../models/Tenant');
const Log = require('../models/Log');

const {
  isGlobalAdmin
} = require('../security/scopeGuard');

const {
  getTenantJobSchedule,
  getJobTimingMetadata,
} = require('../helpers/tenantJobScheduling');
const {
  isValidTimezone,
} = require('../helpers/normalizeDay');

const DEFAULT_GRACE_PERIOD_MINUTES = Number(
  process.env.CLOSE_ATTENDANCE_GRACE_MINUTES || 300
);

const DEFAULT_WARN_BEFORE_MINUTES = Number(
  process.env.CLOSE_ATTENDANCE_WARN_MINUTES || 60
);
/* ============================================================
   Configuration
============================================================ */

const JOB_KEYS = Object.freeze([
  'dailyAttendanceSummary',
  'autoPayroll',
  'yearlyLeaveReset',
  'closeOpenAttendances',
]);

const JOB_LABELS = Object.freeze({
  dailyAttendanceSummary:
    'Daily Attendance Summary',

  autoPayroll:
    'Automatic Payroll Generation',

  yearlyLeaveReset:
    'Yearly Leave Year Reset',

    closeOpenAttendances:
  'Automatic Attendance Invalidation',
});


/* ============================================================
   Validation Helpers
============================================================ */

function isValidHour(value) {
  return (
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 23
  );
}


/**
 * Accept only:
 *
 * {
 *   hour: 0..23
 * }
 *
 * or:
 *
 * {
 *   hour: null
 * }
 *
 * null means:
 * "remove customization and restore legacy
 * Production behavior."
 */
function validateJobPreference(
  preference,
  jobKey
) {
  if (
    preference === null ||
    typeof preference !== 'object' ||
    Array.isArray(preference)
  ) {
    throw new Error(
      `Invalid configuration for job "${jobKey}"`
    );
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      preference,
      'hour'
    )
  ) {
    throw new Error(
      `Missing "hour" for job "${jobKey}"`
    );
  }

  const { hour } = preference;

  if (
    hour !== null &&
    !isValidHour(hour)
  ) {
    throw new Error(
      `Invalid hour for job "${jobKey}". Expected an integer between 0 and 23, or null.`
    );
  }

  return hour;
}


/**
 * Returns a clean/safe representation of the
 * current persisted customization.
 */
function getStoredHour(
  tenant,
  jobKey
) {
  const hour =
    tenant
      ?.jobSchedulePreferences
      ?.[
        jobKey
      ]
      ?.hour;

  return isValidHour(hour)
    ? hour
    : null;
}



function isValidNonNegativeInteger(value) {
  return (
    Number.isInteger(value) &&
    value >= 0
  );
}

function validateCloseOpenAttendancesPreference(preference) {
  if (
    preference === null ||
    typeof preference !== 'object' ||
    Array.isArray(preference)
  ) {
    throw new Error(
      'Invalid configuration for job "closeOpenAttendances"'
    );
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      preference,
      'gracePeriodMinutes'
    )
  ) {
    throw new Error(
      'Missing "gracePeriodMinutes" for job "closeOpenAttendances"'
    );
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      preference,
      'warningMinutes'
    )
  ) {
    throw new Error(
      'Missing "warningMinutes" for job "closeOpenAttendances"'
    );
  }

  const {
    gracePeriodMinutes,
    warningMinutes,
  } = preference;

  if (
    gracePeriodMinutes !== null &&
    !isValidNonNegativeInteger(
      gracePeriodMinutes
    )
  ) {
    throw new Error(
      'Invalid gracePeriodMinutes. Expected a non-negative integer or null.'
    );
  }

  if (
    warningMinutes !== null &&
    !isValidNonNegativeInteger(
      warningMinutes
    )
  ) {
    throw new Error(
      'Invalid warningMinutes. Expected a non-negative integer or null.'
    );
  }

  if (
    gracePeriodMinutes !== null &&
    warningMinutes !== null &&
    warningMinutes > gracePeriodMinutes
  ) {
    throw new Error(
      'warningMinutes cannot be greater than gracePeriodMinutes'
    );
  }

  return {
    gracePeriodMinutes,
    warningMinutes,
  };
}



function getStoredCloseAttendanceSettings(tenant) {
  const settings =
    tenant?.jobSchedulePreferences
      ?.closeOpenAttendances;

  return {
    gracePeriodMinutes:
      Number.isInteger(
        settings?.gracePeriodMinutes
      ) &&
      settings.gracePeriodMinutes >= 0
        ? settings.gracePeriodMinutes
        : null,

    warningMinutes:
      Number.isInteger(
        settings?.warningMinutes
      ) &&
      settings.warningMinutes >= 0
        ? settings.warningMinutes
        : null,
  };
}


function serializeCloseOpenAttendances(tenant) {
  const stored =
    getStoredCloseAttendanceSettings(tenant);

  const effectiveGrace =
    stored.gracePeriodMinutes ??
    DEFAULT_GRACE_PERIOD_MINUTES;

  const effectiveWarning =
    stored.warningMinutes !== null &&
    stored.warningMinutes <= effectiveGrace
      ? stored.warningMinutes
      : Math.min(
          DEFAULT_WARN_BEFORE_MINUTES,
          effectiveGrace
        );

  return {
    key: 'closeOpenAttendances',

    label:
      JOB_LABELS.closeOpenAttendances,

    storedGracePeriodMinutes:
      stored.gracePeriodMinutes,

    storedWarningMinutes:
      stored.warningMinutes,

    effectiveGracePeriodMinutes:
      effectiveGrace,

    effectiveWarningMinutes:
      effectiveWarning,

    customized:
      stored.gracePeriodMinutes !== null ||
      stored.warningMinutes !== null,

    source:
      (
        stored.gracePeriodMinutes !== null ||
        stored.warningMinutes !== null
      )
        ? 'tenant'
        : 'production',

    serverDefaults: {
      gracePeriodMinutes:
        DEFAULT_GRACE_PERIOD_MINUTES,

      warningMinutes:
        DEFAULT_WARN_BEFORE_MINUTES,
    },
  };
}
/* ============================================================
   Schedule Serialization
============================================================ */

/**
 * Converts the internal scheduling configuration into
 * an API-safe representation.
 *
 * IMPORTANT:
 * The frontend receives BOTH:
 *
 * - storedHour
 * - effectiveHour
 * - timezone
 * - timezoneMode
 * - customized
 *
 * Therefore the frontend never has to infer what
 * "null" means.
 */
/**
 * ============================================================
 * Schedule Serialization
 * ============================================================
 *
 * Backend = Source of Truth
 * Frontend = Presentation only
 *
 * The API returns:
 * - persisted customization
 * - effective execution hour
 * - effective timezone
 * - schedule source
 * - recurrence/frequency
 * - exact next execution
 * - business processing period
 *
 * Frontend must NOT calculate any of these values.
 */
function serializeJobSchedule(
  tenant,
  jobKey
) {
  const schedule =
    getTenantJobSchedule(
      tenant,
      jobKey
    );

  const tenantTimezone =
    tenant?.timezone || 'UTC';

  const storedHour =
    getStoredHour(
      tenant,
      jobKey
    );

  const effectiveTimezone =
    schedule.customized
      ? tenantTimezone
      : 'UTC';

  const timing =
    getJobTimingMetadata({
      tenant,
      jobKey,
      timezone: tenantTimezone,
    });

  return {
    key: jobKey,

    label:
      JOB_LABELS[jobKey],

    /*
     * Persisted value.
     *
     * null = no tenant customization.
     */
    storedHour,

    /*
     * Actual hour currently used by scheduler.
     */
    effectiveHour:
      schedule.hour,

    /*
     * Actual timezone used to interpret the hour.
     */
    timezone:
      effectiveTimezone,

    timezoneMode:
      schedule.timezoneMode,

    /*
     * Whether tenant explicitly customized
     * this job.
     */
    customized:
      schedule.customized,

    /*
     * Where the effective configuration came from.
     */
    source:
      schedule.customized
        ? 'tenant'
        : 'production',

    /*
     * Original Production default.
     */
    legacyHour:
      schedule.customized
        ? getTenantJobSchedule(
            {
              jobSchedulePreferences: {},
            },
            jobKey
          ).hour
        : schedule.hour,

    /*
     * ========================================================
     * Scheduling metadata
     * ========================================================
     */

    frequency:
      timing.frequency,

    scheduleType:
      timing.scheduleType,

    processingType:
      timing.processingType,

    /*
     * Exact next execution calculated by backend.
     */
    nextRun:
      timing.nextRun,

    /*
     * What the next execution is going to process.
     *
     * Examples:
     *
     * Attendance:
     *   { type: 'PREVIOUS_BUSINESS_DAY', date: '2026-08-27' }
     *
     * Payroll:
     *   {
     *     type: 'PREVIOUS_MONTH',
     *     period: '2026-08'
     *   }
     *
     * Leave:
     *   {
     *     type: 'CURRENT_YEAR',
     *     year: 2027
     *   }
     */
    processingPeriod:
      timing.processingPeriod,
  };
}


/* ============================================================
   GET
   GET /api/admin/job-scheduling
============================================================ */

/**
 * Get the current Job Scheduling configuration
 * for the authenticated admin's Tenant.
 *
 * Permissions:
 *
 * GLOBAL ADMIN → allowed
 * BRANCH ADMIN → allowed (read-only)
 *
 * The Tenant is NEVER taken from req.params or req.body.
 * It always comes from req.user.tenantId.
 */
exports.getJobScheduling =
  async function getJobScheduling(
    req,
    res
  ) {
    try {

      /* ======================================================
         Authentication
      ====================================================== */

      const admin =
        req.user;

      if (!admin) {
        return res.status(401).json({
          success: false,
          message:
            'Authentication required',
        });
      }


      /* ======================================================
         Tenant Isolation
      ====================================================== */

      if (!admin.tenantId) {
        return res.status(403).json({
          success: false,
          message:
            'Tenant context is required',
        });
      }


      /* ======================================================
         Load Tenant
      ====================================================== */

      const tenant =
        await Tenant.findOne({
          _id:
            admin.tenantId,
        })
          .select(
            '_id companyName timezone jobSchedulePreferences'
          )
          .lean();


      if (!tenant) {
        return res.status(404).json({
          success: false,
          message:
            'Tenant not found',
        });
      }


      /* ======================================================
         Build Response
      ====================================================== */

      const jobs = {};

     for (const jobKey of JOB_KEYS) {
  jobs[jobKey] =
    jobKey === 'closeOpenAttendances'
      ? serializeCloseOpenAttendances(tenant)
      : serializeJobSchedule(tenant, jobKey)

}


      return res.status(200).json({
        success: true,

        data: {
          tenant: {
            id:
              String(
                tenant._id
              ),

            companyName:
              tenant.companyName,

            timezone:
              tenant.timezone ||
              'UTC',
          },

          permissions: {
            canView: true,

            canModify:
              isGlobalAdmin(
                admin
              ),
          },

          jobs,
        },
      });

    } catch (err) {

      console.error(
        '[JobScheduling] GET failed:',
        err
      );

      return res.status(500).json({
        success: false,
        message:
          'Failed to load job scheduling settings',
      });
    }
  };


/* ============================================================
   PATCH
   PATCH /api/admin/job-scheduling
============================================================ */

/**
 * Update one or more Job Scheduling preferences.
 *
 * Permissions:
 *
 * GLOBAL ADMIN → allowed
 * BRANCH ADMIN → FORBIDDEN
 *
 * Supported body:
 *
 * {
 *   "dailyAttendanceSummary": {
 *     "hour": 4
 *   },
 *
 *   "autoPayroll": {
 *     "hour": 2
 *   },
 *
 *   "yearlyLeaveReset": {
 *     "hour": null
 *   }
 * }
 *
 * null = restore legacy Production behavior.
 */
exports.updateJobScheduling =
  async function updateJobScheduling(
    req,
    res
  ) {
    try {

      /* ======================================================
         Authentication
      ====================================================== */

      const admin =
        req.user;

      if (!admin) {
        return res.status(401).json({
          success: false,
          message:
            'Authentication required',
        });
      }


      /* ======================================================
         Authorization
         
         Tenant-level scheduling is intentionally
         GLOBAL ADMIN only.
      ====================================================== */

      if (
        !isGlobalAdmin(
          admin
        )
      ) {
        return res.status(403).json({
          success: false,
          message:
            'Only Global Administrators can modify job scheduling settings',
        });
      }


      /* ======================================================
         Tenant Isolation
      ====================================================== */

      if (!admin.tenantId) {
        return res.status(403).json({
          success: false,
          message:
            'Tenant context is required',
        });
      }


      /* ======================================================
         Validate Request Body
      ====================================================== */

      const body =
        req.body;

      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body)
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Request body must be a valid object',
        });
      }


      const requestedKeys =
        Object.keys(
          body
        );


      if (!requestedKeys.length) {
        return res.status(400).json({
          success: false,
          message:
            'At least one job scheduling preference is required',
        });
      }


      /* ======================================================
         Reject Unknown Fields
         
         This is important.
         
         We NEVER pass req.body directly into MongoDB.
      ====================================================== */

      const unknownKeys =
        requestedKeys.filter(
          (key) =>
            !JOB_KEYS.includes(
              key
            )
        );


      if (
        unknownKeys.length
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Unknown job scheduling field(s)',
          fields:
            unknownKeys,
        });
      }


      /* ======================================================
         Load Current Tenant
      ====================================================== */

      const tenant =
        await Tenant.findOne({
          _id:
            admin.tenantId,
        })
          .select(
            '_id companyName timezone jobSchedulePreferences'
          )
          .lean();


      if (!tenant) {
        return res.status(404).json({
          success: false,
          message:
            'Tenant not found',
        });
      }


      /* ======================================================
         Validate Tenant Timezone
      ====================================================== */

      const tenantTimezone =
        tenant.timezone ||
        'UTC';


      if (
        !isValidTimezone(
          tenantTimezone
        )
      ) {
        return res.status(500).json({
          success: false,
          message:
            'Tenant timezone configuration is invalid',
        });
      }

/* ======================================================
   Build Changes
====================================================== */

const changes = {};

const update = {
  $set: {},
};

for (const jobKey of requestedKeys) {

  /* ====================================================
     Close Open Attendances
     ==================================================== */

  if (jobKey === 'closeOpenAttendances') {

    const settings =
      validateCloseOpenAttendancesPreference(
        body[jobKey]
      );

    const oldSettings =
      getStoredCloseAttendanceSettings(tenant);

    const sameGrace =
      oldSettings.gracePeriodMinutes ===
      settings.gracePeriodMinutes;

    const sameWarning =
      oldSettings.warningMinutes ===
      settings.warningMinutes;

    if (sameGrace && sameWarning) {
      continue;
    }

    changes[jobKey] = {
      before: {
        gracePeriodMinutes:
          oldSettings.gracePeriodMinutes,

        warningMinutes:
          oldSettings.warningMinutes,
      },

      after: {
        gracePeriodMinutes:
          settings.gracePeriodMinutes,

        warningMinutes:
          settings.warningMinutes,
      },

      beforeEffective:
        serializeCloseOpenAttendances(
          tenant
        ),

      afterEffective:
        serializeCloseOpenAttendances({
          ...tenant,

          jobSchedulePreferences: {
            ...(tenant.jobSchedulePreferences || {}),

            closeOpenAttendances: {
              gracePeriodMinutes:
                settings.gracePeriodMinutes,

              warningMinutes:
                settings.warningMinutes,
            },
          },
        }),
    };

    update.$set[
      'jobSchedulePreferences.closeOpenAttendances.gracePeriodMinutes'
    ] =
      settings.gracePeriodMinutes;

    update.$set[
      'jobSchedulePreferences.closeOpenAttendances.warningMinutes'
    ] =
      settings.warningMinutes;

    continue;
  }


  /* ====================================================
     Hour-based Jobs
     ==================================================== */

  const newHour =
    validateJobPreference(
      body[jobKey],
      jobKey
    );

  const oldHour =
    getStoredHour(
      tenant,
      jobKey
    );

  /**
   * No-op updates are allowed but do not
   * need to write to MongoDB.
   */
  if (oldHour === newHour) {
    continue;
  }

  changes[jobKey] = {
    before: {
      storedHour:
        oldHour,
    },

    after: {
      storedHour:
        newHour,
    },

    /**
     * Effective schedule BEFORE update.
     */
    beforeEffective:
      getTenantJobSchedule(
        tenant,
        jobKey
      ),

    /**
     * Effective schedule AFTER update.
     *
     * Build a temporary object instead of
     * mutating the DB object.
     */
    afterEffective:
      getTenantJobSchedule(
        {
          ...tenant,

          jobSchedulePreferences: {
            ...(tenant.jobSchedulePreferences || {}),

            [jobKey]: {
              hour:
                newHour,
            },
          },
        },
        jobKey
      ),
  };

  update.$set[
    `jobSchedulePreferences.${jobKey}.hour`
  ] =
    newHour;
}

      /* ======================================================
         No Changes
      ====================================================== */

      if (
        !Object.keys(
          update.$set
        ).length
      ) {

        return res.status(200).json({
          success: true,

          message:
            'No scheduling changes were required',

          data: {
            tenant: {
              id:
                String(
                  tenant._id
                ),

              companyName:
                tenant.companyName,

              timezone:
                tenantTimezone,
            },

           jobs:
  Object.fromEntries(
    JOB_KEYS.map(
      (jobKey) => [
        jobKey,
        jobKey === 'closeOpenAttendances'
          ? serializeCloseOpenAttendances(
              tenant
            )
          : serializeJobSchedule(
              tenant,
              jobKey
            ),
      ]
    )
  ),

            changed: false,
          },
        });
      }


      /* ======================================================
         Atomic Tenant Update
      ====================================================== */

      const updatedTenant =
        await Tenant.findOneAndUpdate(
          {
            _id:
              admin.tenantId,
          },

          update,

          {
            new: true,
            runValidators: true,
          }
        )
          .select(
            '_id companyName timezone jobSchedulePreferences'
          )
          .lean();


      if (!updatedTenant) {
        return res.status(404).json({
          success: false,
          message:
            'Tenant not found',
        });
      }


      /* ======================================================
         Audit Log
      ====================================================== */

      await Log.create({
        tenantId:
          admin.tenantId,

        userId:
          admin._id,

        action:
          'update_job_schedule_preferences',

        status:
          'success',

        reason:
          'Tenant job scheduling preferences updated',

        metadata: {
          changes,

          timezone:
            tenantTimezone,

          timezoneMode:
            'tenant',

          updatedBy:
            String(
              admin._id
            ),

          updatedAt:
            new Date(),
        },
      }).catch(
        (logErr) => {
          console.error(
            '[JobScheduling] Audit log failed:',
            logErr
          );
        }
      );


      /* ======================================================
         Build Final Response
      ====================================================== */

      const jobs = {};

for (const jobKey of JOB_KEYS) {
  jobs[jobKey] =
    jobKey === 'closeOpenAttendances'
      ? serializeCloseOpenAttendances(
          updatedTenant
        )
      : serializeJobSchedule(
          updatedTenant,
          jobKey
        );
}


      return res.status(200).json({
        success: true,

        message:
          'Job scheduling settings updated successfully',

        data: {
          tenant: {
            id:
              String(
                updatedTenant._id
              ),

            companyName:
              updatedTenant.companyName,

            timezone:
              updatedTenant.timezone ||
              'UTC',
          },

          permissions: {
            canView:
              true,

            canModify:
              true,
          },

          jobs,

          changed:
            true,

          changes,
        },
      });

    } catch (err) {

      console.error(
        '[JobScheduling] PATCH failed:',
        err
      );


      /* ======================================================
         Validation Errors
      ====================================================== */

      if (
        err?.name ===
        'ValidationError'
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Invalid job scheduling configuration',
          errors:
            Object.values(
              err.errors || {}
            ).map(
              (e) => e.message
            ),
        });
      }


      return res.status(500).json({
        success: false,
        message:
          'Failed to update job scheduling settings',
      });
    }
  };