import { Notification } from './database';

export type NotificationScope = 'received' | 'sent' | 'all';

/**
 * Notification row joined with sender and recipient display names.
 */
export interface NotificationWithUsers extends Notification {
  sender_name: string;
  recipient_name: string;
}

/**
 * Minimal user shape used to populate the recipient selector of reminders.
 */
export interface ReminderRecipient {
  id: number;
  full_name: string;
  role: string;
}

export interface CreateNotificationInput {
  type?: string;
  recipient_id: number;
  title: string;
  message?: string | null;
  remind_at: string;
  lead_days?: number;
}

export interface UpdateNotificationInput {
  title?: string;
  message?: string | null;
  remind_at?: string;
  lead_days?: number;
  is_read?: boolean;
}

export interface NotificationFilters {
  type?: string;
  scope?: NotificationScope;
  daysAhead?: number;
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
}
