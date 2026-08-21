const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');

// Applies a wallet balance change and records the matching transaction,
// notification and unread counter update.
//
// delta          signed change applied to the wallet balance
// transaction    extra/overriding fields for the Transaction document
// notification   extra/overriding fields for the Notification document (null = none)
// incrementUnread bump the user's unreadNotifications counter
const applyBalanceChange = async ({ user, delta, transaction = {}, notification = null, incrementUnread = false }) => {
  const balanceBefore = user.walletBalance || 0;
  const balanceAfter = balanceBefore + delta;

  user.walletBalance = balanceAfter;
  await user.save();

  const record = await Transaction.create({
    userId: user._id,
    amount: delta,
    direction: delta < 0 ? 'debit' : 'credit',
    status: 'completed',
    balanceBefore,
    balanceAfter,
    ...transaction,
  });

  if (notification) {
    await Notification.create({
      user: user._id,
      transactionId: record._id,
      ...notification,
    });
  }

  if (incrementUnread) {
    await User.findByIdAndUpdate(user._id, { $inc: { unreadNotifications: 1 } });
  }

  return { balanceBefore, balanceAfter, transaction: record };
};

module.exports = { applyBalanceChange };
