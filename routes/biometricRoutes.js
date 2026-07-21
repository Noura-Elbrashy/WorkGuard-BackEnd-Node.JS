const express = require('express');
const router = express.Router();

const { protect } = require('../middleware/auth');
const { biometricLimiter } = require('../middleware/ratelimiter');

const {
    getRegistrationOptions,
    verifyRegistration,
    getAuthenticationOptions,
    verifyAuthentication
} = require('../controllers/biometricController');

router.post(
    '/registration/options',
    protect,
    biometricLimiter,
    getRegistrationOptions
);

router.post(
    '/registration/verify',
    protect,
    biometricLimiter,
    verifyRegistration
);

router.post(
    '/authentication/options',
    protect,
    biometricLimiter,
    getAuthenticationOptions
);

router.post(
    '/authentication/verify',
    protect,
    biometricLimiter,
    verifyAuthentication
);

module.exports = router;