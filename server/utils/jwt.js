import jwt from 'jsonwebtoken';
import env from '../config/env.js';

/**
 * Signs a JWT containing the user ID (sub) and role.
 */
export const signAuthToken = ({ userId, role }) => {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }

  return jwt.sign({ sub: userId, role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

/**
 * Verifies a JWT and returns its decoded payload.
 */
export const verifyAuthToken = (token) => {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }

  return jwt.verify(token, env.jwtSecret);
};

/**
 * Returns cookie attributes for issuing HttpOnly JWT cookies.
 */
export const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  maxAge: env.cookieMaxAgeMs,
  path: '/',
});

/**
 * Returns cookie attributes for clearing the HttpOnly JWT cookie.
 */
export const getClearCookieOptions = () => ({
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/',
});
