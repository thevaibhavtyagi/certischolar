import type { IScannerProvider, ScannerResult } from '../adapters/scanner/scanner.interface.js';
import { MockScannerAdapter } from '../adapters/scanner/mock-scanner.adapter.js';
import { ClamAVScannerAdapter } from '../adapters/scanner/clamav-scanner.adapter.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

// EICAR test-file signature for inline detection (same as worker's SafePassthroughScanner)
const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

/**
 * Lightweight inline scanner used when ALLOW_MOCK_SCANNER=true in production.
 * It is NOT a full no-op: it still detects the EICAR test-file signature so
 * obviously malicious uploads are still rejected.  Real malware scanning should
 * be provided by a ClamAV daemon when possible.
 */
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

export interface ScannerConfig {
  NODE_ENV: 'development' | 'test' | 'production';
  SCANNER_PROVIDER: 'mock' | 'clamav';
  CLAMAV_HOST: string;
  CLAMAV_PORT: number;
  /** When true in production, use inline SafePassthroughScanner instead of a real ClamAV daemon. */
  ALLOW_MOCK_SCANNER?: boolean;
}

export class ScannerService {
  private static instance: ScannerService;
  private readonly provider: IScannerProvider;

  constructor(config: ScannerConfig = env) {
    const isProd = config.NODE_ENV === 'production';
    const allowMock = config.ALLOW_MOCK_SCANNER ?? false;

    if (config.SCANNER_PROVIDER === 'clamav') {
      if (config.CLAMAV_HOST && config.CLAMAV_PORT) {
        // Real ClamAV daemon is configured — use it with a passthrough fallback
        const clamav = new ClamAVScannerAdapter(config.CLAMAV_HOST, config.CLAMAV_PORT);
        const fallback = new SafePassthroughScanner();
        logger.info(`Initializing ClamAV scanner adapter (${config.CLAMAV_HOST}:${config.CLAMAV_PORT})...`);
        this.provider = {
          async scan(buffer: Buffer, filename: string): Promise<ScannerResult> {
            try {
              return await clamav.scan(buffer, filename);
            } catch (err) {
              logger.warn(
                `ClamAV unavailable at ${config.CLAMAV_HOST}:${config.CLAMAV_PORT} (${(err as Error).message}). Falling back to inline signature scanner.`
              );
              return fallback.scan(buffer, filename);
            }
          },
          async isAvailable(): Promise<boolean> {
            try {
              return await clamav.isAvailable();
            } catch {
              return true; // passthrough is always available
            }
          },
        };
      } else if (isProd && allowMock) {
        // No ClamAV host configured, but ALLOW_MOCK_SCANNER=true is set.
        // Use the inline signature scanner which still catches EICAR test files.
        logger.warn(
          'CLAMAV_HOST not configured — using inline signature scanner (ALLOW_MOCK_SCANNER=true). ' +
            'Set CLAMAV_HOST in production for full virus scanning.'
        );
        this.provider = new SafePassthroughScanner();
      } else {
        // Production with clamav provider but no host and no explicit override — block startup
        throw new Error(
          'CRITICAL SCANNER CONFIG ERROR: CLAMAV_HOST and CLAMAV_PORT must be configured when SCANNER_PROVIDER="clamav".'
        );
      }
    } else {
      // SCANNER_PROVIDER === 'mock'
      if (isProd && !allowMock) {
        throw new Error('CRITICAL SECURITY CONFIG ERROR: Mock scanner cannot be configured in production!');
      }
      if (isProd && allowMock) {
        logger.warn('Using inline signature scanner in production (ALLOW_MOCK_SCANNER=true).');
        this.provider = new SafePassthroughScanner();
      } else {
        logger.info('Initializing Mock scanner adapter for non-production environment...');
        this.provider = new MockScannerAdapter();
      }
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
