import { logger } from './config/logger.js';
import { connectDatabase } from './config/database.js';
import { startScanDocumentWorker } from './processors/scan-document.processor.js';

async function bootstrap() {
  logger.info('Starting CertiScholar Background Worker Service (Module M1)...');
  await connectDatabase();
  const scanWorker = startScanDocumentWorker();

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down workers gracefully...`);
    await scanWorker.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  logger.error('Worker service failed to start:', error);
  process.exit(1);
});
