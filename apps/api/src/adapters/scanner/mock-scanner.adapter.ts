import type { IScannerProvider, ScannerResult } from './scanner.interface.js';
import { env } from '../../config/env.js';

// Standard EICAR Antivirus Test File signature
const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

export class MockScannerAdapter implements IScannerProvider {
  constructor() {
    if (env.NODE_ENV === 'production') {
      throw new Error('CRITICAL SECURITY ERROR: MockScannerAdapter cannot be instantiated in production mode.');
    }
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
    if (env.NODE_ENV === 'production') {
      throw new Error('CRITICAL SECURITY ERROR: MockScannerAdapter cannot be used in production mode.');
    }

    // Simulate real scan latency (100ms)
    await new Promise((resolve) => setTimeout(resolve, 100));

    const content = buffer.toString('latin1');
    const isEicarInfected =
      content.includes(EICAR_SIGNATURE) ||
      filename.toLowerCase().includes('eicar') ||
      filename.toLowerCase().includes('infected');

    if (isEicarInfected) {
      return {
        clean: false,
        infected: true,
        virusName: 'EICAR-Test-Signature',
        provider: 'mock-scanner',
        scannedAt: new Date(),
      };
    }

    return {
      clean: true,
      infected: false,
      provider: 'mock-scanner',
      scannedAt: new Date(),
    };
  }
}
