import { PrismaClient } from '@prisma/client';
import env from './env.js';

const prisma = new PrismaClient({
  log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
});

/**
 * Establishes and verifies the PostgreSQL connection via Prisma.
 */
export const connectDatabase = async () => {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
};

/**
 * Gracefully closes the Prisma database connection pool.
 */
export const disconnectDatabase = async () => {
  await prisma.$disconnect();
};

export default prisma;
