const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const normalize = (err) => {
  if (err.code === 11000 && err.keyValue) {
    const field = Object.keys(err.keyValue)[0];
    return new AppError(`${field} already exists`, 400);
  }

  if (err.name === 'ValidationError' && err.errors) {
    const messages = Object.values(err.errors).map(e => e.message);
    return new AppError(messages.join('. '), 400);
  }

  if (err.name === 'CastError') {
    return new AppError('Resource not found', 404);
  }

  if (err.name === 'JsonWebTokenError') {
    return new AppError('Invalid token', 401);
  }

  if (err.name === 'TokenExpiredError') {
    return new AppError('Token expired', 401);
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return new AppError('File is too large', 400);
  }

  return err;
};

const errorHandler = (err, req, res, next) => {
  const error = normalize(err);
  const statusCode = error.statusCode || error.status || 500;

  const context = {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    userId: req.user?._id?.toString(),
    code: err.code,
    name: err.name,
    stack: err.stack
  };

  if (statusCode >= 500) {
    logger.error(error.message || 'Unhandled request error', context);
  } else {
    logger.warn(error.message || 'Request failed', context);
  }

  // Response already started - let Express close the connection
  if (res.headersSent) return next(err);

  // Never leak internals of unexpected failures to clients
  const isOperational = error instanceof AppError || error.isOperational === true;
  const message = statusCode >= 500 && !isOperational
    ? 'Internal server error'
    : error.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorHandler;
