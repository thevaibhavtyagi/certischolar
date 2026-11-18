import { env } from '../config/env.js';
import type { IScannerProvider } from '../adapters/scanner/scanner.interface.js';
import { MockScannerAdapter } from '../adapters/scanner/mock-scanner.adapter.js';
import { ClamAVScannerAdapter } from '../adapters/scanner/clamav-scanner.adapter.js';

let scannerInstance: IScannerProvider | null = null;

export function getScannerProvider(): IScannerProvider {
  if (!scannerInstance) {
    if (env.SCANNER_PROVIDER === 'mock') {
      if (env.NODE_ENV === 'production' && !env.ALLOW_MOCK_SCANNER) {
        throw new Error('FATAL: Mock scanner is strictly prohibited in production environment!');
      }
      scannerInstance = new MockScannerAdapter();
    } else if (env.SCANNER_PROVIDER === 'clamav') {
      scannerInstance = new ClamAVScannerAdapter(env.CLAMAV_HOST, env.CLAMAV_PORT);
    } else {
      throw new Error(`Unsupported SCANNER_PROVIDER: "${env.SCANNER_PROVIDER}"`);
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
