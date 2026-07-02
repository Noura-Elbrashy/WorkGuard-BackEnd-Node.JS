const router = require('express').Router();

const { protect } = require('../middleware/auth');

const {
  createSSOToken,
  exchangeSSOToken
} = require('../controllers/docsController');

router.post(
  '/sso',
  protect,
  createSSOToken
);

router.post(
  '/exchange',
  exchangeSSOToken
);

module.exports = router;