import asyncHandler from '../utils/asyncHandler.js';
import * as doctorAssignmentService from '../services/doctorAssignment.service.js';
import * as readingService from '../services/reading.service.js';
import * as reportService from '../services/report.service.js';

/**
 * GET /api/doctor/patients
 * Lists only patients assigned to the authenticated doctor.
 */
export const getAssignedPatients = asyncHandler(async (req, res) => {
  const patients = await doctorAssignmentService.getAssignedPatients(req.user.id);

  res.status(200).json({
    success: true,
    data: { patients },
  });
});

/**
 * GET /api/doctor/patients/:patientId
 * Retrieves an assigned patient's profile (guarded by requireAssignedPatient).
 */
export const getAssignedPatientById = (req, res) => {
  res.status(200).json({
    success: true,
    data: { patient: req.assignedPatient },
  });
};

/**
 * GET /api/doctor/patients/:patientId/readings
 * Retrieves paginated glucose readings for an assigned patient (read-only).
 */
export const getAssignedPatientReadings = asyncHandler(async (req, res) => {
  const page = req.query.page !== undefined ? Number(req.query.page) : 1;
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;

  const result = await readingService.getReadings(req.params.patientId, { page, limit });

  res.status(200).json({
    success: true,
    data: {
      patient: req.assignedPatient,
      ...result,
    },
  });
});

/**
 * GET /api/doctor/patients/:patientId/reports/daily
 */
export const getAssignedPatientDailyReport = asyncHandler(async (req, res) => {
  const report = await reportService.getDailyReport(req.params.patientId, req.query.date);

  res.status(200).json({
    success: true,
    data: {
      patient: req.assignedPatient,
      report,
    },
  });
});

/**
 * GET /api/doctor/patients/:patientId/reports/month-to-date
 */
export const getAssignedPatientMonthToDateReport = asyncHandler(async (req, res) => {
  const report = await reportService.getMonthToDateReport(req.params.patientId, req.query.date);

  res.status(200).json({
    success: true,
    data: {
      patient: req.assignedPatient,
      report,
    },
  });
});

/**
 * GET /api/doctor/patients/:patientId/reports/monthly
 */
export const getAssignedPatientMonthlyReport = asyncHandler(async (req, res) => {
  const report = await reportService.getMonthlyReport(req.params.patientId, req.query.date);

  res.status(200).json({
    success: true,
    data: {
      patient: req.assignedPatient,
      report,
    },
  });
});
