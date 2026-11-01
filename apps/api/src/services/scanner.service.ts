import type { IScannerProvider, ScannerResult } from '../adapters/scanner/scanner.interface.js';
import { MockScannerAdapter } from '../adapters/scanner/mock-scanner.adapter.js';
import { ClamAVScannerAdapter } from '../adapters/scanner/clamav-scanner.adapter.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export class ScannerService {
  private static instance: ScannerService;
  private readonly provider: IScannerProvider;

  private constructor() {
    if (env.SCANNER_PROVIDER === 'clamav') {
      logger.info('Initializing ClamAV scanner adapter...');
      this.provider = new ClamAVScannerAdapter(env.CLAMAV_HOST, env.CLAMAV_PORT);
    } else {
      if (env.NODE_ENV === 'production') {
        throw new Error('CRITICAL SECURITY CONFIG ERROR: Mock scanner cannot be configured in production!');
      }
      logger.info('Initializing Mock scanner adapter for non-production environment...');
      this.provider = new MockScannerAdapter();
    }
  }

  public static getInstance(): ScannerService {
    if (!ScannerService.instance) {
      ScannerService.instance = new ScannerService();
    }
    return ScannerService.instance;
  }

  async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
    return this.provider.scan(buffer, filename);
  }

  async isAvailable(): Promise<boolean> {
    return this.provider.isAvailable();
  }
}

export const scannerService = ScannerService.getInstance();
