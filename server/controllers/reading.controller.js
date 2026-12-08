import asyncHandler from '../utils/asyncHandler.js';
import * as readingService from '../services/reading.service.js';

/**
 * GET /api/readings
 * Lists paginated readings for the authenticated patient.
 */
export const getReadings = asyncHandler(async (req, res) => {
  const page = req.query.page !== undefined ? Number(req.query.page) : 1;
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;

  const result = await readingService.getReadings(req.user.id, { page, limit });

  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * POST /api/readings
 * Creates a glucose reading for the authenticated patient.
 */
export const createReading = asyncHandler(async (req, res) => {
  const { date, timeSlot, value } = req.body;
  const reading = await readingService.createReading(req.user.id, {
    date,
    timeSlot,
    value,
  });

  res.status(201).json({
    success: true,
    data: { reading },
  });
});

/**
 * GET /api/readings/:id
 * Retrieves a single glucose reading owned by the authenticated patient.
 */
export const getReadingById = asyncHandler(async (req, res) => {
  const reading = await readingService.getReadingById(req.user.id, req.params.id);

  res.status(200).json({
    success: true,
    data: { reading },
  });
});

/**
 * PUT /api/readings/:id
 * Updates a single glucose reading owned by the authenticated patient.
 */
export const updateReading = asyncHandler(async (req, res) => {
  const { date, timeSlot, value } = req.body;
  const reading = await readingService.updateReading(req.user.id, req.params.id, {
    ...(date !== undefined && { date }),
    ...(timeSlot !== undefined && { timeSlot }),
    ...(value !== undefined && { value }),
  });

  res.status(200).json({
    success: true,
    data: { reading },
  });
});

/**
 * DELETE /api/readings/:id
 * Deletes a single glucose reading owned by the authenticated patient.
 */
export const deleteReading = asyncHandler(async (req, res) => {
  await readingService.deleteReading(req.user.id, req.params.id);

  res.status(200).json({
    success: true,
    message: 'Reading deleted successfully',
  });
});
