import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LocalStorageAdapter } from './local-storage.adapter.js';

const TEST_DIR = path.resolve(process.cwd(), 'tmp-test-storage');

describe('LocalStorageAdapter', () => {
  let adapter: LocalStorageAdapter;

  beforeEach(() => {
    if (fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
    adapter = new LocalStorageAdapter(TEST_DIR, 'test-secret-key-12345');
  });

  afterEach(() => {
    if (fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  it('should initialize quarantine and documents directories', () => {
    expect(fs.existsSync(path.join(TEST_DIR, 'quarantine'))).toBe(true);
    expect(fs.existsSync(path.join(TEST_DIR, 'documents'))).toBe(true);
  });

  it('should upload and retrieve file buffer', async () => {
    const key = 'quarantine/sample-doc.pdf';
    const content = Buffer.from('%PDF-1.4 test document content');

    await adapter.upload(key, content, 'application/pdf');
    expect(await adapter.exists(key)).toBe(true);

    const retrieved = await adapter.get(key);
    expect(retrieved.toString('utf-8')).toBe(content.toString('utf-8'));
  });

  it('should move file from quarantine to permanent storage', async () => {
    const sourceKey = 'quarantine/upload_123.pdf';
    const destKey = 'documents/user1/doc_abc.pdf';
    const content = Buffer.from('important clean student transcript');

    await adapter.upload(sourceKey, content, 'application/pdf');
    expect(await adapter.exists(sourceKey)).toBe(true);

    await adapter.move(sourceKey, destKey);

    expect(await adapter.exists(sourceKey)).toBe(false);
    expect(await adapter.exists(destKey)).toBe(true);

    const movedContent = await adapter.get(destKey);
    expect(movedContent.toString('utf-8')).toBe(content.toString('utf-8'));
  });

  it('should delete file if exists', async () => {
    const key = 'quarantine/delete-me.pdf';
    await adapter.upload(key, Buffer.from('temp'), 'application/pdf');
    expect(await adapter.exists(key)).toBe(true);

    await adapter.delete(key);
    expect(await adapter.exists(key)).toBe(false);
  });

  it('should block path traversal attempts', async () => {
    const maliciousKey = '../../../../etc/passwd';
    await expect(adapter.upload(maliciousKey, Buffer.from('hack'), 'text/plain')).rejects.toThrow(
      /path traversal/i
    );
  });

  it('should generate valid signed URL', async () => {
    const key = 'documents/user1/doc.pdf';
    const signedUrl = await adapter.getSignedUrl(key, 300);

    expect(signedUrl).toContain('/api/v1/storage/signed?');
    expect(signedUrl).toContain(`key=${encodeURIComponent(key)}`);
    expect(signedUrl).toContain('expires=');
    expect(signedUrl).toContain('signature=');
  });
});
