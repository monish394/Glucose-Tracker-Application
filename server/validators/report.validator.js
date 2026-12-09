import { parseReadingDate } from './reading.validator.js';

/**
 * Validates optional ?date=YYYY-MM-DD query parameter for report endpoints.
 * Defaults to today's UTC calendar date when omitted.
 */
export const validateReportDateQuery = (query = {}) => {
  const errors = [];

  if (query.date === undefined) {
    return errors;
  }

  if (typeof query.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(query.date.trim())) {
    errors.push({
      field: 'date',
      message: 'Please provide a valid date in YYYY-MM-DD format.',
    });
    return errors;
  }

  const parsed = parseReadingDate(query.date);
  if (!parsed) {
    errors.push({
      field: 'date',
      message: 'Please provide a valid calendar date.',
    });
  }

  return errors;
};

/**
 * Resolves a validated YYYY-MM-DD query parameter or defaults to today's UTC date.
 */
export const resolveReportDate = (rawDate) => {
  const target = rawDate !== undefined ? rawDate : new Date().toISOString().slice(0, 10);
  return parseReadingDate(target);
};
