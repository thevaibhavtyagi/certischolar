import type { IStorageProvider } from '../adapters/storage/storage.interface.js';
import { LocalStorageAdapter } from '../adapters/storage/local-storage.adapter.js';
import { S3StorageAdapter } from '../adapters/storage/s3-storage.adapter.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export class StorageService {
  private static instance: StorageService;
  private readonly provider: IStorageProvider;

  private constructor() {
    if (env.STORAGE_PROVIDER === 's3') {
      logger.info('Initializing S3 storage adapter...');
      this.provider = new S3StorageAdapter();
    } else {
      logger.info('Initializing Local storage adapter...');
      this.provider = new LocalStorageAdapter();
    }
  }

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  async uploadToQuarantine(key: string, buffer: Buffer, mimeType: string): Promise<void> {
    const quarantineKey = key.startsWith('quarantine/') ? key : `quarantine/${key}`;
    await this.provider.upload(quarantineKey, buffer, mimeType);
  }

  async moveToStorage(quarantineKey: string, storageKey: string): Promise<void> {
    // Normalise – never double-prefix
    const qKey = quarantineKey.startsWith('quarantine/')
      ? quarantineKey
      : `quarantine/${quarantineKey}`;
    // storageKey passed in is already `documents/<userId>/<publicId>.ext` – do NOT add another prefix
    const sKey = storageKey;
    await this.provider.move(qKey, sKey);
  }

  async getFile(key: string): Promise<Buffer> {
    return this.provider.get(key);
  }

  async deleteFile(key: string): Promise<void> {
    await this.provider.delete(key);
  }

  async fileExists(key: string): Promise<boolean> {
    return this.provider.exists(key);
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    return this.provider.getSignedUrl(key, expiresInSeconds);
  }
}

export const storageService = StorageService.getInstance();
