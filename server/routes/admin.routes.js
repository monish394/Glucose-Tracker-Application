import { Router } from 'express';
import {
  createDoctorAssignment,
  listDoctorAssignments,
  deleteDoctorAssignment,
  listUsers,
  createUser,
} from '../controllers/admin.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateBody } from '../validators/common.validator.js';
import {
  validateAdminCreateUser,
  validateDoctorAssignment,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles('ADMIN'));

router.get('/users', listUsers);
router.post('/users', validateBody(validateAdminCreateUser), createUser);
router.get('/doctor-assignments', listDoctorAssignments);
router.post(
  '/doctor-assignments',
  validateBody(validateDoctorAssignment),
  createDoctorAssignment
);
router.delete('/doctor-assignments/:id', deleteDoctorAssignment);

export default router;
