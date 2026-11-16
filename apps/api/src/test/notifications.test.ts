import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import {
  NotificationType,
  NotificationPriority,
  UserRole,
} from '@certischolar/shared';
import { notificationService } from '../services/notification.service.js';
import { Notification } from '../models/notification.model.js';
import { User } from '../models/user.model.js';

describe('Notification Service Unit Tests (EduRev Section 11)', () => {
  const mockRecipientId = '507f1f77bcf86cd799439001';
  const mockOfficerId = '507f1f77bcf86cd799439003';
  const mockNotifId = '507f1f77bcf86cd799439099';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createNotification', () => {
    it('creates and formats an individual targeted notification', async () => {
      const mockCreated = {
        _id: new mongoose.Types.ObjectId(mockNotifId),
        recipientId: new mongoose.Types.ObjectId(mockRecipientId),
        actorId: new mongoose.Types.ObjectId(mockOfficerId),
        type: NotificationType.DOCUMENT_APPROVED,
        title: 'Document Approved',
        message: 'Your marksheet has been approved.',
        link: '/documents',
        priority: NotificationPriority.HIGH,
        isRead: false,
        metadata: { docId: 'doc_123' },
        createdAt: new Date('2026-11-16T10:00:00Z'),
      };

      // Mock readyState as 1 (connected)
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1 as any);
      vi.spyOn(Notification, 'create').mockResolvedValue(mockCreated as any);

      const result = await notificationService.createNotification({
        recipientId: mockRecipientId,
        actorId: mockOfficerId,
        type: NotificationType.DOCUMENT_APPROVED,
        title: 'Document Approved',
        message: 'Your marksheet has been approved.',
        link: '/documents',
        priority: NotificationPriority.HIGH,
        metadata: { docId: 'doc_123' },
      });

      expect(result.id).toBe(mockNotifId);
      expect(result.recipientId).toBe(mockRecipientId);
      expect(result.type).toBe(NotificationType.DOCUMENT_APPROVED);
      expect(result.isRead).toBe(false);
      expect(result.priority).toBe(NotificationPriority.HIGH);
      expect(result.createdAt).toBe('2026-11-16T10:00:00.000Z');
    });

    it('returns synthetic notification gracefully when database is disconnected in test', async () => {
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0 as any);

      const result = await notificationService.createNotification({
        recipientId: mockRecipientId,
        type: NotificationType.PROCESSING_COMPLETE,
        title: 'Processing Complete',
        message: 'OCR analysis finished.',
      });

      expect(result.recipientId).toBe(mockRecipientId);
      expect(result.type).toBe(NotificationType.PROCESSING_COMPLETE);
      expect(result.isRead).toBe(false);
    });
  });

  describe('broadcastToRole', () => {
    it('broadcasts notifications to all active officers of a given role', async () => {
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1 as any);
      const mockOfficers = [
        { _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439003') },
        { _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439004') },
      ];

      vi.spyOn(User, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue(mockOfficers),
      } as any);

      vi.spyOn(Notification, 'insertMany').mockResolvedValue(mockOfficers as any);

      const count = await notificationService.broadcastToRole(UserRole.VERIFICATION_OFFICER, {
        type: NotificationType.REVIEW_REQUIRED,
        title: 'Review Queue Updated',
        message: 'A new marksheet requires manual review.',
        link: '/review',
        priority: NotificationPriority.HIGH,
      });

      expect(count).toBe(2);
      expect(Notification.insertMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('getUserNotifications', () => {
    it('fetches paginated notifications and calculates unread count', async () => {
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1 as any);
      const mockDoc = {
        _id: new mongoose.Types.ObjectId(mockNotifId),
        recipientId: new mongoose.Types.ObjectId(mockRecipientId),
        type: NotificationType.VERIFICATION_OUTCOME,
        title: 'Verification Complete',
        message: 'Verification passed with CBSE.',
        link: '/documents',
        priority: NotificationPriority.MEDIUM,
        isRead: false,
        createdAt: new Date('2026-11-16T11:00:00Z'),
      };

      const mockExec = vi.fn().mockResolvedValue([mockDoc]);
      const mockLimit = vi.fn().mockReturnValue({ exec: mockExec });
      const mockSkip = vi.fn().mockReturnValue({ limit: mockLimit });
      const mockSort = vi.fn().mockReturnValue({ skip: mockSkip });

      vi.spyOn(Notification, 'find').mockReturnValue({ sort: mockSort } as any);
      vi.spyOn(Notification, 'countDocuments')
        .mockResolvedValueOnce(1) // total
        .mockResolvedValueOnce(1); // unread

      const res = await notificationService.getUserNotifications(mockRecipientId, {
        page: 1,
        limit: 10,
      });

      expect(res.notifications.length).toBe(1);
      expect(res.unreadCount).toBe(1);
      expect(res.total).toBe(1);
      expect(res.notifications[0]!.type).toBe(NotificationType.VERIFICATION_OUTCOME);
    });
  });

  describe('markAsRead and markAllAsRead', () => {
    it('marks a single notification as read', async () => {
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1 as any);
      const mockDoc = {
        _id: new mongoose.Types.ObjectId(mockNotifId),
        recipientId: new mongoose.Types.ObjectId(mockRecipientId),
        type: NotificationType.DOCUMENT_RECEIVED,
        title: 'Received',
        message: 'Received',
        isRead: true,
        priority: NotificationPriority.LOW,
        createdAt: new Date(),
        readAt: new Date(),
      };

      vi.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue(mockDoc as any);

      const result = await notificationService.markAsRead(mockNotifId, mockRecipientId);
      expect(result.isRead).toBe(true);
      expect(result.readAt).toBeDefined();
    });

    it('rejects invalid notification id format with bad request', async () => {
      await expect(
        notificationService.markAsRead('invalid-notif-id', mockRecipientId)
      ).rejects.toThrow('Invalid notification ID format');
    });

    it('marks all notifications as read', async () => {
      vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1 as any);
      vi.spyOn(Notification, 'updateMany').mockResolvedValue({ modifiedCount: 5 } as any);

      const modifiedCount = await notificationService.markAllAsRead(mockRecipientId);
      expect(modifiedCount).toBe(5);
    });
  });
});
