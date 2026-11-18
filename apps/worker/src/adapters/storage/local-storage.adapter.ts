import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { IStorageProvider } from './storage.interface.js';
import { env } from '../../config/env.js';

export class LocalStorageAdapter implements IStorageProvider {
  private readonly basePath: string;
  private readonly secret: string;

  constructor(basePath?: string, secret?: string) {
    this.basePath = path.resolve(basePath || env.STORAGE_LOCAL_PATH || './storage');
    this.secret = secret || env.JWT_ACCESS_SECRET || 'certischolar-default-storage-secret';

    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }

    const quarantineDir = path.join(this.basePath, 'quarantine');
    const documentsDir = path.join(this.basePath, 'documents');
    if (!fs.existsSync(quarantineDir)) fs.mkdirSync(quarantineDir, { recursive: true });
    if (!fs.existsSync(documentsDir)) fs.mkdirSync(documentsDir, { recursive: true });
  }

  private resolvePath(key: string): string {
    const resolved = path.resolve(this.basePath, key);
    if (!resolved.startsWith(this.basePath)) {
      throw new Error(`Path traversal attempt detected: ${key}`);
    }
    if (fs.existsSync(resolved)) {
      return resolved;
    }
    const sanitizedKey = key.replace(/^[/\\]+/, '');
    const candidateFallbacks = [
      path.resolve(process.cwd(), '../../storage', sanitizedKey),
      path.resolve(process.cwd(), '../storage', sanitizedKey),
      path.resolve(process.cwd(), 'storage', sanitizedKey),
      path.join('C:\\C_certiScholar\\storage', sanitizedKey),
    ];
    for (const fb of candidateFallbacks) {
      if (fs.existsSync(fb)) {
        return fb;
      }
    }
    return resolved;
  }

  async upload(key: string, buffer: Buffer, _mimeType?: string): Promise<void> {
    const fullPath = this.resolvePath(key);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    await fs.promises.writeFile(fullPath, buffer);
  }

  async get(key: string): Promise<Buffer> {
    const fullPath = this.resolvePath(key);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Storage file not found: ${key}`);
    }
    return fs.promises.readFile(fullPath);
  }

  async move(sourceKey: string, destKey: string): Promise<void> {
    const srcPath = this.resolvePath(sourceKey);
    const dstPath = this.resolvePath(destKey);

    if (!fs.existsSync(srcPath)) {
      throw new Error(`Source storage file not found: ${sourceKey}`);
    }

    const dstDir = path.dirname(dstPath);
    if (!fs.existsSync(dstDir)) {
      fs.mkdirSync(dstDir, { recursive: true });
    }

    try {
      await fs.promises.rename(srcPath, dstPath);
    } catch {
      await fs.promises.copyFile(srcPath, dstPath);
      await fs.promises.unlink(srcPath);
    }
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolvePath(key);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  }

  async exists(key: string): Promise<boolean> {
    const fullPath = this.resolvePath(key);
    return fs.existsSync(fullPath);
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    const token = crypto
      .createHmac('sha256', this.secret)
      .update(`${key}:${expiresAt}`)
      .digest('hex');
    return `/api/v1/storage/signed?key=${encodeURIComponent(key)}&token=${token}&signature=${token}&expires=${expiresAt}`;
  }
}
