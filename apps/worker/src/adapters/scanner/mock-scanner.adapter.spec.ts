import { describe, it, expect, afterEach } from 'vitest';
import { MockScannerAdapter } from './mock-scanner.adapter.js';

describe('MockScannerAdapter', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('should return clean for safe buffer', async () => {
    process.env.NODE_ENV = 'development';
    const scanner = new MockScannerAdapter();

    const buffer = Buffer.from('%PDF-1.4 standard student certificate content');
    const result = await scanner.scan(buffer, 'marksheet.pdf');

    expect(result.clean).toBe(true);
    expect(result.infected).toBe(false);
    expect(result.provider).toBe('mock-scanner');
    expect(result.scannedAt).toBeInstanceOf(Date);
  });

  it('should detect EICAR virus signature and flag as infected', async () => {
    process.env.NODE_ENV = 'development';
    const scanner = new MockScannerAdapter();

    const eicarBuffer = Buffer.from(
      'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
    );
    const result = await scanner.scan(eicarBuffer, 'suspicious.pdf');

    expect(result.clean).toBe(false);
    expect(result.infected).toBe(true);
    expect(result.virusName).toBe('Eicar-Test-Signature');
    expect(result.provider).toBe('mock-scanner');
  });

  it('should flag file as infected if filename contains eicar or infected', async () => {
    process.env.NODE_ENV = 'development';
    const scanner = new MockScannerAdapter();

    const buffer = Buffer.from('some content');
    const result = await scanner.scan(buffer, 'eicar_sample.pdf');

    expect(result.clean).toBe(false);
    expect(result.infected).toBe(true);
  });

  it('should throw fatal error if instantiated in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => new MockScannerAdapter()).toThrow(/strictly prohibited in production/i);
  });
});
