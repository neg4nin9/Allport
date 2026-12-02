import { db } from '../db/connection';
import {
  NotificationWithUsers,
  CreateNotificationInput,
  UpdateNotificationInput,
  NotificationFilters,
  ReminderRecipient,
} from '../types/notification.types';
import { createHttpError } from '../utils/authorization';

const NOTIFICATION_SELECT = `
  SELECT
    n.id,
    n.type,
    n.sender_id,
    n.recipient_id,
    n.title,
    n.message,
    n.remind_at,
    n.lead_days,
    n.is_read,
    n.read_at,
    n.created_at,
    s.full_name AS sender_name,
    r.full_name AS recipient_name
  FROM notifications n
  INNER JOIN users s ON n.sender_id = s.id
  INNER JOIN users r ON n.recipient_id = r.id
`;

/**
 * Normalizes a validated date string to an ISO 8601 UTC string so that
 * comparisons and storage stay consistent regardless of the input format.
 */
function normalizeRemindAt(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError('remind_at debe ser una fecha ISO 8601 válida', 400);
  }
  return parsed.toISOString();
}

export class NotificationService {
  /**
   * Lists notifications/reminders visible to the requesting user.
   * Privacy rule: only rows where the user is sender or recipient are returned.
   */
  public static getAll(filters: NotificationFilters, userId: number): NotificationWithUsers[] {
    const {
      type,
      scope = 'all',
      daysAhead,
      unreadOnly,
      limit = 100,
      offset = 0,
    } = filters;

    const conditions: string[] = [];
    const params: any[] = [];

    if (scope === 'received') {
      conditions.push('n.recipient_id = ?');
      params.push(userId);
    } else if (scope === 'sent') {
      conditions.push('n.sender_id = ?');
      params.push(userId);
    } else {
      conditions.push('(n.sender_id = ? OR n.recipient_id = ?)');
      params.push(userId, userId);
    }

    if (type && type.trim() !== '') {
      conditions.push('n.type = ?');
      params.push(type.trim());
    }

    if (unreadOnly) {
      conditions.push('n.is_read = 0');
    }

    if (daysAhead !== undefined) {
      // Upcoming window: from the start of today up to N days from now.
      conditions.push("datetime(n.remind_at) >= datetime('now', 'start of day')");
      conditions.push("datetime(n.remind_at) <= datetime('now', ?)");
      params.push(`+${Math.trunc(daysAhead)} days`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const query = `
      ${NOTIFICATION_SELECT}
      ${whereClause}
      ORDER BY n.is_read ASC, datetime(n.remind_at) ASC, n.id DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params) as NotificationWithUsers[];
  }

  /**
   * Lists the clinic team members available as reminder recipients.
   * Only non-sensitive display fields are exposed.
   */
  public static getRecipients(): ReminderRecipient[] {
    return db
      .prepare(`
        SELECT id, full_name, role
        FROM users
        ORDER BY
          CASE role
            WHEN 'therapist' THEN 0
            WHEN 'assistant' THEN 1
            ELSE 2
          END,
          full_name COLLATE NOCASE ASC
      `)
      .all() as ReminderRecipient[];
  }

  /**
   * Retrieves a single notification only if the user is a participant.
   */
  public static getById(id: number, userId: number): NotificationWithUsers | null {
    const query = `
      ${NOTIFICATION_SELECT}
      WHERE n.id = ? AND (n.sender_id = ? OR n.recipient_id = ?)
    `;
    const notification = db.prepare(query).get(id, userId, userId) as
      | NotificationWithUsers
      | undefined;
    return notification ?? null;
  }

  /**
   * Creates a reminder. The sender is always the authenticated user.
   * Validates that the recipient exists.
   */
  public static create(data: CreateNotificationInput, senderId: number): NotificationWithUsers {
    const recipient = db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get(data.recipient_id) as { id: number } | undefined;

    if (!recipient) {
      throw createHttpError('El destinatario no existe', 400);
    }

    const remindAt = normalizeRemindAt(data.remind_at);
    const message =
      data.message === undefined || data.message === null ? null : data.message.trim() || null;

    const stmt = db.prepare(`
      INSERT INTO notifications (type, sender_id, recipient_id, title, message, remind_at, lead_days)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.type?.trim() || 'reminder',
      senderId,
      data.recipient_id,
      data.title.trim(),
      message,
      remindAt,
      data.lead_days ?? 3
    );

    const created = this.getById(Number(result.lastInsertRowid), senderId);
    if (!created) {
      throw createHttpError('No se pudo recuperar el recordatorio creado', 500);
    }
    return created;
  }

  /**
   * Updates a notification. Only the sender may change reminder content;
   * the recipient may only toggle the read flag. Non-participants get null.
   */
  public static update(
    id: number,
    data: UpdateNotificationInput,
    userId: number
  ): NotificationWithUsers | null {
    const existing = this.getById(id, userId);
    if (!existing) {
      return null;
    }

    const contentFields: Array<keyof UpdateNotificationInput> = [
      'title',
      'message',
      'remind_at',
      'lead_days',
    ];
    const changesContent = contentFields.some((field) => data[field] !== undefined);

    if (changesContent && existing.sender_id !== userId) {
      throw createHttpError('Solo el remitente puede modificar este recordatorio', 403);
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (data.title !== undefined) {
      updates.push('title = ?');
      params.push(data.title.trim());
    }

    if (data.message !== undefined) {
      updates.push('message = ?');
      params.push(data.message === null ? null : data.message.trim() || null);
    }

    if (data.remind_at !== undefined) {
      updates.push('remind_at = ?');
      params.push(normalizeRemindAt(data.remind_at));
    }

    if (data.lead_days !== undefined) {
      updates.push('lead_days = ?');
      params.push(data.lead_days);
    }

    if (data.is_read !== undefined) {
      updates.push('is_read = ?');
      params.push(data.is_read ? 1 : 0);
      updates.push('read_at = ?');
      params.push(data.is_read ? new Date().toISOString() : null);
    }

    if (updates.length === 0) {
      return existing;
    }

    params.push(id);
    db.prepare(`UPDATE notifications SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    return this.getById(id, userId);
  }

  /**
   * Marks a notification as read for a participant. Idempotent.
   */
  public static markAsRead(id: number, userId: number): NotificationWithUsers | null {
    const existing = this.getById(id, userId);
    if (!existing) {
      return null;
    }

    if (existing.is_read === 0) {
      db.prepare(
        "UPDATE notifications SET is_read = 1, read_at = datetime('now') WHERE id = ?"
      ).run(id);
    }

    return this.getById(id, userId);
  }

  /**
   * Deletes a notification only if the user is sender or recipient.
   */
  public static delete(id: number, userId: number): boolean {
    const result = db
      .prepare('DELETE FROM notifications WHERE id = ? AND (sender_id = ? OR recipient_id = ?)')
      .run(id, userId, userId);
    return result.changes > 0;
  }
}
