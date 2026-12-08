import { Router } from 'express';
import {
  createReading,
  deleteReading,
  getReadingById,
  getReadings,
  updateReading,
} from '../controllers/reading.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../validators/common.validator.js';
import {
  validateCreateReading,
  validateReadingIdParam,
  validateReadingsPagination,
  validateUpdateReading,
} from '../validators/reading.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles('PATIENT'));

router.get('/', validateQuery(validateReadingsPagination), getReadings);
router.post('/', validateBody(validateCreateReading), createReading);
router.get('/:id', validateParams(validateReadingIdParam), getReadingById);
router.put(
  '/:id',
  validateParams(validateReadingIdParam),
  validateBody(validateUpdateReading),
  updateReading
);
router.delete('/:id', validateParams(validateReadingIdParam), deleteReading);

export default router;
