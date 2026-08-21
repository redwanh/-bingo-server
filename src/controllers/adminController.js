const User = require('../models/User');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { isValidObjectId, sanitizeSearch, buildRegexOr } = require('../utils/queryFilters');
const { parsePagination, buildPagination } = require('../utils/pagination');
const { applyBalanceChange } = require('../services/balanceService');

// Constants
const ALLOWED_ROLES = ['user', 'admin', 'superadmin', 'finance', 'game'];
const MAX_DEPOSIT = 5000;

// ========== BALANCE MANAGEMENT ==========

// @desc    Add balance to user (creates transaction + notification)
// @route   POST /api/admin/users/:id/balance
exports.addBalance = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(new AppError('Invalid user ID', 400));
    }

    const { amount, description } = req.body;
    const numAmount = parseFloat(amount);

    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      return next(new AppError('Please provide a valid positive amount', 400));
    }

    if (numAmount > MAX_DEPOSIT) {
      return next(new AppError(`Maximum single deposit is ${MAX_DEPOSIT.toLocaleString()}`, 400));
    }

    if (req.params.id === req.user._id.toString()) {
      return next(new AppError('You cannot modify your own balance', 400));
    }

    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found', 404));

    const balanceAfter = (user.walletBalance || 0) + numAmount;

    const { balanceBefore, transaction } = await applyBalanceChange({
      user,
      delta: numAmount,
      transaction: {
        type: 'admin_deposit',
        description: description || `Admin deposit by ${req.user.fullName || req.user.phone}`,
        performedBy: req.user._id,
        performedByRole: req.user.role,
      },
      notification: {
        type: 'balance',
        title: '💰 Balance Added',
        message: `${numAmount.toLocaleString()} has been added to your account. New balance: ${balanceAfter.toLocaleString()}`,
        priority: 'normal',
        amount: numAmount,
      },
      incrementUnread: true,
    });

    // Log
    logger.money('Admin deposit', {
      adminId: req.user._id,
      adminName: req.user.fullName || req.user.phone,
      userId: user._id,
      userName: user.fullName || user.phone,
      amount: numAmount,
      balanceBefore,
      balanceAfter,
      transactionId: transaction._id,
    });

    res.status(200).json({
      success: true,
      message: `Added ${numAmount.toLocaleString()} to ${user.fullName || user.phone}`,
      data: { balanceBefore, balanceAfter, amount: numAmount, transaction },
    });
  } catch (error) {
    logger.error('Add balance failed', { error: error.message });
    next(error);
  }
};

// @desc    Charge/deduct from user (creates transaction + notification)
// @route   POST /api/admin/users/:id/charge
exports.chargeUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(new AppError('Invalid user ID', 400));
    }

    const { amount, description } = req.body;
    const numAmount = parseFloat(amount);

    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      return next(new AppError('Please provide a valid positive amount', 400));
    }

    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found', 404));

    const balanceBefore = user.walletBalance || 0;

    if (balanceBefore < numAmount) {
      return next(new AppError(`Insufficient balance. Current: ${balanceBefore.toLocaleString()}`, 400));
    }

    const balanceAfter = balanceBefore - numAmount;

    const { transaction } = await applyBalanceChange({
      user,
      delta: -numAmount,
      transaction: {
        type: 'admin_charge',
        description: description || `Admin charge by ${req.user.fullName || req.user.phone}`,
        performedBy: req.user._id,
        performedByRole: req.user.role,
      },
      notification: {
        type: 'balance',
        title: '💸 Balance Deducted',
        message: `${numAmount.toLocaleString()} has been deducted from your account. New balance: ${balanceAfter.toLocaleString()}`,
        priority: 'high',
        amount: numAmount,
      },
      incrementUnread: true,
    });

    // Log
    logger.money('Admin charge', {
      adminId: req.user._id,
      adminName: req.user.fullName || req.user.phone,
      userId: user._id,
      userName: user.fullName || user.phone,
      amount: -numAmount,
      balanceBefore,
      balanceAfter,
      transactionId: transaction._id,
    });

    res.status(200).json({
      success: true,
      message: `Deducted ${numAmount.toLocaleString()} from ${user.fullName || user.phone}`,
      data: { balanceBefore, balanceAfter, amount: numAmount, transaction },
    });
  } catch (error) {
    logger.error('Charge user failed', { error: error.message });
    next(error);
  }
};

// ========== USER MANAGEMENT ==========

// @desc    Get all users
// @route   GET /api/admin/users
exports.getAllUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.search) {
      const safeSearch = sanitizeSearch(req.query.search);
      if (safeSearch) {
        filter.$or = buildRegexOr(['phone', 'fullName', 'username', 'email'], safeSearch);
      }
    }

    if (req.query.role && ALLOWED_ROLES.includes(req.query.role)) filter.role = req.query.role;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

    const sortMap = {
      'newest': { createdAt: -1 }, 'oldest': { createdAt: 1 },
      'name': { fullName: 1 }, 'balance_high': { walletBalance: -1 },
      'balance_low': { walletBalance: 1 }, 'role': { role: 1 },
    };
    const sort = sortMap[req.query.sort] || { createdAt: -1 };

    const [users, total] = await Promise.all([
      User.find(filter).select('-password -refreshToken -currentSessionToken -loginAttempts -otpCode').sort(sort).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    res.set('Cache-Control', 'private, max-age=30');

    res.status(200).json({
      success: true, users,
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    logger.error('Failed to fetch users', { error: error.message });
    next(error);
  }
};

// @desc    Get single user
exports.getUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID', 400));
    const user = await User.findById(req.params.id).select('-password -refreshToken -currentSessionToken');
    if (!user) return next(new AppError('User not found', 404));
    res.set('Cache-Control', 'private, max-age=60');
    res.status(200).json({ success: true, user });
  } catch (error) { next(error); }
};

// @desc    Update user
exports.updateUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID', 400));
    const allowedUpdates = ['fullName', 'username', 'email', 'role', 'isActive', 'walletBalance'];
    const updates = {};
    for (const field of Object.keys(req.body)) {
      if (allowedUpdates.includes(field)) updates[field] = req.body[field];
    }
    if (updates.role && !ALLOWED_ROLES.includes(updates.role)) return next(new AppError('Invalid role', 400));
    if (updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)) return next(new AppError('Invalid email format', 400));
    if (Object.keys(updates).length === 0) return next(new AppError('No valid fields to update', 400));

    const user = await User.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true }).select('-password -refreshToken -currentSessionToken');
    if (!user) return next(new AppError('User not found', 404));

    res.status(200).json({ success: true, message: 'User updated successfully', user });
  } catch (error) { next(error); }
};

// @desc    Delete user
exports.deleteUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID', 400));
    if (req.params.id === req.user._id.toString()) return next(new AppError('You cannot delete your own account', 400));
    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found', 404));
    await User.findByIdAndDelete(req.params.id);
    logger.warn('User deleted', { deletedUserId: user._id, adminId: req.user._id });
    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (error) { next(error); }
};