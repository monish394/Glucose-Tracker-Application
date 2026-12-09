import { Router } from 'express';
import {
  getAssignedPatients,
  getAssignedPatientById,
  getAssignedPatientReadings,
} from '../controllers/doctor.controller.js';
import {
  authenticate,
  authorizeRoles,
  requireAssignedPatient,
} from '../middleware/auth.middleware.js';
import { validateQuery } from '../validators/common.validator.js';
import { validateReadingsPagination } from '../validators/reading.validator.js';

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

export default router;
