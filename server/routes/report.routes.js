import { Router } from 'express';
import {
  getDailyReport,
  getMonthToDateReport,
  getMonthlyReport,
} from '../controllers/report.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateQuery } from '../validators/common.validator.js';
import { validateReportDateQuery } from '../validators/report.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles('PATIENT'));

router.get('/daily', validateQuery(validateReportDateQuery), getDailyReport);
router.get('/month-to-date', validateQuery(validateReportDateQuery), getMonthToDateReport);
router.get('/monthly', validateQuery(validateReportDateQuery), getMonthlyReport);

export default router;
