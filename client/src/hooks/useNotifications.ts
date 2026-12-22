import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notificationService } from '../services/notification.service';
import type { Notification, NotificationFilters } from '../types/notification';

export const NOTIFICATIONS_CHANGED_EVENT = 'allport:notifications-changed';

/**
 * Broadcasts a notification mutation so any mounted notification consumer (Topbar,
 * Dashboard, NotificationsPage) can refresh its state without a shared store.
 */
export function notifyNotificationsChanged(): void {
  try {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  } catch {
    // Non-browser environment – nothing to notify.
  }
}

export function useNotifications(filters: NotificationFilters = {}) {
  const {
    type = 'notification',
    scope = 'received',
    unreadOnly,
    limit = 50,
    offset,
  } = filters;
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const fetchNotifications = useCallback(async (background = false) => {
    const currentRequest = ++requestId.current;
    if (!background) {
      setIsLoading(true);
      setError(null);
    }
    try {
      const data = await notificationService.getAll({
        type,
        scope,
        unreadOnly,
        limit,
        offset,
      });
      if (currentRequest === requestId.current) {
        setNotifications(data);
        setError(null);
      }
      return data;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al cargar los notificaciones.';
      if (currentRequest === requestId.current) setError(message);
      return [];
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }, [type, scope, unreadOnly, limit, offset]);

  useEffect(() => {
    void fetchNotifications();
    const handleChanged = () => {
      void fetchNotifications(true);
    };
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
      requestId.current += 1;
    };
  }, [fetchNotifications]);

  const markAsRead = useCallback(async (id: number): Promise<Notification | null> => {
    const previous = notifications.find((item) => item.id === id);
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: 1 } : item)),
    );
    try {
      const updated = await notificationService.markAsRead(id);
      setNotifications((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notifyNotificationsChanged();
      return updated;
    } catch (err) {
      if (previous) {
        setNotifications((prev) => prev.map((item) => (item.id === id ? previous : item)));
      }
      throw err;
    }
  }, [notifications]);

  const removeNotification = useCallback((id: number) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.is_read === 0).length,
    [notifications],
  );

  return {
    notifications,
    unreadCount,
    isLoading,
    error,
    fetchNotifications,
    refresh: fetchNotifications,
    invalidateCache: fetchNotifications,
    markAsRead,
    removeNotification,
  };
}
