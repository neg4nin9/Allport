import { api } from './api';
import type {
  Notification,
  CreateNotificationPayload,
  UpdateNotificationPayload,
  NotificationFilters,
  ReminderRecipient,
} from '../types/notification';

function buildQuery(filters?: NotificationFilters): string {
  if (!filters) return '';

  const params = new URLSearchParams();

  if (filters.type) params.set('type', filters.type);
  if (filters.scope) params.set('scope', filters.scope);
  if (filters.daysAhead !== undefined) params.set('daysAhead', String(filters.daysAhead));
  if (filters.unreadOnly !== undefined) params.set('unreadOnly', String(filters.unreadOnly));
  if (filters.limit !== undefined) params.set('limit', String(filters.limit));
  if (filters.offset !== undefined) params.set('offset', String(filters.offset));

  const query = params.toString();
  return query ? `?${query}` : '';
}

function unwrapList(
  res: Notification[] | { data?: Notification[] } | null | undefined,
): Notification[] {
  if (Array.isArray(res)) return res;
  if (res && typeof res === 'object' && Array.isArray(res.data)) return res.data;
  return [];
}

export const notificationService = {
  async getAll(filters?: NotificationFilters): Promise<Notification[]> {
    const res = await api.get<Notification[] | { data?: Notification[] }>(
      `/notifications${buildQuery(filters)}`,
    );
    return unwrapList(res);
  },

  async getById(id: number): Promise<Notification> {
    return api.get<Notification>(`/notifications/${id}`);
  },

  async getRecipients(): Promise<ReminderRecipient[]> {
    const res = await api.get<ReminderRecipient[] | { data?: ReminderRecipient[] }>(
      '/notifications/recipients',
    );
    if (Array.isArray(res)) return res;
    if (res && typeof res === 'object' && Array.isArray(res.data)) return res.data;
    return [];
  },

  async create(payload: CreateNotificationPayload): Promise<Notification> {
    return api.post<Notification>('/notifications', payload);
  },

  async update(id: number, payload: UpdateNotificationPayload): Promise<Notification> {
    return api.put<Notification>(`/notifications/${id}`, payload);
  },

  async markAsRead(id: number): Promise<Notification> {
    return api.patch<Notification>(`/notifications/${id}/read`);
  },

  async remove(id: number): Promise<void> {
    await api.delete<{ message: string; id: number }>(`/notifications/${id}`);
  },
};
