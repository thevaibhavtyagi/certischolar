export interface IStorageProvider {
  upload(key: string, buffer: Buffer, mimeType?: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  move(sourceKey: string, destKey: string): Promise<void>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string>;
}

