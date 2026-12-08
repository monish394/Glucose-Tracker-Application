export const ALLOWED_TIME_SLOTS = [
  'MORNING',
  'AFTER_BREAKFAST',
  'AFTER_LUNCH',
  'AFTER_DINNER',
];

export const TIME_SLOT_LABELS = {
  MORNING: 'Morning',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a date input into a canonical UTC midnight Date and YYYY-MM-DD string.
 * Returns null if invalid.
 */
export const parseReadingDate = (rawDate) => {
  if (typeof rawDate !== 'string' && !(rawDate instanceof Date)) {
    return null;
  }

  let dateStr;
  if (rawDate instanceof Date) {
    if (Number.isNaN(rawDate.getTime())) return null;
    dateStr = rawDate.toISOString().slice(0, 10);
  } else {
    const trimmed = rawDate.trim();
    if (!trimmed) return null;

    const match = DATE_ONLY_REGEX.exec(trimmed);
    if (match) {
      dateStr = trimmed;
    } else {
      const parsed = new Date(trimmed);
      if (Number.isNaN(parsed.getTime())) return null;
      dateStr = parsed.toISOString().slice(0, 10);
    }
  }

  const parts = DATE_ONLY_REGEX.exec(dateStr);
  if (!parts) return null;

  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  // Verify calendar rollover did not occur (e.g. 2026-02-30)
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return { date: utcDate, dateStr };
};

/**
 * Formats a slot enum into the duplicate-slot error message.
 */
export const formatDuplicateSlotMessage = (timeSlot) => {
  const label = TIME_SLOT_LABELS[timeSlot] || timeSlot;
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
};

/**
 * Parses and validates the glucose value field.
 */
const validateGlucoseValue = (rawValue, errors) => {
  if (
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === 'string' && rawValue.trim() === '')
  ) {
    errors.push({ field: 'value', message: 'Please enter a glucose value.' });
    return;
  }

  let numericValue = rawValue;
  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      errors.push({
        field: 'value',
        message: 'Value must be between 40 and 600 mg/dl.',
      });
      return;
    }
    numericValue = Number(trimmed);
  }

  if (
    typeof numericValue !== 'number' ||
    !Number.isInteger(numericValue) ||
    numericValue < 40 ||
    numericValue > 600
  ) {
    errors.push({
      field: 'value',
      message: 'Value must be between 40 and 600 mg/dl.',
    });
  }
};

/**
 * Validates the reading date field and ensures it is not in the future.
 */
const validateReadingDate = (rawDate, errors) => {
  if (rawDate === undefined || rawDate === null || String(rawDate).trim() === '') {
    errors.push({ field: 'date', message: 'Please select a valid reading date.' });
    return;
  }

  const parsed = parseReadingDate(rawDate);
  if (!parsed) {
    errors.push({ field: 'date', message: 'Please select a valid reading date.' });
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (parsed.dateStr > todayStr) {
    errors.push({ field: 'date', message: 'Date cannot be in the future.' });
  }
};

/**
 * Validates timeSlot against allowed enum values.
 */
const validateTimeSlot = (timeSlot, errors) => {
  if (typeof timeSlot !== 'string' || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    errors.push({
      field: 'timeSlot',
      message: `Time slot must be one of: ${ALLOWED_TIME_SLOTS.join(', ')}.`,
    });
  }
};

/**
 * Validates POST /api/readings payload.
 */
export const validateCreateReading = (body = {}) => {
  const errors = [];
  validateGlucoseValue(body.value, errors);
  validateReadingDate(body.date, errors);
  validateTimeSlot(body.timeSlot, errors);
  return errors;
};

/**
 * Validates PUT /api/readings/:id payload.
 * Requires value if provided or missing on full update; validates all supplied fields.
 */
export const validateUpdateReading = (body = {}) => {
  const errors = [];

  if ('value' in body) {
    validateGlucoseValue(body.value, errors);
  } else if (!('date' in body) && !('timeSlot' in body)) {
    errors.push({ field: 'value', message: 'Please enter a glucose value.' });
  }

  if ('date' in body) {
    validateReadingDate(body.date, errors);
  }

  if ('timeSlot' in body) {
    validateTimeSlot(body.timeSlot, errors);
  }

  return errors;
};

/**
 * Validates :id UUID route parameter.
 */
export const validateReadingIdParam = (params = {}) => {
  const errors = [];
  if (typeof params.id !== 'string' || !UUID_REGEX.test(params.id.trim())) {
    errors.push({ field: 'id', message: 'Valid reading id UUID is required.' });
  }
  return errors;
};

/**
 * Validates GET /api/readings pagination query parameters.
 */
export const validateReadingsPagination = (query = {}) => {
  const errors = [];

  if (query.page !== undefined) {
    const rawPage = String(query.page).trim();
    if (!/^\d+$/.test(rawPage) || Number(rawPage) < 1) {
      errors.push({
        field: 'page',
        message: 'Page must be a positive integer greater than or equal to 1.',
      });
    }
  }

  if (query.limit !== undefined) {
    const rawLimit = String(query.limit).trim();
    const parsedLimit = Number(rawLimit);
    if (!/^\d+$/.test(rawLimit) || parsedLimit < 1 || parsedLimit > 100) {
      errors.push({
        field: 'limit',
        message: 'Limit must be a positive integer between 1 and 100.',
      });
    }
  }

  return errors;
};
