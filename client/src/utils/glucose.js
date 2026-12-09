export const TIME_SLOTS = [
  { value: 'MORNING', label: 'Morning (Fasting)' },
  { value: 'AFTER_BREAKFAST', label: 'After breakfast' },
  { value: 'AFTER_LUNCH', label: 'After lunch' },
  { value: 'AFTER_DINNER', label: 'After dinner' },
];

export const SLOT_LABELS = {
  MORNING: 'Morning',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

export const SLOT_ORDER = {
  MORNING: 1,
  AFTER_BREAKFAST: 2,
  AFTER_LUNCH: 3,
  AFTER_DINNER: 4,
};

export const getTodayDateStr = () => new Date().toISOString().slice(0, 10);

export const getMonthBoundsFromDate = (dateStr) => {
  const safeDate = dateStr || getTodayDateStr();
  const [yearStr, monthStr] = safeDate.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const start = new Date(Date.UTC(year, monthIndex, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(year, monthIndex + 1, 0)).toISOString().slice(0, 10);
  return { startDate: start, endDate: end, monthLabel: `${yearStr}-${monthStr}` };
};

export const extractApiErrorMessage = (err, fallbackMessage) => {
  const details = err?.response?.data?.details;
  if (Array.isArray(details) && details[0]?.message) {
    return details[0].message;
  }
  return err?.response?.data?.message || fallbackMessage;
};

export const sortReadingsChronologically = (readings = []) => {
  return [...readings].sort((a, b) => {
    const dateA = String(a.date).slice(0, 10);
    const dateB = String(b.date).slice(0, 10);
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return (SLOT_ORDER[a.timeSlot] ?? 99) - (SLOT_ORDER[b.timeSlot] ?? 99);
  });
};
