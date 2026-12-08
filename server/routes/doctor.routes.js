import { Router } from 'express';
import {
  getAssignedPatients,
  getAssignedPatientById,
} from '../controllers/doctor.controller.js';
import {
  authenticate,
  authorizeRoles,
  requireAssignedPatient,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate, authorizeRoles('DOCTOR'));

router.get('/patients', getAssignedPatients);
router.get('/patients/:patientId', requireAssignedPatient('patientId'), getAssignedPatientById);

export default router;
