import { useCallback, useEffect, useMemo, useState } from 'react';
import { notificationService } from '../services/notification.service';
import type { Notification } from '../types/notification';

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

/**
 * Reactive state for the incoming reminders shown in the Topbar popover.
 * Loads every `received` reminder and keeps the local list in sync after
 * read/unread mutations. La cercanía a la fecha se calcula al presentar.
 */
export function useReminders() {
  const [reminders, setReminders] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReminders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await notificationService.getAll({
        type: 'reminder',
        scope: 'received',
        limit: 50,
      });
      setReminders(data);
      return data;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al cargar los recordatorios.';
      setError(message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders]);

  useEffect(() => {
    const handleChanged = () => {
      fetchReminders();
    };
    window.addEventListener(REMINDERS_CHANGED_EVENT, handleChanged);
    return () => {
      window.removeEventListener(REMINDERS_CHANGED_EVENT, handleChanged);
    };
  }, [fetchReminders]);

  const markAsRead = useCallback(async (id: number): Promise<Notification | null> => {
    const updated = await notificationService.markAsRead(id);
    setReminders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    return updated;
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
  };
}
