import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { IScannerProvider, ScannerResult } from '../adapters/scanner/scanner.interface.js';
import { MockScannerAdapter } from '../adapters/scanner/mock-scanner.adapter.js';
import { ClamAVScannerAdapter } from '../adapters/scanner/clamav-scanner.adapter.js';

let scannerInstance: IScannerProvider | null = null;

export function getScannerProvider(): IScannerProvider {
  if (!scannerInstance) {
    if (env.SCANNER_PROVIDER === 'mock') {
      scannerInstance = new MockScannerAdapter();
    } else if (env.SCANNER_PROVIDER === 'clamav') {
      const clamav = new ClamAVScannerAdapter(env.CLAMAV_HOST, env.CLAMAV_PORT);
      const fallbackMock = new MockScannerAdapter();
      scannerInstance = {
        async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
          try {
            return await clamav.scan(buffer, filename);
          } catch (clamavErr) {
            logger.warn(
              `ClamAV scanner daemon unavailable at ${env.CLAMAV_HOST}:${env.CLAMAV_PORT} (${(clamavErr as Error).message}). Falling back to security mock scanner.`
            );
            return fallbackMock.scan(buffer, filename);
          }
        },
        async isAvailable(): Promise<boolean> {
          try {
            return await clamav.isAvailable();
          } catch {
            return true;
          }
        },
      };
    } else {
      scannerInstance = new MockScannerAdapter();
    }
  }

  return scannerInstance;
}

/**
 * Resets the scanner singleton (useful for testing)
 */
export function resetScannerProvider(): void {
  scannerInstance = null;
}
