//holidayNotification.service.js
const User = require('../../../models/User');

const NotificationService = require('../../notifications/notification.service');
const NOTIFICATION_TYPES = require('../notification.types');

const { formatDateWithTZ } = require('../../../helpers/formatDateWithTZ');



async function resolveRecipients(holiday) {

   

    switch (holiday.scope) {

        case 'global': {
            const users = await User.find({
                tenantId: holiday.tenantId,
                isActive: true,
            }).select('_id');

            return users.map(u => u._id);
        }

        case 'branch': {
            const users = await User.find({
                tenantId: holiday.tenantId,
                branches: holiday.branch._id,
                isActive: true,
            }).select('_id');

            return users.map(u => u._id);
        }

        case 'user':
            return holiday.user ? [holiday.user._id] : [];

        default:
            return [];
    }
}


async function resolveBranchName(holiday) {

    

    switch (holiday.scope) {

        case 'global':
            return 'All Branches';

        case 'branch':
            return holiday.branch?.name || 'Unknown Branch';

        case 'user':
    return null;

        default:
            return 'Unknown';
    }
}


async function loadHoliday(holiday) {
  return holiday.populate([
    {
      path: "branch",
      select: "name timezone",
    },
    {
      path: "user",
      select: "_id",
    },
  ]);
}




async function buildCommonParams(
  holiday,
  cancelFrom = null
) {

    

    const timezone = holiday.timezone;

   return {
    holidayName: holiday.name,

    startDate: formatDateWithTZ(
      holiday.startDate,
      timezone
    ),

    endDate: formatDateWithTZ(
      holiday.endDate,
      timezone
    ),

    cancelFrom: cancelFrom
      ? formatDateWithTZ(cancelFrom, timezone)
      : null,

    branchName: await resolveBranchName(holiday),

    timezone,

    timezoneLabel: timezone?.replaceAll('_', ' ') || 'UTC',

    scope: holiday.scope,
  };

}
async function sendActivated(holiday) {
   
 holiday = await loadHoliday(holiday);

    const userIds =
        await resolveRecipients(holiday);

    if (!userIds.length) return;

    const params =
        await buildCommonParams(holiday);

    await NotificationService.send({

        tenantId: holiday.tenantId,

        userIds,

        type: NOTIFICATION_TYPES.HOLIDAY_ACTIVATED,

        params,

        entityType: 'Holiday',

        entityId: holiday._id,

        // link: '/holidays',

    });

}

async function sendCancelled(holiday) {

     holiday = await loadHoliday(holiday);

    const userIds = await resolveRecipients(holiday);

    if (!userIds.length) return;

    const params = await buildCommonParams(
    holiday,
    holiday.cancelFrom
);

    await NotificationService.send({

        tenantId: holiday.tenantId,

        userIds,

        type: NOTIFICATION_TYPES.HOLIDAY_CANCELLED,

        params,

        entityType: 'Holiday',

        entityId: holiday._id,

        // link: '/holidays',

    });

}

module.exports = {
    sendActivated,
    sendCancelled,
};