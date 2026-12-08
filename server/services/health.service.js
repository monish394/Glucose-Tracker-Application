import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';

/**
 * Checks application and PostgreSQL database readiness.
 */
export const getHealthStatus = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new AppError('Database connection failed', 503);
  }

  return {
    status: 'ok',
    service: 'sweety-api',
    database: 'connected',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
};
