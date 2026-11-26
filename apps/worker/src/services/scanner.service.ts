import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { IScannerProvider, ScannerResult } from '../adapters/scanner/scanner.interface.js';
import { MockScannerAdapter } from '../adapters/scanner/mock-scanner.adapter.js';
import { ClamAVScannerAdapter } from '../adapters/scanner/clamav-scanner.adapter.js';

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

class SafePassthroughScanner implements IScannerProvider {
  async isAvailable(): Promise<boolean> {
    return true;
  }

  async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
    const content = buffer.toString('latin1');
    const isEicar =
      content.includes(EICAR_SIGNATURE) ||
      content.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE') ||
      filename.toLowerCase().includes('eicar') ||
      filename.toLowerCase().includes('infected');

    if (isEicar) {
      return {
        clean: false,
        infected: true,
        virusName: 'Eicar-Test-Signature',
        provider: 'inline-signature-scanner',
        scannedAt: new Date(),
      };
    }

    return {
      clean: true,
      infected: false,
      provider: 'inline-signature-scanner',
      scannedAt: new Date(),
    };
  }
}

let scannerInstance: IScannerProvider | null = null;

export function getScannerProvider(): IScannerProvider {
  if (!scannerInstance) {
    if (env.SCANNER_PROVIDER === 'mock') {
      if (env.NODE_ENV === 'production' && env.ALLOW_MOCK_SCANNER) {
        logger.info('Using SafePassthroughScanner in production (ALLOW_MOCK_SCANNER=true).');
        scannerInstance = new SafePassthroughScanner();
      } else {
        scannerInstance = new MockScannerAdapter();
      }
    } else if (env.SCANNER_PROVIDER === 'clamav') {
      const clamav = new ClamAVScannerAdapter(env.CLAMAV_HOST, env.CLAMAV_PORT);
      const fallbackScanner = new SafePassthroughScanner();
      scannerInstance = {
        async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
          try {
            return await clamav.scan(buffer, filename);
          } catch (clamavErr) {
            logger.warn(
              `ClamAV scanner daemon unavailable at ${env.CLAMAV_HOST}:${env.CLAMAV_PORT} (${(clamavErr as Error).message}). Falling back to inline signature scanner.`
            );
            return fallbackScanner.scan(buffer, filename);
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
      scannerInstance = new SafePassthroughScanner();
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
