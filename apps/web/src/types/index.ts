import {
  UserRole,
  DocumentStatus,
  DocumentType,
  DocumentCategory,
  ClassificationReviewReason,
  AuditAction,
  ScanResult,
  NotificationType,
  NotificationPriority,
  type NotificationItem,
  type NotificationListResponse,
  type ApiResponse,
} from '@certischolar/shared';

export {
  UserRole,
  DocumentStatus,
  DocumentType,
  DocumentCategory,
  ClassificationReviewReason,
  AuditAction,
  ScanResult,
  NotificationType,
  NotificationPriority,
  type NotificationItem,
  type NotificationListResponse,
  type ApiResponse,
};

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  phone?: string;
  department?: string;
  institution?: string;
  rollNumber?: string;
  mustChangePassword?: boolean;
  profileUpdateCount?: number;
  lastProfileUpdateDate?: string;
  dailyUpdatesRemaining?: number;
  createdAt?: string;
  updatedAt?: string;
  lastLogin?: string;
}

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
  department?: string;
  institution?: string;
  rollNumber?: string;
}

export interface UpdateProfileResponse {
  user: User;
  dailyUpdatesRemaining: number;
  dailyLimit: number;
  lastUpdated?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken?: string;
}

export interface DocumentItem {
  id: string;
  originalFilename: string;
  documentType: DocumentType;
  detectedCategory?: DocumentCategory;
  extractionProfileId?: string;
  classificationReviewReason?: ClassificationReviewReason;
  extractionReviewReason?: string;
  status: DocumentStatus;
  verificationStatus?: string;
  verificationResultId?: string;
  fileSizeBytes: number;
  mimeType: string;
  description?: string;
  storageKey?: string;
  checksum?: string;
  quarantineDetails?: {
    scanResult?: ScanResult | string;
    scannedAt?: string;
    virusInfo?: string;
  };
  uploadedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentListParams {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
}

export interface DocumentPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DocumentListResponse {
  documents: DocumentItem[];
  pagination: DocumentPaginationMeta;
}

export interface DocumentStatusResponse {
  id: string;
  status: DocumentStatus;
  originalFilename: string;
  documentType: DocumentType;
  fileSizeBytes: number;
  quarantineDetails?: {
    scanResult?: ScanResult | string;
    scannedAt?: string;
    virusInfo?: string;
  };
  updatedAt: string;
}

export interface DocumentAccessResponse {
  url?: string;
  accessUrl: string;
  expiresAt: string;
  accessType: 'view' | 'download';
  documentId?: string;
}
