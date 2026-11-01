import type { IScannerProvider, ScannerResult } from './scanner.interface.js';

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

export class MockScannerAdapter implements IScannerProvider {
  constructor() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: MockScannerAdapter is strictly prohibited in production environments!');
    }
  }

  public async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: MockScannerAdapter cannot be invoked in production!');
    }

    // Simulate scanning processing latency (50ms)
    await new Promise((resolve) => setTimeout(resolve, 50));

    const content = buffer.toString('utf-8');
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

  public async isAvailable(): Promise<boolean> {
    if (process.env.NODE_ENV === 'production') {
      return false;
    }
    return true;
  }
}
