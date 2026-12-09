import { Router } from 'express';
import {
  getAssignedPatients,
  getAssignedPatientById,
  getAssignedPatientReadings,
  getAssignedPatientDailyReport,
  getAssignedPatientMonthToDateReport,
  getAssignedPatientMonthlyReport,
} from '../controllers/doctor.controller.js';
import {
  authenticate,
  authorizeRoles,
  requireAssignedPatient,
} from '../middleware/auth.middleware.js';
import { validateQuery } from '../validators/common.validator.js';
import { validateReadingsPagination } from '../validators/reading.validator.js';
import { validateReportDateQuery } from '../validators/report.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles('DOCTOR'));

router.get('/patients', getAssignedPatients);
router.get('/patients/:patientId', requireAssignedPatient('patientId'), getAssignedPatientById);
router.get(
  '/patients/:patientId/readings',
  requireAssignedPatient('patientId'),
  validateQuery(validateReadingsPagination),
  getAssignedPatientReadings
);
router.get(
  '/patients/:patientId/reports/daily',
  requireAssignedPatient('patientId'),
  validateQuery(validateReportDateQuery),
  getAssignedPatientDailyReport
);
router.get(
  '/patients/:patientId/reports/month-to-date',
  requireAssignedPatient('patientId'),
  validateQuery(validateReportDateQuery),
  getAssignedPatientMonthToDateReport
);
router.get(
  '/patients/:patientId/reports/monthly',
  requireAssignedPatient('patientId'),
  validateQuery(validateReportDateQuery),
  getAssignedPatientMonthlyReport
);

export default router;
