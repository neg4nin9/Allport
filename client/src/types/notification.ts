export type NotificationScope = 'received' | 'sent' | 'all';

/**
 * Minimal team member shape used by the reminder recipient selector.
 */
export interface ReminderRecipient {
  id: number;
  full_name: string;
  role: string;
}

/**
 * Notification / reminder row joined with its sender and recipient names.
 * Mirrors the server-side `NotificationWithUsers` shape.
 */
export interface Notification {
  id: number;
  type: string;
  sender_id: number;
  recipient_id: number;
  title: string;
  message: string | null;
  remind_at: string;
  lead_days: number;
  is_read: number;
  read_at: string | null;
  created_at: string;
  sender_name: string;
  recipient_name: string;
}

export interface CreateNotificationPayload {
  type?: string;
  recipient_id: number;
  title: string;
  message?: string | null;
  remind_at: string;
  lead_days?: number;
}

export interface UpdateNotificationPayload {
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
