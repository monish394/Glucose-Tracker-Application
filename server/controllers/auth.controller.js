import env from '../config/env.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getAuthCookieOptions, getClearCookieOptions } from '../utils/jwt.js';
import * as authService from '../services/auth.service.js';

/**
 * POST /api/auth/register
 * Registers a new PATIENT account and issues an HttpOnly JWT cookie.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const { user, token } = await authService.registerUser({ name, email, password });

  res.cookie(env.cookieName, token, getAuthCookieOptions());

  res.status(201).json({
    success: true,
    data: { user },
  });
});

/**
 * POST /api/auth/login
 * Authenticates credentials and sets an HttpOnly JWT cookie.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await authService.loginUser({ email, password });

  res.cookie(env.cookieName, token, getAuthCookieOptions());

  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * POST /api/auth/logout
 * Clears the authentication cookie.
 */
export const logout = (_req, res) => {
  res.clearCookie(env.cookieName, getClearCookieOptions());

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile without password hash.
 */
export const getMe = (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
};
