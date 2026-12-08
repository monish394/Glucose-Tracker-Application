import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { PUBLIC_USER_SELECT } from './auth.service.js';

const ASSIGNMENT_INCLUDE = {
  doctor: { select: PUBLIC_USER_SELECT },
  patient: { select: PUBLIC_USER_SELECT },
};

/**
 * Assigns a PATIENT user to a DOCTOR user (admin-only operation).
 */
export const createAssignment = async ({ doctorId, patientId }) => {
  const [doctor, patient] = await Promise.all([
    prisma.user.findUnique({ where: { id: doctorId }, select: PUBLIC_USER_SELECT }),
    prisma.user.findUnique({ where: { id: patientId }, select: PUBLIC_USER_SELECT }),
  ]);

  if (!doctor) {
    throw new AppError('Doctor user not found', 404);
  }
  if (doctor.role !== 'DOCTOR') {
    throw new AppError('Assigned doctor must have the DOCTOR role', 400);
  }

  if (!patient) {
    throw new AppError('Patient user not found', 404);
  }
  if (patient.role !== 'PATIENT') {
    throw new AppError('Assigned patient must have the PATIENT role', 400);
  }

  const existing = await prisma.doctorPatient.findUnique({
    where: {
      doctorId_patientId: { doctorId, patientId },
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('Patient is already assigned to this doctor', 409);
  }

  return prisma.doctorPatient.create({
    data: { doctorId, patientId },
    include: ASSIGNMENT_INCLUDE,
  });
};

/**
 * Lists all doctor-patient assignments with safe user details.
 */
export const listAssignments = async () => {
  return prisma.doctorPatient.findMany({
    include: ASSIGNMENT_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
};

/**
 * Removes an existing doctor-patient assignment by assignment ID.
 */
export const removeAssignment = async (assignmentId) => {
  const existing = await prisma.doctorPatient.findUnique({
    where: { id: assignmentId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError('Doctor-patient assignment not found', 404);
  }

  await prisma.doctorPatient.delete({
    where: { id: assignmentId },
  });
};

/**
 * Lists patients assigned to a specific doctor.
 */
export const getAssignedPatients = async (doctorId) => {
  const assignments = await prisma.doctorPatient.findMany({
    where: { doctorId },
    include: {
      patient: { select: PUBLIC_USER_SELECT },
    },
    orderBy: { createdAt: 'desc' },
  });

  return assignments.map((item) => item.patient);
};

/**
 * Verifies a doctor has an active assignment to the target patient.
 */
export const verifyDoctorPatientAccess = async (doctorId, patientId) => {
  const assignment = await prisma.doctorPatient.findUnique({
    where: {
      doctorId_patientId: { doctorId, patientId },
    },
    include: {
      patient: { select: PUBLIC_USER_SELECT },
    },
  });

  if (!assignment) {
    throw new AppError('Access denied: patient is not assigned to this doctor', 403);
  }

  return assignment.patient;
};
