import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { env } from '../config/env.js';

export interface FileValidationResult {
  isValid: boolean;
  detectedMimeType?: string;
  detectedExtension?: string;
  fileSize: number;
  error?: string;
}

const MIME_EXTENSION_MAP: Record<string, string[]> = {
  'application/pdf': ['pdf'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
};

export class FileValidationService {
  private readonly allowedMimeTypes: string[];
  private readonly maxSizeBytes: number;

  constructor() {
    this.allowedMimeTypes = env.UPLOAD_ALLOWED_TYPES.split(',').map((t) => t.trim().toLowerCase());
    this.maxSizeBytes = env.UPLOAD_MAX_SIZE_MB * 1024 * 1024;
  }

  async validateFileContent(
    buffer: Buffer,
    reportedMimeType: string,
    filename: string
  ): Promise<FileValidationResult> {
    const fileSize = buffer.length;

    // 1. Check file is not empty
    if (fileSize === 0) {
      return {
        isValid: false,
        fileSize,
        error: 'Uploaded file is empty (0 bytes)',
      };
    }

    // 2. Check file size against limit
    if (fileSize > this.maxSizeBytes) {
      return {
        isValid: false,
        fileSize,
        error: `File size (${(fileSize / (1024 * 1024)).toFixed(2)} MB) exceeds maximum allowed limit of ${env.UPLOAD_MAX_SIZE_MB} MB`,
      };
    }

    // 3. Detect actual MIME type from magic bytes
    const detectedType = await fileTypeFromBuffer(buffer);
    if (!detectedType) {
      return {
        isValid: false,
        fileSize,
        error: 'Unable to determine file type from content inspection (unknown magic bytes)',
      };
    }

    const detectedMime = detectedType.mime.toLowerCase();
    const detectedExt = detectedType.ext.toLowerCase();
    const normalizedReported = reportedMimeType.trim().toLowerCase();

    // 4. Check file is in allowed types list
    if (!this.allowedMimeTypes.includes(detectedMime)) {
      return {
        isValid: false,
        detectedMimeType: detectedMime,
        detectedExtension: detectedExt,
        fileSize,
        error: `Detected MIME type '${detectedMime}' is not permitted. Allowed types: ${this.allowedMimeTypes.join(', ')}`,
      };
    }

    // 5. Verify detected type matches reported type
    // Handle jpeg/jpg equivalence
    const isJpegMatch =
      (detectedMime === 'image/jpeg' || detectedMime === 'image/jpg') &&
      (normalizedReported === 'image/jpeg' || normalizedReported === 'image/jpg');

    if (detectedMime !== normalizedReported && !isJpegMatch) {
      return {
        isValid: false,
        detectedMimeType: detectedMime,
        detectedExtension: detectedExt,
        fileSize,
        error: `Reported MIME type '${reportedMimeType}' does not match inspected MIME type '${detectedMime}'`,
      };
    }

    // 6. Verify file extension matches detected type
    const fileExt = path.extname(filename).toLowerCase().replace(/^\./, '');
    const validExtensions = MIME_EXTENSION_MAP[detectedMime] || [detectedExt];

    if (!fileExt || !validExtensions.includes(fileExt)) {
      return {
        isValid: false,
        detectedMimeType: detectedMime,
        detectedExtension: detectedExt,
        fileSize,
        error: `File extension '.${fileExt}' is incompatible with detected MIME type '${detectedMime}' (expected ${validExtensions.map((e) => `.${e}`).join(', ')})`,
      };
    }

    // Validation succeeded
    return {
      isValid: true,
      detectedMimeType: detectedMime,
      detectedExtension: detectedExt,
      fileSize,
    };
  }
}

export const fileValidationService = new FileValidationService();
