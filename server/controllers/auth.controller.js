import asyncHandler from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

/**
 * POST /api/auth/register
 * Registers a new PATIENT account without starting an authenticated session.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const { user } = await authService.registerUser({ name, email, password });

  res.status(201).json({
    success: true,
    data: { user },
  });
});

/**
 * POST /api/auth/login
 * Authenticates credentials and returns the user profile with a signed JWT token.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await authService.loginUser({ email, password });

  res.status(200).json({
    success: true,
    data: { user, token },
  });
});

/**
 * POST /api/auth/logout
 * Stateless JWT logout acknowledgement. Client discards the stored token.
 */
export const logout = (_req, res) => {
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
