import crypto from 'node:crypto';
import path from 'node:path';
import { nanoid } from 'nanoid';

/**
 * Compute SHA-256 checksum for a file buffer
 */
export function computeChecksum(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Generate a signed URL token and expiration date for local document access
 */
export function generateSignedUrl(
  documentId: string,
  expiresInSeconds: number,
  secret: string
): { token: string; expiresAt: Date } {
  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
  const expiryTimestamp = expiresAt.getTime().toString();
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(`${documentId}:${expiryTimestamp}`)
    .digest('hex');

  const token = `${expiryTimestamp}.${hmac}`;
  return { token, expiresAt };
}

/**
 * Verify a signed URL token
 */
export function verifySignedUrl(documentId: string, token: string, secret: string): boolean {
  if (!token || !secret) {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [expiryTimestamp, receivedHmac] = parts;
  if (!expiryTimestamp || !receivedHmac) {
    return false;
  }

  const expiryTime = Number(expiryTimestamp);
  if (Number.isNaN(expiryTime) || Date.now() > expiryTime) {
    return false;
  }

  const expectedHmac = crypto
    .createHmac('sha256', secret)
    .update(`${documentId}:${expiryTimestamp}`)
    .digest('hex');

  try {
    const receivedBuf = Buffer.from(receivedHmac, 'hex');
    const expectedBuf = Buffer.from(expectedHmac, 'hex');

    if (receivedBuf.length !== expectedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(receivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Sanitize filename to prevent path traversal and ensure safe filesystem storage
 */
export function sanitizeFilename(filename: string): string {
  // Strip any leading directory components (both POSIX and Windows style)
  const baseName = path.basename(filename.replace(/\\/g, '/'));

  // Separate extension
  const ext = path.extname(baseName).toLowerCase();
  const nameWithoutExt = path.basename(baseName, ext);

  // Replace unsafe characters in filename
  const cleanBase = nameWithoutExt
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 80);

  const cleanExt = ext.replace(/[^a-zA-Z0-9.]/g, '').substring(0, 10);

  const sanitized = `${cleanBase || 'document'}${cleanExt}`;
  return sanitized;
}

/**
 * Generate a cryptographically secure random public ID
 */
export function generatePublicId(length = 21): string {
  return nanoid(length);
}
