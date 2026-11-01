import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 5000;

export async function connectDatabase(): Promise<typeof mongoose> {
  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connection established successfully');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error:', { error: err.message });
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection lost. Awaiting reconnect...');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected successfully');
  });

  let currentAttempt = 1;

  while (currentAttempt <= MAX_RETRIES) {
    try {
      logger.info(`Connecting to MongoDB (attempt ${currentAttempt}/${MAX_RETRIES})...`);
      const conn = await mongoose.connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
        autoIndex: env.NODE_ENV !== 'production',
      });
      return conn;
    } catch (error) {
      const errMessage = error instanceof Error ? error.message : String(error);
      logger.error(`MongoDB connection failed (attempt ${currentAttempt}/${MAX_RETRIES}): ${errMessage}`);

      if (currentAttempt === MAX_RETRIES) {
        throw new Error(`Failed to connect to MongoDB after ${MAX_RETRIES} attempts: ${errMessage}`);
      }

      currentAttempt++;
      await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL_MS));
    }
  }

  throw new Error('Unexpected termination of MongoDB connection loop');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    logger.info('Closing MongoDB connection...');
    await mongoose.disconnect();
    logger.info('MongoDB connection closed cleanly');
  }
}
