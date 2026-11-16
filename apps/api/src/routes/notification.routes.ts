import { Router } from 'express';
import {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

// All notification endpoints require authenticated user session
router.use(authenticate);

// Get paginated list of notifications for the user
router.get('/', listNotifications);

// Quick unread count for navbar badge
router.get('/unread-count', getUnreadCount);

// Mark specific notification as read
router.patch('/:id/read', markAsRead);

// Mark all user notifications as read
router.post('/read-all', markAllAsRead);

export const notificationRoutes = router;
