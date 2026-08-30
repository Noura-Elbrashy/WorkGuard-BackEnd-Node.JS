const express = require('express');
const router = express.Router();
const PushSubscription = require('../models/PushSubscription');

router.get('/vapid-public-key', (req, res) => {
  res.json({ key: process.env.VAPID_PUBLIC_KEY });
});

router.post('/subscribe', async (req, res) => {
  const { endpoint, keys } = req.body;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ message: 'Invalid subscription' });
  }

  await PushSubscription.findOneAndUpdate(
    { endpoint },
    {
      endpoint,
      keys,
      userId: req.user._id,
      tenantId: req.tenantId,
      userAgent: req.headers['user-agent'],
    },
    { upsert: true, new: true }
  );

  res.status(201).json({ ok: true });
});

router.post('/unsubscribe', async (req, res) => {
  const { endpoint } = req.body;
  if (endpoint) await PushSubscription.deleteOne({ endpoint, userId: req.user._id });
  res.json({ ok: true });
});

module.exports = router;