const AppError = require('../utils/AppError');

const validateObjectId = (paramName) => (req, res, next) => {
  if (!/^[0-9a-fA-F]{24}$/.test(req.params[paramName])) {
    return next(new AppError(`Invalid ${paramName}`, 400));
  }
  next();
};

const ownerOrStaff = (paramName = 'userId', staffRoles = ['admin', 'superadmin']) => {
  return (req, res, next) => {
    const userId = req.params[paramName];
    const isOwner = req.user?._id?.toString() === userId;
    const isStaff = staffRoles.includes(req.user?.role);

    if (!isOwner && !isStaff) {
      return next(new AppError('Not authorized', 403));
    }
    next();
  };
};

const isStaff = (user, staffRoles = ['admin', 'superadmin']) =>
  staffRoles.includes(user?.role);

module.exports = { validateObjectId, ownerOrStaff, isStaff };
