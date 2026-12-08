import asyncHandler from '../utils/asyncHandler.js';
import * as doctorAssignmentService from '../services/doctorAssignment.service.js';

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
