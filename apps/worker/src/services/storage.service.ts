import { env } from '../config/env.js';
import type { IStorageProvider } from '../adapters/storage/storage.interface.js';
import { LocalStorageAdapter } from '../adapters/storage/local-storage.adapter.js';

let storageInstance: IStorageProvider | null = null;

export function getStorageProvider(): IStorageProvider {
  if (!storageInstance) {
    if (env.STORAGE_PROVIDER === 'local') {
      storageInstance = new LocalStorageAdapter(env.STORAGE_LOCAL_PATH, env.JWT_ACCESS_SECRET);
    } else {
      // For future or fallback: default to local storage
      storageInstance = new LocalStorageAdapter(env.STORAGE_LOCAL_PATH, env.JWT_ACCESS_SECRET);
    }
  }

  return storageInstance;
}

/**
 * Resets the storage singleton (useful for testing)
 */
export function resetStorageProvider(): void {
  storageInstance = null;
}
