const Holiday = require('../models/Holiday');

module.exports = async function archiveExpiredHolidays() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const result = await Holiday.updateMany(
    {
      status: 'active',
      endDate: { $lt: today }
    },
    {
      $set: {
        status: 'archived',
        archivedAt: new Date()
      }
    }
  );

  if (result.modifiedCount > 0) {
    require('../helpers/holidaysCache').clear();
  }

  console.log(`[HolidayArchive] Archived ${result.modifiedCount} holidays`);
};
