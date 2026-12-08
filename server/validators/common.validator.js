import AppError from '../utils/AppError.js';

const runValidator = (validatorFn, source, next) => {
  const errors = validatorFn(source);
  if (Array.isArray(errors) && errors.length > 0) {
    return next(new AppError(errors[0].message, 400, errors));
  }
  return next();
};

/**
 * Validates req.body using the provided validator function.
 */
export const validateBody = (validatorFn) => (req, _res, next) =>
  runValidator(validatorFn, req.body, next);

/**
 * Validates req.query using the provided validator function.
 */
export const validateQuery = (validatorFn) => (req, _res, next) =>
  runValidator(validatorFn, req.query, next);

/**
 * Validates req.params using the provided validator function.
 */
export const validateParams = (validatorFn) => (req, _res, next) =>
  runValidator(validatorFn, req.params, next);
