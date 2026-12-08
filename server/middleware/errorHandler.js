import env from '../config/env.js';
import AppError from '../utils/AppError.js';

/**
 * Handles requests to undefined API routes.
 */
export const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

/**
 * Normalizes known Prisma and JSON parsing errors into AppError instances.
 */
const normalizeError = (err) => {
  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new AppError('Invalid JSON payload', 400);
  }

  if (err?.code === 'P2002') {
    return new AppError('A record with this unique value already exists', 409, err.meta);
  }

  if (err?.code === 'P2025') {
    return new AppError('Requested record was not found', 404, err.meta);
  }

  if (err?.code === 'P2023') {
    return new AppError('Invalid identifier format', 400);
  }

  if (err?.name === 'TokenExpiredError') {
    return new AppError('Authentication token has expired', 401);
  }

  if (err?.name === 'JsonWebTokenError') {
    return new AppError('Invalid authentication token', 401);
  }

  if (err?.name === 'PrismaClientInitializationError') {
    return new AppError('Database connection unavailable', 503);
  }

  return new AppError(err?.message || 'Internal server error', err?.statusCode || 500);
};

/**
 * Centralized Express error-handling middleware.
 */
export const errorHandler = (err, _req, res, _next) => {
  const normalized = normalizeError(err);

  if (env.nodeEnv === 'development') {
    console.error('[Error]', err);
  }

  const payload = {
    success: false,
    status: normalized.status,
    message: normalized.message,
  };

  if (normalized.details) {
    payload.details = normalized.details;
  }

  if (env.nodeEnv === 'development' && err?.stack) {
    payload.stack = err.stack;
  }

  res.status(normalized.statusCode).json(payload);
};
