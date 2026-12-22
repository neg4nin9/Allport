export type NotificationScope = 'received' | 'sent' | 'all';

/**
 * Minimal team member shape used by the notification recipient selector.
 */
export interface NotificationRecipient {
  id: number;
  full_name: string;
  role: string;
}

/**
 * Notification / notification row joined with its sender and recipient names.
 * Mirrors the server-side `NotificationWithUsers` shape.
 */
export interface Notification {
  id: number;
  type: string;
  sender_id: number;
  recipient_id: number;
  title: string;
  message: string | null;
  scheduled_at: string;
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
  scheduled_at: string;
}

export interface UpdateNotificationPayload {
  title?: string;
  message?: string | null;
  scheduled_at?: string;
  is_read?: boolean;
}

export interface NotificationFilters {
  type?: string;
  scope?: NotificationScope;
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
}
