import { Router } from 'express';
import { NotificationController } from '../controllers/notification.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Protect every notification endpoint with JWT authentication
router.use(verifyToken);

// GET /api/notifications        – List notifications (type, scope, daysAhead, unreadOnly)
router.get('/', NotificationController.getAll);

// POST /api/notifications       – Create a reminder
router.post('/', NotificationController.create);

// GET /api/notifications/recipients – Team members available as recipients
router.get('/recipients', NotificationController.getRecipients);

// GET /api/notifications/:id    – Get a single notification
router.get('/:id', NotificationController.getById);

// PUT /api/notifications/:id    – Update reminder / toggle read flag
router.put('/:id', NotificationController.update);

// PATCH /api/notifications/:id/read – Mark as read
router.patch('/:id/read', NotificationController.markAsRead);

// DELETE /api/notifications/:id – Delete notification
router.delete('/:id', NotificationController.delete);

export default router;
