// routes/subscriptionStatus.routes.js
const express = require('express');
const router = express.Router();

const { getSubscriptionBanner } = require('../controllers/subscriptionStatus.controller');
const { protect } = require('../middleware/auth');

router.get('/', protect, getSubscriptionBanner);

module.exports = router;