import app from './app.js';
import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/prisma.js';

let server;

const startServer = async () => {
  try {
    await connectDatabase();
    console.log('Connected to PostgreSQL via Prisma.');

    server = app.listen(env.port, () => {
      console.log(`Sweety API server running in ${env.nodeEnv} mode on port ${env.port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    await disconnectDatabase();
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
