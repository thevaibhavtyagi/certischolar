import { describe, it, expect } from 'vitest';
import { AppError } from '../utils/app-error.js';
import {
  computeChecksum,
  generatePublicId,
  generateSignedUrl,
  sanitizeFilename,
  verifySignedUrl,
} from '../utils/crypto.js';
import { fileValidationService } from '../services/file-validation.service.js';
import { MockScannerAdapter } from '../adapters/scanner/mock-scanner.adapter.js';

describe('Module M1 Unit Tests', () => {
  describe('AppError Utility', () => {
    it('creates operational errors with appropriate status codes', () => {
      const badReq = AppError.badRequest('Invalid payload', 'BAD_REQUEST', { field: 'email' });
      expect(badReq.statusCode).toBe(400);
      expect(badReq.code).toBe('BAD_REQUEST');
      expect(badReq.isOperational).toBe(true);
      expect(badReq.details).toEqual({ field: 'email' });

      const notFound = AppError.notFound('Missing resource');
      expect(notFound.statusCode).toBe(404);

      const forbidden = AppError.forbidden('Forbidden');
      expect(forbidden.statusCode).toBe(403);

      const conflict = AppError.conflict('Already exists');
      expect(conflict.statusCode).toBe(409);

      const tooLarge = AppError.tooLarge('File too big');
      expect(tooLarge.statusCode).toBe(413);
    });
  });

  describe('Crypto & Security Utilities', () => {
    it('computes consistent SHA-256 checksums', () => {
      const buffer = Buffer.from('certischolar-document-sample');
      const hash1 = computeChecksum(buffer);
      const hash2 = computeChecksum(buffer);
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
    });

    it('generates and verifies signed URL tokens', () => {
      const secret = 'my-super-secret-key-for-testing';
      const docId = 'doc_xyz123';
      const { token, expiresAt } = generateSignedUrl(docId, 60, secret);

      expect(token).toBeDefined();
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());

      const isValid = verifySignedUrl(docId, token, secret);
      expect(isValid).toBe(true);

      const isInvalidSecret = verifySignedUrl(docId, token, 'wrong-secret');
      expect(isInvalidSecret).toBe(false);

      const isInvalidDoc = verifySignedUrl('other_doc', token, secret);
      expect(isInvalidDoc).toBe(false);
    });

    it('sanitizes filenames and protects against path traversal', () => {
      expect(sanitizeFilename('../../../etc/passwd.pdf')).toBe('passwd.pdf');
      expect(sanitizeFilename('..\\..\\windows\\system32\\calc.png')).toBe('calc.png');
      expect(sanitizeFilename('my test certificate (1) [final].pdf')).toBe('my_test_certificate_1_final_.pdf');
    });

    it('generates random public IDs', () => {
      const id1 = generatePublicId();
      const id2 = generatePublicId();
      expect(id1).not.toBe(id2);
      expect(id1.length).toBeGreaterThanOrEqual(10);
    });
  });

  describe('File Validation Service', () => {
    it('rejects empty file buffers', async () => {
      const result = await fileValidationService.validateFileContent(
        Buffer.alloc(0),
        'application/pdf',
        'test.pdf'
      );
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('empty');
    });

    it('validates genuine PDF magic bytes', async () => {
      // Minimal PDF header: %PDF-1.4 ... %%EOF
      const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
      const result = await fileValidationService.validateFileContent(
        pdfBuffer,
        'application/pdf',
        'document.pdf'
      );
      expect(result.isValid).toBe(true);
      expect(result.detectedMimeType).toBe('application/pdf');
    });

    it('detects MIME spoofing (reported PDF but content is plain text)', async () => {
      const fakePdfBuffer = Buffer.from('Just plain text disguised as a PDF file.');
      const result = await fileValidationService.validateFileContent(
        fakePdfBuffer,
        'application/pdf',
        'fake.pdf'
      );
      expect(result.isValid).toBe(false);
    });

    it('detects extension and content mismatch', async () => {
      const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
      const result = await fileValidationService.validateFileContent(
        pdfBuffer,
        'application/pdf',
        'document.png' // wrong extension
      );
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('incompatible');
    });
  });

  describe('Mock Security Scanner Adapter', () => {
    const scanner = new MockScannerAdapter();

    it('flags EICAR test signature as infected', async () => {
      const eicarString = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
      const scanResult = await scanner.scan(Buffer.from(eicarString), 'eicar.com');

      expect(scanResult.clean).toBe(false);
      expect(scanResult.infected).toBe(true);
      expect(scanResult.virusName).toBe('EICAR-Test-Signature');
      expect(scanResult.provider).toBe('mock-scanner');
    });

    it('marks normal file contents as clean', async () => {
      const cleanBuffer = Buffer.from('Standard clean document content');
      const scanResult = await scanner.scan(cleanBuffer, 'marksheet.pdf');

      expect(scanResult.clean).toBe(true);
      expect(scanResult.infected).toBe(false);
      expect(scanResult.provider).toBe('mock-scanner');
    });
  });
});
