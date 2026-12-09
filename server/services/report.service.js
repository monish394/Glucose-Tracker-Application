import prisma from '../config/prisma.js';
import { resolveReportDate } from '../validators/report.validator.js';

const SLOT_ORDER = {
  MORNING: 1,
  AFTER_BREAKFAST: 2,
  AFTER_LUNCH: 3,
  AFTER_DINNER: 4,
};

const formatUtcDate = (date) => date.toISOString().slice(0, 10);

/**
 * Computes UTC Date boundaries for daily, month-to-date, and previous-calendar-month reports.
 * Properly handles year rollovers (Jan -> Dec) and leap years (e.g. Mar -> Feb 29).
 */
export const getReportDateRange = (period, rawDate) => {
  const parsed = resolveReportDate(rawDate);
  const year = parsed.date.getUTCFullYear();
  const monthIndex = parsed.date.getUTCMonth(); // 0-11

  if (period === 'daily') {
    return {
      startDate: parsed.date,
      endDate: parsed.date,
      startDateStr: parsed.dateStr,
      endDateStr: parsed.dateStr,
    };
  }

  if (period === 'month-to-date') {
    const startDate = new Date(Date.UTC(year, monthIndex, 1));
    return {
      startDate,
      endDate: parsed.date,
      startDateStr: formatUtcDate(startDate),
      endDateStr: parsed.dateStr,
    };
  }

  if (period === 'monthly') {
    const prevYear = monthIndex === 0 ? year - 1 : year;
    const prevMonthIndex = monthIndex === 0 ? 11 : monthIndex - 1;
    const startDate = new Date(Date.UTC(prevYear, prevMonthIndex, 1));
    const endDate = new Date(Date.UTC(prevYear, prevMonthIndex + 1, 0));

    return {
      startDate,
      endDate,
      startDateStr: formatUtcDate(startDate),
      endDateStr: formatUtcDate(endDate),
    };
  }

  throw new Error(`Unsupported report period: ${period}`);
};

/**
 * Reusable aggregation calculator using PostgreSQL DATE filtering via Prisma.
 * Average is computed over total readings (not number of days) and rounded to 1 decimal.
 */
export const calculateReportSummary = async (userId, startDate, endDate, emptyMessage) => {
  const where = {
    userId,
    date:
      startDate.getTime() === endDate.getTime()
        ? startDate
        : {
            gte: startDate,
            lte: endDate,
          },
  };

  const agg = await prisma.reading.aggregate({
    where,
    _max: { value: true },
    _min: { value: true },
    _avg: { value: true },
    _count: { _all: true },
  });

  const totalReadings = agg._count._all;

  if (totalReadings === 0) {
    return {
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
      message: emptyMessage,
    };
  }

  return {
    totalReadings,
    highest: agg._max.value,
    lowest: agg._min.value,
    average: Number(Number(agg._avg.value).toFixed(1)),
    message: null,
  };
};

/**
 * Generates a daily glucose report with summary stats and individual time-slot readings.
 */
export const getDailyReport = async (userId, rawDate) => {
  const { startDate, endDate, startDateStr } = getReportDateRange('daily', rawDate);

  const [summary, readings] = await Promise.all([
    calculateReportSummary(
      userId,
      startDate,
      endDate,
      `No glucose readings recorded for ${startDateStr}.`
    ),
    prisma.reading.findMany({
      where: {
        userId,
        date: startDate,
      },
      select: {
        id: true,
        date: true,
        timeSlot: true,
        value: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  ]);

  const sortedReadings = [...readings].sort(
    (a, b) => (SLOT_ORDER[a.timeSlot] ?? 99) - (SLOT_ORDER[b.timeSlot] ?? 99)
  );

  return {
    period: 'daily',
    date: startDateStr,
    startDate: startDateStr,
    endDate: startDateStr,
    ...summary,
    readings: sortedReadings,
  };
};

/**
 * Generates a month-to-date glucose report (1st of selected month through selected date).
 */
export const getMonthToDateReport = async (userId, rawDate) => {
  const { startDate, endDate, startDateStr, endDateStr } = getReportDateRange(
    'month-to-date',
    rawDate
  );

  const summary = await calculateReportSummary(
    userId,
    startDate,
    endDate,
    `No glucose readings recorded between ${startDateStr} and ${endDateStr}.`
  );

  return {
    period: 'month-to-date',
    startDate: startDateStr,
    endDate: endDateStr,
    ...summary,
  };
};

/**
 * Generates a monthly glucose report covering the entire previous calendar month.
 */
export const getMonthlyReport = async (userId, rawDate) => {
  const { startDate, endDate, startDateStr, endDateStr } = getReportDateRange('monthly', rawDate);

  const summary = await calculateReportSummary(
    userId,
    startDate,
    endDate,
    `No glucose readings recorded for ${startDateStr.slice(0, 7)} (${startDateStr} to ${endDateStr}).`
  );

  return {
    period: 'monthly',
    startDate: startDateStr,
    endDate: endDateStr,
    ...summary,
  };
};
