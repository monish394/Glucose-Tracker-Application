import asyncHandler from '../utils/asyncHandler.js';
import * as reportService from '../services/report.service.js';

/**
 * GET /api/reports/daily?date=YYYY-MM-DD
 */
export const getDailyReport = asyncHandler(async (req, res) => {
  const report = await reportService.getDailyReport(req.user.id, req.query.date);

  res.status(200).json({
    success: true,
    data: { report },
  });
});

/**
 * GET /api/reports/month-to-date?date=YYYY-MM-DD
 */
export const getMonthToDateReport = asyncHandler(async (req, res) => {
  const report = await reportService.getMonthToDateReport(req.user.id, req.query.date);

  res.status(200).json({
    success: true,
    data: { report },
  });
});

/**
 * GET /api/reports/monthly?date=YYYY-MM-DD
 */
export const getMonthlyReport = asyncHandler(async (req, res) => {
  const report = await reportService.getMonthlyReport(req.user.id, req.query.date);

  res.status(200).json({
    success: true,
    data: { report },
  });
});
