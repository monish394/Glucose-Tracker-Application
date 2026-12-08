import asyncHandler from '../utils/asyncHandler.js';
import * as doctorAssignmentService from '../services/doctorAssignment.service.js';

/**
 * POST /api/admin/doctor-assignments
 * Assigns a PATIENT user to a DOCTOR user.
 */
export const createDoctorAssignment = asyncHandler(async (req, res) => {
  const { doctorId, patientId } = req.body;
  const assignment = await doctorAssignmentService.createAssignment({ doctorId, patientId });

  res.status(201).json({
    success: true,
    data: { assignment },
  });
});

/**
 * GET /api/admin/doctor-assignments
 * Lists all doctor-patient assignments.
 */
export const listDoctorAssignments = asyncHandler(async (_req, res) => {
  const assignments = await doctorAssignmentService.listAssignments();

  res.status(200).json({
    success: true,
    data: { assignments },
  });
});

/**
 * DELETE /api/admin/doctor-assignments/:id
 * Removes a doctor-patient assignment by ID.
 */
export const deleteDoctorAssignment = asyncHandler(async (req, res) => {
  await doctorAssignmentService.removeAssignment(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Doctor-patient assignment removed successfully',
  });
});
