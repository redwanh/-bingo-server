const User = require('../models/User');
const Card = require('../models/Card');
const logger = require('../utils/logger');
const { applyBalanceChange } = require('../services/balanceService');
const adminController = require('./adminController');

// ========== ADMIN: BALANCE & USER MANAGEMENT ==========
// Re-exported from adminController; these handlers are identical for both routers.

exports.addBalance = adminController.addBalance;
exports.chargeUser = adminController.chargeUser;
exports.getAllUsers = adminController.getAllUsers;
exports.getUser = adminController.getUser;
exports.updateUser = adminController.updateUser;
exports.deleteUser = adminController.deleteUser;

// ========== USER: PROFILE ==========

exports.updateProfile = async (req, res) => {
  try {
    const { fullName, username, email, avatar } = req.body;
    const updates = {};
    if (fullName) updates.fullName = fullName;
    if (email) updates.email = email;
    if (avatar) updates.avatar = avatar;
    if (username) {
      const existing = await User.findOne({ username, _id: { $ne: req.user.id } });
      if (existing) return res.status(400).json({ success: false, message: 'Username taken' });
      updates.username = username;
    }
    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true });
    res.json({ success: true, user });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+password');
    const match = await user.comparePassword(currentPassword);
    if (!match) return res.status(401).json({ message: 'Current password is incorrect' });
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password changed' });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

// ========== USER: TRANSFER ==========

exports.findUserByPhone = async (req, res) => {
  try {
    const user = await User.findOne({ phone: req.body.phone }).select('fullName phone');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user._id.toString() === req.user.id) return res.status(400).json({ success: false, message: 'Cannot transfer to yourself' });
    res.json({ success: true, user: { fullName: user.fullName, phone: user.phone } });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.transferBalance = async (req, res) => {
  try {
    const { recipientPhone, amount, password } = req.body;
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount < 10) return res.status(400).json({ message: 'Minimum transfer is 10 ETB' });

    const sender = await User.findById(req.user.id).select('+password');
    const match = await sender.comparePassword(password);
    if (!match) return res.status(400).json({ message: 'Invalid password' });
    if ((sender.walletBalance || 0) < numAmount) return res.status(400).json({ message: 'Insufficient balance' });

    const recipient = await User.findOne({ phone: recipientPhone });
    if (!recipient) return res.status(404).json({ message: 'Recipient not found' });

    const senderAfter = (sender.walletBalance || 0) - numAmount;
    const recipientAfter = (recipient.walletBalance || 0) + numAmount;

    const ref = `TRF-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    await applyBalanceChange({
      user: sender,
      delta: -numAmount,
      transaction: { type: 'transfer_out', description: `Transfer to ${recipient.fullName || recipient.phone}`, reference: ref, performedBy: sender._id, performedByRole: 'user', metadata: { recipientId: recipient._id, recipientPhone, recipientName: recipient.fullName } },
      notification: { type: 'payment', title: '💸 Transfer Sent', message: `${numAmount.toLocaleString()} ETB sent to ${recipient.fullName || recipient.phone}. New balance: ${senderAfter.toLocaleString()} ETB`, priority: 'high', amount: numAmount },
      incrementUnread: true,
    });

    await applyBalanceChange({
      user: recipient,
      delta: numAmount,
      transaction: { type: 'transfer_in', description: `Transfer from ${sender.fullName || sender.phone}`, reference: ref, performedBy: sender._id, performedByRole: 'user', metadata: { senderId: sender._id, senderPhone: sender.phone, senderName: sender.fullName } },
      notification: { type: 'payment', title: '💰 Transfer Received', message: `${numAmount.toLocaleString()} ETB received from ${sender.fullName || sender.phone}. New balance: ${recipientAfter.toLocaleString()} ETB`, priority: 'high', amount: numAmount },
      incrementUnread: true,
    });

    logger.money('Balance transferred', { senderId: sender._id, recipientId: recipient._id, amount: numAmount });

    const io = req.app.get('io');
    if (io) {
      io.to(`user-${sender._id}`).emit('balanceUpdated', { balance: senderAfter });
      io.to(`user-${recipient._id}`).emit('balanceUpdated', { balance: recipientAfter });
    }

    res.json({ success: true, newBalance: senderAfter, walletBalance: senderAfter, amount: numAmount, recipient: { name: recipient.fullName, phone: recipient.phone } });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

// ========== USER: FAVORITES ==========

exports.addFavoriteCartela = async (req, res) => {
  try {
    const { displayId } = req.body;
    const user = await User.findById(req.user.id);
    const exists = user.favoriteCartelas?.find(c => c.displayId === displayId);
    if (exists) return res.status(400).json({ success: false, message: 'Already favorited' });
    if (user.favoriteCartelas?.length >= 10) return res.status(400).json({ success: false, message: 'Max 10 favorites' });
    const card = await Card.findOne({ displayId, status: 'preview' });
    if (!card) return res.status(404).json({ success: false, message: 'Card not found' });
    user.favoriteCartelas.push({ displayId, cardId: card._id });
    await user.save();
    res.json({ success: true, message: 'Cartela saved as favorite' });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.getFavoriteCartelas = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const favorites = user.favoriteCartelas || [];
    const cardIds = favorites.map(f => f.cardId);
    const cards = await Card.find({ _id: { $in: cardIds } });
    const result = favorites.map(f => {
      const card = cards.find(c => c._id.toString() === f.cardId?.toString());
      return { displayId: f.displayId, cardId: f.cardId, savedAt: f.savedAt, card: card || null };
    });
    res.json({ success: true, favorites: result });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.removeFavoriteCartela = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { $pull: { favoriteCartelas: { displayId: parseInt(req.params.displayId) } } });
    res.json({ success: true, message: 'Removed from favorites' });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

// ========== USER: LIMITS & TELEGRAM ==========

exports.getLimits = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('spendingLimits');
    res.json({ success: true, limits: user?.spendingLimits || { enabled: false, daily: 0, weekly: 0, monthly: 0 } });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.updateLimits = async (req, res) => {
  try {
    const { enabled, daily, weekly, monthly } = req.body;
    const user = await User.findByIdAndUpdate(req.user.id, { spendingLimits: { enabled: enabled || false, daily: daily || 0, weekly: weekly || 0, monthly: monthly || 0 } }, { new: true });
    res.json({ success: true, message: 'Limits updated', limits: user.spendingLimits });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.linkTelegram = async (req, res) => {
  try {
    const { chatId } = req.body;
    const user = await User.findByIdAndUpdate(req.user.id, { telegramChatId: chatId }, { new: true });
    res.json({ success: true, message: 'Telegram linked', telegramChatId: user.telegramChatId });
  } catch (e) { res.status(500).json({ error: e.message }); }
};