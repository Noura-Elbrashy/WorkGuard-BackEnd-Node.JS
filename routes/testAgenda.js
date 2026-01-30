// routes/testAgenda.js
const express = require('express');
const router = express.Router();
const { scheduleCheckoutReminder } = require('../jobs/agenda');

router.post('/test-agenda-reminder', async (req, res) => {
  try {
    const { attendanceId, delayMinutes = 1 } = req.body;
    if (!attendanceId) return res.status(400).json({ message: 'attendanceId required' });
    const delay = Number(delayMinutes) || 1;
    await scheduleCheckoutReminder(attendanceId, delay);
    return res.json({ ok: true, message: `scheduled reminder for ${attendanceId} in ${delay} minute(s)` });
  } catch (err) {
    console.error('test-agenda error', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
