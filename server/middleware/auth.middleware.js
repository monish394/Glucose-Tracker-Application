import env from '../config/env.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAuthToken } from '../utils/jwt.js';
import * as authService from '../services/auth.service.js';
import * as doctorAssignmentService from '../services/doctorAssignment.service.js';

const extractToken = (req) => {
  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return bearerToken;
    }
  }

  return null;
};

/**
 * Verifies the JWT from HttpOnly cookie (or Bearer header) and attaches req.user.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    return next(new AppError('Authentication required: missing token', 401));
  }

  const decoded = verifyAuthToken(token);
  if (!decoded?.sub) {
    return next(new AppError('Invalid authentication token', 401));
  }

  let user;
  try {
    user = await authService.getUserById(decoded.sub);
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) {
      return next(new AppError('Authentication token is no longer valid', 401));
    }
    throw err;
  }

  req.user = user;
  return next();
});

/**
 * Restricts route access to users matching one of the allowed roles.
 */
export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(new AppError('Forbidden: insufficient permissions', 403));
  }

  return next();
};

/**
 * Ensures a DOCTOR user can only access patients explicitly assigned to them.
 */
export const requireAssignedPatient = (paramName = 'patientId') =>
  asyncHandler(async (req, _res, next) => {
    const patientId = req.params[paramName];
    const patient = await doctorAssignmentService.verifyDoctorPatientAccess(req.user.id, patientId);
    req.assignedPatient = patient;
    return next();
  });
