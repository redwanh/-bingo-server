const express = require('express');
const router = express.Router();
const {
  sendOTP, sendRegistrationOTP, sendLoginOTP,
  verifyOTP, getOTPStatus, lockAccount,
  register, login, refreshToken,
  forgotPassword, resetPassword, logout, getMe,
  googleAuth  // ← ADD THIS
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validation');
const rateLimit = require('express-rate-limit');
const {
  registerValidation, loginValidation,
  otpValidation, verifyOtpValidation, resetPasswordValidation,
  refreshTokenValidation, googleValidation
} = require('../validators/authValidator');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => `${req.ip}:${typeof req.body?.phone === 'string' ? req.body.phone : ''}`
});
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.OTP_RATE_LIMIT_MAX) || 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => `${req.ip}:${typeof req.body?.phone === 'string' ? req.body.phone : ''}`
});

// OTP routes
router.post('/send-otp', otpLimiter, otpValidation, validate, sendOTP);
router.post('/send-registration-otp', otpLimiter, otpValidation, validate, sendRegistrationOTP);
router.post('/send-login-otp', otpLimiter, otpValidation, validate, sendLoginOTP);
router.post('/verify-otp', otpLimiter, verifyOtpValidation, validate, verifyOTP);
router.get('/otp-status/:phone', otpLimiter, getOTPStatus);
router.post('/google', authLimiter, googleValidation, validate, googleAuth);

// Account lock
router.post('/lock-account', authLimiter, otpValidation, validate, lockAccount);

// Auth routes
router.post('/register', authLimiter, registerValidation, validate, register);
router.post('/login', authLimiter, loginValidation, validate, login);
router.post('/refresh-token', authLimiter, refreshTokenValidation, validate, refreshToken);
router.post('/forgot-password', otpLimiter, otpValidation, validate, forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidation, validate, resetPassword);

// Protected
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

module.exports = router;
