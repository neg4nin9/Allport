import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notificationService } from '../services/notification.service';
import type { Notification, NotificationFilters } from '../types/notification';

export const REMINDERS_CHANGED_EVENT = 'allport:reminders-changed';

/**
 * Broadcasts a reminder mutation so any mounted reminder consumer (Topbar,
 * Dashboard, RemindersPage) can refresh its state without a shared store.
 */
export function notifyRemindersChanged(): void {
  try {
    window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT));
  } catch {
    // Non-browser environment – nothing to notify.
  }
}

export function useReminders(filters: NotificationFilters = {}) {
  const {
    type = 'reminder',
    scope = 'received',
    unreadOnly,
    limit = 50,
    offset,
  } = filters;
  const [reminders, setReminders] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const fetchReminders = useCallback(async (background = false) => {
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
        setReminders(data);
        setError(null);
      }
      return data;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al cargar los recordatorios.';
      if (currentRequest === requestId.current) setError(message);
      return [];
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }, [type, scope, unreadOnly, limit, offset]);

  useEffect(() => {
    void fetchReminders();
    const handleChanged = () => {
      void fetchReminders(true);
    };
    window.addEventListener(REMINDERS_CHANGED_EVENT, handleChanged);
    return () => {
      window.removeEventListener(REMINDERS_CHANGED_EVENT, handleChanged);
      requestId.current += 1;
    };
  }, [fetchReminders]);

  const markAsRead = useCallback(async (id: number): Promise<Notification | null> => {
    const previous = reminders.find((item) => item.id === id);
    setReminders((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: 1 } : item)),
    );
    try {
      const updated = await notificationService.markAsRead(id);
      setReminders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notifyRemindersChanged();
      return updated;
    } catch (err) {
      if (previous) {
        setReminders((prev) => prev.map((item) => (item.id === id ? previous : item)));
      }
      throw err;
    }
  }, [reminders]);

  const removeReminder = useCallback((id: number) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const unreadCount = useMemo(
    () => reminders.filter((item) => item.is_read === 0).length,
    [reminders],
  );

  return {
    reminders,
    notifications: reminders,
    unreadCount,
    isLoading,
    error,
    fetchReminders,
    refresh: fetchReminders,
    invalidateCache: fetchReminders,
    markAsRead,
    removeReminder,
  };
}
