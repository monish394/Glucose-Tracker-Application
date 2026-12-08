import { Router } from 'express';
import {
  createDoctorAssignment,
  listDoctorAssignments,
  deleteDoctorAssignment,
} from '../controllers/admin.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateBody } from '../validators/common.validator.js';
import { validateDoctorAssignment } from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles('ADMIN'));

router.get('/doctor-assignments', listDoctorAssignments);
router.post(
  '/doctor-assignments',
  validateBody(validateDoctorAssignment),
  createDoctorAssignment
);
router.delete('/doctor-assignments/:id', deleteDoctorAssignment);

export default router;
