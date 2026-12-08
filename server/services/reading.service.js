import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import {
  formatDuplicateSlotMessage,
  parseReadingDate,
} from '../validators/reading.validator.js';

const MAX_READINGS_PER_DAY = 4;

/**
 * Creates a new glucose reading for the authenticated patient inside a transaction.
 */
export const createReading = async (userId, { date, timeSlot, value }) => {
  const parsedDate = parseReadingDate(date);
  if (!parsedDate) {
    throw new AppError('Please select a valid reading date.', 400);
  }

  const numericValue = Number(value);

  try {
    return await prisma.$transaction(async (tx) => {
      const dailyCount = await tx.reading.count({
        where: {
          userId,
          date: parsedDate.date,
        },
      });

      if (dailyCount >= MAX_READINGS_PER_DAY) {
        throw new AppError('You can add only 4 readings per day.', 400);
      }

      const existingSlot = await tx.reading.findUnique({
        where: {
          userId_date_timeSlot: {
            userId,
            date: parsedDate.date,
            timeSlot,
          },
        },
        select: { id: true },
      });

      if (existingSlot) {
        throw new AppError(formatDuplicateSlotMessage(timeSlot), 409);
      }

      return tx.reading.create({
        data: {
          userId,
          date: parsedDate.date,
          timeSlot,
          value: numericValue,
        },
      });
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      throw new AppError(formatDuplicateSlotMessage(timeSlot), 409);
    }
    throw err;
  }
};

/**
 * Returns paginated glucose readings for the authenticated patient.
 * Sorted by date descending and creation time descending.
 */
export const getReadings = async (userId, { page = 1, limit = 20 } = {}) => {
  const skip = (page - 1) * limit;
  const where = { userId };

  const [readings, totalRecords] = await prisma.$transaction([
    prisma.reading.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.reading.count({ where }),
  ]);

  const totalPages = Math.ceil(totalRecords / limit);

  return {
    readings,
    currentPage: page,
    totalPages,
    totalRecords,
    limit,
  };
};

/**
 * Fetches a single reading and verifies ownership by the authenticated patient.
 */
export const getReadingById = async (userId, readingId) => {
  const reading = await prisma.reading.findUnique({
    where: { id: readingId },
  });

  if (!reading) {
    throw new AppError('Reading not found.', 404);
  }

  if (reading.userId !== userId) {
    throw new AppError('Access denied: you can only access your own readings.', 403);
  }

  return reading;
};

/**
 * Updates an existing glucose reading owned by the authenticated patient.
 */
export const updateReading = async (userId, readingId, updates) => {
  let targetSlotForConflict = updates.timeSlot;

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.reading.findUnique({
        where: { id: readingId },
      });

      if (!existing) {
        throw new AppError('Reading not found.', 404);
      }

      if (existing.userId !== userId) {
        throw new AppError('Access denied: you can only modify your own readings.', 403);
      }

      const nextDate =
        updates.date !== undefined ? parseReadingDate(updates.date)?.date : existing.date;
      if (!nextDate) {
        throw new AppError('Please select a valid reading date.', 400);
      }

      const nextTimeSlot =
        updates.timeSlot !== undefined ? updates.timeSlot : existing.timeSlot;
      const nextValue =
        updates.value !== undefined ? Number(updates.value) : existing.value;

      targetSlotForConflict = nextTimeSlot;

      const dateChanged = nextDate.getTime() !== existing.date.getTime();
      const slotChanged = nextTimeSlot !== existing.timeSlot;

      if (dateChanged) {
        const targetDayCount = await tx.reading.count({
          where: {
            userId,
            date: nextDate,
          },
        });

        if (targetDayCount >= MAX_READINGS_PER_DAY) {
          throw new AppError('You can add only 4 readings per day.', 400);
        }
      }

      if (dateChanged || slotChanged) {
        const conflicting = await tx.reading.findFirst({
          where: {
            userId,
            date: nextDate,
            timeSlot: nextTimeSlot,
            id: { not: readingId },
          },
          select: { id: true },
        });

        if (conflicting) {
          throw new AppError(formatDuplicateSlotMessage(nextTimeSlot), 409);
        }
      }

      return tx.reading.update({
        where: { id: readingId },
        data: {
          date: nextDate,
          timeSlot: nextTimeSlot,
          value: nextValue,
        },
      });
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      throw new AppError(formatDuplicateSlotMessage(targetSlotForConflict), 409);
    }
    throw err;
  }
};

/**
 * Deletes a glucose reading owned by the authenticated patient.
 */
export const deleteReading = async (userId, readingId) => {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.reading.findUnique({
      where: { id: readingId },
      select: { id: true, userId: true },
    });

    if (!existing) {
      throw new AppError('Reading not found.', 404);
    }

    if (existing.userId !== userId) {
      throw new AppError('Access denied: you can only delete your own readings.', 403);
    }

    await tx.reading.delete({
      where: { id: readingId },
    });
  });
};
