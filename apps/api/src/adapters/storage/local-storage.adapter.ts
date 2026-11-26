import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import type { IStorageProvider } from './storage.interface.js';
import { env } from '../../config/env.js';
import { generateSignedUrl } from '../../utils/crypto.js';
import { AppError } from '../../utils/app-error.js';
import { logger } from '../../config/logger.js';


export class LocalStorageAdapter implements IStorageProvider {
  private readonly basePath: string;
  private readonly secret: string;

  constructor(basePath?: string, secret?: string) {
    const configured = basePath || env.STORAGE_LOCAL_PATH;
    if (configured && path.isAbsolute(configured)) {
      this.basePath = path.resolve(configured);
    } else if (fs.existsSync('C:\\C_certiScholar\\storage')) {
      this.basePath = path.resolve('C:\\C_certiScholar\\storage');
    } else {
      this.basePath = path.resolve(configured || './storage');
    }
    this.secret = secret || env.JWT_ACCESS_SECRET || 'certischolar-default-storage-secret';

    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }

    const quarantineDir = path.join(this.basePath, 'quarantine');
    const documentsDir = path.join(this.basePath, 'documents');
    if (!fs.existsSync(quarantineDir)) fs.mkdirSync(quarantineDir, { recursive: true });
    if (!fs.existsSync(documentsDir)) fs.mkdirSync(documentsDir, { recursive: true });
  }

  private resolveWritePath(key: string): string {
    const rawSanitized = key.replace(/^[/\\]+/, '').replace(/\//g, path.sep);
    const strippedStorage = rawSanitized.replace(/^storage[/\\]+/, '');
    const normalizedBase = path.resolve(this.basePath);
    const primaryPath = path.resolve(normalizedBase, strippedStorage);

    if (!primaryPath.toLowerCase().startsWith(normalizedBase.toLowerCase())) {
      const altPath = path.resolve(normalizedBase, rawSanitized);
      if (!altPath.toLowerCase().startsWith(normalizedBase.toLowerCase())) {
        throw new Error(`Path traversal attempt detected: ${key}`);
      }
      return altPath;
    }
    return primaryPath;
  }

  private resolvePath(key: string): string {
    const primaryPath = this.resolveWritePath(key);
    if (fs.existsSync(primaryPath)) {
      return primaryPath;
    }

    const rawSanitized = key.replace(/^[/\\]+/, '').replace(/\//g, path.sep);
    const strippedStorage = rawSanitized.replace(/^storage[/\\]+/, '');
    const normalizedBase = path.resolve(this.basePath);

    const altPath = path.resolve(normalizedBase, rawSanitized);
    if (fs.existsSync(altPath)) {
      return altPath;
    }

    // Cross-package monorepo fallback: check root repository storage and package storages
    const candidateFallbacks = [
      path.resolve(process.cwd(), '../../storage', strippedStorage),
      path.resolve(process.cwd(), '../storage', strippedStorage),
      path.resolve(process.cwd(), 'storage', strippedStorage),
      path.resolve(process.cwd(), '../../storage', rawSanitized),
      path.resolve(process.cwd(), '../storage', rawSanitized),
      path.resolve(process.cwd(), 'storage', rawSanitized),
      path.join('C:\\C_certiScholar\\storage', strippedStorage),
      path.join('C:\\C_certiScholar\\storage', rawSanitized),
      path.join('C:\\C_certiScholar\\apps\\api\\storage', strippedStorage),
      path.join('C:\\C_certiScholar\\apps\\worker\\storage', strippedStorage),
    ];
    for (const fb of candidateFallbacks) {
      if (fs.existsSync(fb)) {
        return fb;
      }
    }

    // Check quarantine directory for matching publicId/filename
    const baseName = path.basename(strippedStorage, path.extname(strippedStorage));
    const quarantineRoots = [
      path.join(normalizedBase, 'quarantine'),
      'C:\\C_certiScholar\\storage\\quarantine',
      'C:\\C_certiScholar\\apps\\api\\storage\\quarantine',
      'C:\\C_certiScholar\\apps\\worker\\storage\\quarantine',
    ];
    for (const qRoot of quarantineRoots) {
      if (fs.existsSync(qRoot)) {
        const qSubdir = path.join(qRoot, baseName);
        if (fs.existsSync(qSubdir) && fs.statSync(qSubdir).isDirectory()) {
          const files = fs.readdirSync(qSubdir);
          if (files.length > 0 && files[0]) {
            return path.join(qSubdir, files[0]);
          }
        }
      }
    }

    return primaryPath;
  }

  private normalizeGridFsKeys(key: string): { normalizedKey: string; strippedKey: string } {
    const normalizedKey = key.replace(/\\/g, '/').replace(/^\/+/, '');
    const strippedKey = normalizedKey.replace(/^storage\/+/, '');
    return { normalizedKey, strippedKey };
  }

  private async syncToGridFS(key: string, buffer: Buffer, mimeType?: string): Promise<void> {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      if (env.NODE_ENV === 'production') {
        throw new Error('MongoDB connection is not ready for durable GridFS storage');
      }
      return;
    }

    try {
      const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'app_storage' });
      const { normalizedKey, strippedKey } = this.normalizeGridFsKeys(key);
      const existing = await bucket.find({ filename: { $in: [key, normalizedKey, strippedKey] } }).toArray();
      for (const file of existing) {
        await bucket.delete(file._id).catch(() => {});
      }
      const uploadStream = bucket.openUploadStream(strippedKey, {
        metadata: { mimeType: mimeType || 'application/octet-stream', updatedAt: new Date() },
      });
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error(`GridFS upload timed out for key: ${strippedKey}`));
        }, 30000);
        uploadStream.on('finish', () => {
          clearTimeout(timeout);
          resolve();
        });
        uploadStream.on('error', (err) => {
          clearTimeout(timeout);
          reject(err);
        });
        uploadStream.end(buffer);
      });
    } catch (err) {
      logger.error('Failed to sync file to MongoDB GridFS', {
        key,
        error: err instanceof Error ? err.message : String(err),
      });
      if (env.NODE_ENV === 'production') {
        throw err;
      }
    }
  }

  private async deleteFromGridFS(key: string): Promise<void> {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'app_storage' });
        const { normalizedKey, strippedKey } = this.normalizeGridFsKeys(key);
        const files = await bucket.find({ filename: { $in: [key, normalizedKey, strippedKey] } }).toArray();
        for (const file of files) {
          await bucket.delete(file._id).catch(() => {});
        }
      }
    } catch {
      // Non-fatal cleanup
    }
  }

  private async fetchFromGridFS(key: string): Promise<Buffer | null> {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'app_storage' });
        const { normalizedKey, strippedKey } = this.normalizeGridFsKeys(key);
        const files = await bucket
          .find({ filename: { $in: [key, normalizedKey, strippedKey] } })
          .sort({ uploadDate: -1 })
          .limit(1)
          .toArray();

        const targetFile = files?.[0];
        if (targetFile) {
          const downloadStream = bucket.openDownloadStream(targetFile._id);
          const chunks: Buffer[] = [];
          return new Promise<Buffer>((resolve, reject) => {
            const timeout = setTimeout(() => {
              reject(new Error(`GridFS download timed out for key: ${strippedKey}`));
            }, 30000);
            downloadStream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
            downloadStream.on('end', () => {
              clearTimeout(timeout);
              resolve(Buffer.concat(chunks));
            });
            downloadStream.on('error', (err) => {
              clearTimeout(timeout);
              reject(err);
            });
          });
        }
      }
    } catch (err) {
      logger.warn('Failed to fetch file from MongoDB GridFS', {
        key,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return null;
  }

  async upload(key: string, buffer: Buffer, mimeType?: string): Promise<void> {
    const fullPath = this.resolveWritePath(key);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    await fs.promises.writeFile(fullPath, buffer);
    await this.syncToGridFS(key, buffer, mimeType);
  }

  async get(key: string): Promise<Buffer> {
    const fullPath = this.resolvePath(key);
    if (fs.existsSync(fullPath)) {
      return fs.promises.readFile(fullPath);
    }

    // Attempt retrieval from MongoDB GridFS (durable store across restarts/deploys)
    const gridFsBuffer = await this.fetchFromGridFS(key);
    if (gridFsBuffer) {
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      await fs.promises.writeFile(fullPath, gridFsBuffer).catch(() => {});
      return gridFsBuffer;
    }

    throw AppError.notFound(`Storage file not found: ${key}`, 'FILE_NOT_FOUND');
  }

  async move(sourceKey: string, destKey: string): Promise<void> {
    const srcPath = this.resolvePath(sourceKey);
    const dstPath = this.resolveWritePath(destKey);

    let movedBuffer: Buffer | null = null;
    if (fs.existsSync(srcPath)) {
      movedBuffer = await fs.promises.readFile(srcPath);
      const dstDir = path.dirname(dstPath);
      if (!fs.existsSync(dstDir)) {
        fs.mkdirSync(dstDir, { recursive: true });
      }

      try {
        await fs.promises.rename(srcPath, dstPath);
      } catch {
        // Fallback for cross-device renames
        await fs.promises.copyFile(srcPath, dstPath);
        await fs.promises.unlink(srcPath).catch(() => {});
      }
    } else {
      // If not on local disk, fetch from GridFS
      movedBuffer = await this.fetchFromGridFS(sourceKey);
      if (movedBuffer) {
        const dstDir = path.dirname(dstPath);
        if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true });
        await fs.promises.writeFile(dstPath, movedBuffer);
      }
    }

    if (!movedBuffer) {
      // Check if destination already exists before failing
      if (await this.exists(destKey)) {
        return;
      }
      throw AppError.notFound(`Storage file not found during move: ${sourceKey}`, 'FILE_NOT_FOUND');
    }

    await this.syncToGridFS(destKey, movedBuffer);
    await this.deleteFromGridFS(sourceKey);
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolvePath(key);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath).catch(() => {});
    }

    await this.deleteFromGridFS(key);
  }

  async exists(key: string): Promise<boolean> {
    const fullPath = this.resolvePath(key);
    if (fs.existsSync(fullPath)) return true;

    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'app_storage' });
        const { normalizedKey, strippedKey } = this.normalizeGridFsKeys(key);
        const count = await bucket.find({ filename: { $in: [key, normalizedKey, strippedKey] } }).count();
        return count > 0;
      }
    } catch {
      return false;
    }

    return false;
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const { token, expiresAt } = generateSignedUrl(key, expiresInSeconds, this.secret);
    const rawUrl = env.API_URL || 'http://localhost:4000';
    const baseUrl = rawUrl.endsWith('/api/v1') ? rawUrl : `${rawUrl.replace(/\/+$/, '')}/api/v1`;
    return `${baseUrl}/documents/file?key=${encodeURIComponent(key)}&token=${token}&expires=${expiresAt.getTime()}`;
  }
}
