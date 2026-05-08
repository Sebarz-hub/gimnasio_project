// ============================================================
//  routes/auth.routes.js
// ============================================================
const router = require('express').Router();
const { register, login, logout, verifyEmail }     = require('../controllers/auth.controller');
const { forgotPassword, resetPassword }            = require('../controllers/auth.extra.controller');
const { authMiddleware }                           = require('../middleware/auth.middleware');
const { validate }                                 = require('../middleware/validate.middleware');

router.post('/register',            validate('register'),       register);
router.post('/login',               validate('login'),          login);
router.post('/logout',              authMiddleware,             logout);
router.get ('/verify-email/:token',                            verifyEmail);
router.post('/forgot-password',     validate('forgotPassword'), forgotPassword);
router.post('/reset-password',      validate('resetPassword'),  resetPassword);

module.exports = router;
