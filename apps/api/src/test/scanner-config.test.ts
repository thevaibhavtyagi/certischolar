import { describe, it, expect } from 'vitest';
import { parseEnvironment } from '../config/env.js';
import { ScannerService } from '../services/scanner.service.js';

describe('Scanner Environment & Production Configuration', () => {
  it('defaults to mock scanner with localhost ClamAV fallback in development and test', () => {
    const devResult = parseEnvironment({ NODE_ENV: 'development' });
    expect(devResult.success).toBe(true);
    if (devResult.success) {
      expect(devResult.data.SCANNER_PROVIDER).toBe('mock');
      expect(devResult.data.CLAMAV_HOST).toBe('localhost');
      expect(devResult.data.CLAMAV_PORT).toBe(3310);
    }

    const testResult = parseEnvironment({ NODE_ENV: 'test' });
    expect(testResult.success).toBe(true);
    if (testResult.success) {
      expect(testResult.data.SCANNER_PROVIDER).toBe('mock');
    }
  });

  it('defaults SCANNER_PROVIDER to clamav in production and requires CLAMAV_HOST', () => {
    const missingHostResult = parseEnvironment({ NODE_ENV: 'production' });
    expect(missingHostResult.success).toBe(false);
    if (!missingHostResult.success) {
      const formatted = JSON.stringify(missingHostResult.error.format());
      expect(formatted).toContain('CLAMAV_HOST');
    }
  });

  it('rejects SCANNER_PROVIDER=mock in production during env validation', () => {
    const result = parseEnvironment({
      NODE_ENV: 'production',
      SCANNER_PROVIDER: 'mock',
      CLAMAV_HOST: 'clamav.internal',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const formatted = JSON.stringify(result.error.format());
      expect(formatted).toContain('SCANNER_PROVIDER');
    }
  });

  it('accepts production config when ClamAV host and port are configured', () => {
    const result = parseEnvironment({
      NODE_ENV: 'production',
      SCANNER_PROVIDER: 'clamav',
      CLAMAV_HOST: 'clamav.internal',
      CLAMAV_PORT: '3310',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.SCANNER_PROVIDER).toBe('clamav');
      expect(result.data.CLAMAV_HOST).toBe('clamav.internal');
      expect(result.data.CLAMAV_PORT).toBe(3310);
    }
  });

  it('keeps the ScannerService security guard blocking mock scanner in production', () => {
    expect(
      () =>
        new ScannerService({
          NODE_ENV: 'production',
          SCANNER_PROVIDER: 'mock',
          CLAMAV_HOST: '',
          CLAMAV_PORT: 3310,
        })
    ).toThrow('CRITICAL SECURITY CONFIG ERROR: Mock scanner cannot be configured in production!');
  });

  it('throws a clear error if clamav is selected without CLAMAV_HOST', () => {
    expect(
      () =>
        new ScannerService({
          NODE_ENV: 'production',
          SCANNER_PROVIDER: 'clamav',
          CLAMAV_HOST: '',
          CLAMAV_PORT: 3310,
        })
    ).toThrow('CLAMAV_HOST and CLAMAV_PORT must be configured');
  });

  it('initializes ClamAV scanner in production when CLAMAV_HOST and CLAMAV_PORT are provided', () => {
    const service = new ScannerService({
      NODE_ENV: 'production',
      SCANNER_PROVIDER: 'clamav',
      CLAMAV_HOST: 'clamav.internal',
      CLAMAV_PORT: 3310,
    });
    expect(service).toBeInstanceOf(ScannerService);
  });

  it('allows Mock scanner in non-production environments', () => {
    const service = new ScannerService({
      NODE_ENV: 'test',
      SCANNER_PROVIDER: 'mock',
      CLAMAV_HOST: 'localhost',
      CLAMAV_PORT: 3310,
    });
    expect(service).toBeInstanceOf(ScannerService);
  });
});
