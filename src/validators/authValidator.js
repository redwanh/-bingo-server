const { body } = require('express-validator');

const registerValidation = [
  body('phone')
    .matches(/^\+\d{10,15}$/)
    .withMessage('Phone must be in international format (+251912345678)'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2 })
    .withMessage('Name must be at least 2 characters')
];

const loginValidation = [
  body('phone')
    .matches(/^\+\d{10,15}$/)
    .withMessage('Valid phone number required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

const otpValidation = [
  body('phone')
    .matches(/^\+\d{10,15}$/)
    .withMessage('Valid phone number required')
];

const verifyOtpValidation = [
  body('phone')
    .matches(/^\+\d{10,15}$/)
    .withMessage('Valid phone number required'),
  body('code')
    .isLength({ min: 4, max: 6 })
    .withMessage('Valid OTP code required')
];

const resetPasswordValidation = [
  body('phone')
    .matches(/^\+\d{10,15}$/)
    .withMessage('Valid phone number required'),
  body('code')
    .matches(/^\d+$/)
    .withMessage('Valid numeric OTP code required'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters')
];

const refreshTokenValidation = [
  body('refreshToken')
    .isString()
    .notEmpty()
    .withMessage('Refresh token is required')
];

const googleValidation = [
  body('code').optional().isString().withMessage('Google code must be a string'),
  body('credential').optional().isString().withMessage('Google credential must be a string'),
  body('phone').optional().isString().withMessage('Phone must be a string')
];

module.exports = {
  registerValidation,
  loginValidation,
  otpValidation,
  verifyOtpValidation,
  resetPasswordValidation,
  refreshTokenValidation,
  googleValidation
};
