import { useCallback, useEffect, useMemo, useState } from 'react';
import { notificationService } from '../services/notification.service';
import type { Notification } from '../types/notification';

export const REMINDER_DAYS_STORAGE_KEY = 'allport.reminders.daysAhead';
export const REMINDER_WINDOW_OPTIONS = [1, 3, 7, 14] as const;
export const DEFAULT_REMINDER_WINDOW = 3;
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

function readStoredWindow(): number {
  try {
    const raw = window.localStorage.getItem(REMINDER_DAYS_STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDER_WINDOW;
    const parsed = Number.parseInt(raw, 10);
    return (REMINDER_WINDOW_OPTIONS as readonly number[]).includes(parsed)
      ? parsed
      : DEFAULT_REMINDER_WINDOW;
  } catch {
    return DEFAULT_REMINDER_WINDOW;
  }
}

/**
 * Reactive state for the incoming reminders shown in the Topbar popover.
 * Loads `received` reminders inside the persisted `daysAhead` window and
 * keeps the local list in sync after read/unread mutations.
 */
export function useReminders() {
  const [reminders, setReminders] = useState<Notification[]>([]);
  const [daysAhead, setDaysAheadState] = useState<number>(() => readStoredWindow());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReminders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await notificationService.getAll({
        type: 'reminder',
        scope: 'received',
        daysAhead,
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
  }, [daysAhead]);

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

  const setDaysAhead = useCallback((days: number) => {
    const next = (REMINDER_WINDOW_OPTIONS as readonly number[]).includes(days)
      ? days
      : DEFAULT_REMINDER_WINDOW;
    try {
      window.localStorage.setItem(REMINDER_DAYS_STORAGE_KEY, String(next));
    } catch {
      // Storage unavailable (private mode) – keep the in-memory value.
    }
    setDaysAheadState(next);
  }, []);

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
    daysAhead,
    setDaysAhead,
    isLoading,
    error,
    fetchReminders,
    refresh: fetchReminders,
    invalidateCache: fetchReminders,
    markAsRead,
  };
}
