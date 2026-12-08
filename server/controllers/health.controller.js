import asyncHandler from '../utils/asyncHandler.js';
import * as healthService from '../services/health.service.js';

/**
 * GET /api/health
 * Returns API and PostgreSQL connection health status.
 */
export const getHealth = asyncHandler(async (_req, res) => {
  const health = await healthService.getHealthStatus();

  res.status(200).json({
    success: true,
    data: health,
  });
});
