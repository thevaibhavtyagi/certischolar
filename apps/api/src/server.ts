import mongoose from 'mongoose';
import type { Server } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { connectRedis, disconnectRedis } from './config/redis.js';

async function cleanupLegacySeedDocuments(): Promise<void> {
  if (env.NODE_ENV === 'test' || mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return;
  }
  try {
    const db = mongoose.connection.db;
    const seedPublicIds = [
      'seed_marksheet_aarav_sharma',
      'seed_income_cert_aarav_sharma',
      'seed_identity_aarav_sharma',
    ];
    const docs = await db
      .collection('documents')
      .find({ publicId: { $in: seedPublicIds } })
      .project({ _id: 1 })
      .toArray();
    if (docs.length > 0) {
      const ids = docs.map((d) => d._id);
      await Promise.all([
        db.collection('documents').deleteMany({ _id: { $in: ids } }),
        db.collection('extractionresults').deleteMany({ documentId: { $in: ids } }),
        db.collection('ocrresults').deleteMany({ documentId: { $in: ids } }),
        db.collection('classificationresults').deleteMany({ documentId: { $in: ids } }),
        db.collection('academiccalculations').deleteMany({ documentId: { $in: ids } }),
        db.collection('verificationresults').deleteMany({ documentId: { $in: ids } }),
      ]);
      logger.info(`Cleaned up ${ids.length} legacy seeded document(s) from database.`);
    }
  } catch (err) {
    logger.warn('Legacy seed document cleanup skipped:', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

let server: Server | null = null;

async function startServer(): Promise<void> {
  try {
    logger.info('Starting CertiScholar API service...', {
      environment: env.NODE_ENV,
      port: env.API_PORT,
    });

    // 1. Connect to MongoDB
    await connectDatabase();
    await cleanupLegacySeedDocuments();

    // 2. Connect to Redis (optional/graceful in dev if not yet spun up)
    try {
      await connectRedis();
    } catch (redisErr) {
      const msg = redisErr instanceof Error ? redisErr.message : String(redisErr);
      logger.warn(`Redis initial connection warning: ${msg}. Will retry in background.`);
    }

    // 3. Initialize Express app and start listening
    const app = createApp();
    server = app.listen(env.API_PORT, () => {
      logger.info(`🚀 CertiScholar API listening at http://localhost:${env.API_PORT}`);
      logger.info(`Health check available at http://localhost:${env.API_PORT}/health`);
      logger.info(`API v1 base available at http://localhost:${env.API_PORT}/api/v1`);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Failed to start CertiScholar API: ${message}`, {
      stack: error instanceof Error ? error.stack : undefined,
    });
    process.exit(1);
  }
}

async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}. Initiating graceful shutdown...`);

  // Close HTTP server to stop accepting new requests
  if (server) {
    await new Promise<void>((resolve) => {
      server?.close((err) => {
        if (err) {
          logger.error('Error while closing HTTP server:', { error: err.message });
        } else {
          logger.info('HTTP server closed');
        }
        resolve();
      });
    });
  }

  // Disconnect MongoDB and Redis
  try {
    await disconnectDatabase();
    await disconnectRedis();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error(`Error during service disconnections: ${msg}`);
  }

  logger.info('Graceful shutdown complete. Exiting process.');
  process.exit(0);
}

// Signal listeners
process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));

// Uncaught exceptions & unhandled rejections
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', { message: error.message, stack: error.stack });
  void gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason: unknown) => {
  logger.error('Unhandled Rejection:', { reason });
  void gracefulShutdown('unhandledRejection');
});

// Start the server
void startServer();
