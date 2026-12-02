import { Request, Response } from 'express';
import { NotificationService } from '../services/notification.service';
import {
  createNotificationSchema,
  updateNotificationSchema,
  notificationQuerySchema,
} from '../schemas/notification.schema';

export class NotificationController {
  /**
   * GET /api/notifications
   * List notifications visible to the authenticated user.
   */
  public static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const parsedQuery = notificationQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid query parameters',
          details: parsedQuery.error.issues,
        });
        return;
      }

      const notifications = NotificationService.getAll(parsedQuery.data, req.user!.id);
      res.status(200).json(notifications);
    } catch (error) {
      console.error('[NotificationController.getAll] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching notifications',
      });
    }
  }

  /**
   * GET /api/notifications/recipients
   * List the team members that can receive reminders.
   */
  public static async getRecipients(_req: Request, res: Response): Promise<void> {
    try {
      const recipients = NotificationService.getRecipients();
      res.status(200).json(recipients);
    } catch (error) {
      console.error('[NotificationController.getRecipients] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching reminder recipients',
      });
    }
  }

  /**
   * GET /api/notifications/:id
   * Get a single notification the user participates in.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ error: 'Bad Request', message: 'Invalid notification ID' });
        return;
      }

      const notification = NotificationService.getById(id, req.user!.id);
      if (!notification) {
        res.status(404).json({
          error: 'Not Found',
          message: `Notification with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(notification);
    } catch (error) {
      console.error('[NotificationController.getById] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching the notification',
      });
    }
  }

  /**
   * POST /api/notifications
   * Create a reminder. Sender is always the authenticated user.
   */
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const parsedBody = createNotificationSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Validation Error',
          message: 'Invalid input data',
          details: parsedBody.error.issues,
        });
        return;
      }

      const created = NotificationService.create(parsedBody.data, req.user!.id);
      res.status(201).json(created);
    } catch (error: any) {
      console.error('[NotificationController.create] Error:', error);
      const statusCode = error?.statusCode ?? 500;
      res.status(statusCode).json({
        error: statusCode === 400 ? 'Bad Request' : 'Internal Server Error',
        message:
          statusCode === 400
            ? error.message
            : 'An error occurred while creating the notification',
      });
    }
  }

  /**
   * PUT /api/notifications/:id
   * Update a reminder (sender) or toggle its read flag (participant).
   */
  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ error: 'Bad Request', message: 'Invalid notification ID' });
        return;
      }

      const parsedBody = updateNotificationSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Validation Error',
          message: 'Invalid input data',
          details: parsedBody.error.issues,
        });
        return;
      }

      const updated = NotificationService.update(id, parsedBody.data, req.user!.id);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Notification with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error: any) {
      console.error('[NotificationController.update] Error:', error);
      const statusCode = error?.statusCode ?? 500;
      res.status(statusCode).json({
        error:
          statusCode === 403
            ? 'Forbidden'
            : statusCode === 400
              ? 'Bad Request'
              : 'Internal Server Error',
        message:
          statusCode !== 500
            ? error.message
            : 'An error occurred while updating the notification',
      });
    }
  }

  /**
   * PATCH /api/notifications/:id/read
   * Mark a notification as read.
   */
  public static async markAsRead(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ error: 'Bad Request', message: 'Invalid notification ID' });
        return;
      }

      const updated = NotificationService.markAsRead(id, req.user!.id);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Notification with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error) {
      console.error('[NotificationController.markAsRead] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while marking the notification as read',
      });
    }
  }

  /**
   * DELETE /api/notifications/:id
   * Delete a notification the user participates in.
   */
  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ error: 'Bad Request', message: 'Invalid notification ID' });
        return;
      }

      const existing = NotificationService.getById(id, req.user!.id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Notification with ID ${id} not found`,
        });
        return;
      }

      NotificationService.delete(id, req.user!.id);
      res.status(200).json({ message: 'Notification deleted successfully', id });
    } catch (error) {
      console.error('[NotificationController.delete] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while deleting the notification',
      });
    }
  }
}
