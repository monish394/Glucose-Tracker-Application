import AppError from '../utils/AppError.js';

/**
 * Shared validation middleware wrapper for upcoming feature validators.
 * Keeps request validation decoupled from controllers and services.
 */
export const validateBody = (validatorFn) => (req, _res, next) => {
  const errors = validatorFn(req.body);
  if (Array.isArray(errors) && errors.length > 0) {
    return next(new AppError('Validation failed', 400, errors));
  }
  return next();
};
