import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronRight,
  LogOut,
  Menu,
  User as UserIcon,
  Search,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useReminders } from '../../hooks/useReminders';
import {
  formatReminderDistance,
  groupReminders,
  isReminderUpcoming,
} from '../../utils/reminders';
import type { Notification } from '../../types/notification';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
  onOpenGlobalSearch?: () => void;
}

function formatReminderDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const day = date.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const hours = date.getHours();
  const minutes = date.getMinutes();

  if (hours === 0 && minutes === 0) return day;

  return `${day} · ${date.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function Topbar({ onOpenMobileMenu, onOpenGlobalSearch }: TopbarProps) {
  const { user, logout } = useAuth();
  const {
    reminders,
    isLoading,
    error,
    fetchReminders,
    markAsRead,
  } = useReminders();

  const [isOpen, setIsOpen] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const pendingReminders = useMemo(
    () => reminders.filter((reminder) => isReminderUpcoming(reminder.remind_at, now)),
    [reminders, now],
  );
  const pendingUnreadCount = useMemo(
    () => pendingReminders.filter((reminder) => reminder.is_read === 0).length,
    [pendingReminders],
  );
  const reminderGroups = useMemo(
    () => groupReminders(pendingReminders, now),
    [pendingReminders, now],
  );

  // Mantiene actualizadas las etiquetas "En 2 días" / "Hace 3 h" sin recargar.
  useEffect(() => {
    if (pendingReminders.length === 0) return;
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, [pendingReminders.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) fetchReminders();
  };

  const handleMarkAsRead = async (reminder: Notification) => {
    if (markingId !== null) return;
    setMarkingId(reminder.id);
    try {
      await markAsRead(reminder.id);
    } catch {
      // Keep the item unread; a manual refresh will reconcile the state.
    } finally {
      setMarkingId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Silently fail – AuthContext will clear state
    }
  };

  const roleLabels: Record<string, string> = {
    admin: 'Administrador',
    therapist: 'Terapeuta',
    assistant: 'Asistente',
  };

  const today = new Date().toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Left side: mobile menu trigger + dateline */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú de navegación"
          className="rounded-md p-2 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink active:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 md:hidden"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>

        <span className="hidden h-4 w-px bg-surface-chip sm:block" aria-hidden="true" />

        <p className="hidden min-w-0 items-baseline gap-2.5 sm:flex">
          <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
            Registro
          </span>
          <span className="truncate font-mono text-[11px] tabular-nums text-ink-muted">
            {today}
          </span>
        </p>
      </div>

      {/* User info & logout */}
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onOpenGlobalSearch}
          aria-label="Abrir búsqueda global"
          title="Buscar (Ctrl/Cmd + K)"
          className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-ink-muted transition-colors hover:border-line-emphasis hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          <Search className="h-4 w-4" strokeWidth={1.75} />
          <span className="hidden text-xs lg:inline">Buscar</span>
          <kbd className="hidden rounded border border-line-soft bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-ink-faint lg:inline">
            {typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
        {/* Notifications */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={handleToggle}
            aria-label={
              pendingUnreadCount > 0
                ? `Notificaciones: ${pendingUnreadCount} sin leer`
                : 'Notificaciones'
            }
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
              isOpen
                ? 'border-brand-border/40 bg-success-tint text-brand-text'
                : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
            }`}
          >
            <Bell
              className={`h-4 w-4 ${pendingUnreadCount > 0 ? 'bell-ring' : ''}`}
              strokeWidth={1.75}
            />
            {pendingUnreadCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full border border-[#FDFCFA] bg-[#3F5E4D] px-1 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-white">
                {pendingUnreadCount > 99 ? '99+' : pendingUnreadCount}
              </span>
            )}
          </button>

          {isOpen && (
            <div
              role="dialog"
              aria-label="Notificaciones"
              className="absolute right-0 top-full z-30 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-lg border border-line border-t-2 border-t-brand-border bg-surface shadow-xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-line-soft bg-surface-raised px-4 py-3">
                <div>
                  <h2 className="mt-0.5 font-serif text-[15px] leading-tight text-ink">
                    Notificaciones
                  </h2>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                  {pendingUnreadCount} sin leer
                </span>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {isLoading ? (
                  <div role="status" aria-label="Cargando notificaciones" className="space-y-3 px-4 py-4">
                    {[0, 1, 2].map((row) => (
                      <div key={row} className="space-y-1.5">
                        <div className="h-3 w-3/4 animate-pulse rounded bg-surface-hover" />
                        <div className="h-2.5 w-1/2 animate-pulse rounded bg-surface-muted" />
                      </div>
                    ))}
                  </div>
                ) : error ? (
                  <div role="alert" className="px-4 py-4">
                    <p className="rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-[12px] text-danger-text">
                      {error}
                    </p>
                    <button
                      type="button"
                      onClick={() => fetchReminders()}
                      className="mt-2 text-[11px] font-medium text-brand-text underline-offset-2 hover:underline"
                    >
                      Reintentar
                    </button>
                  </div>
                ) : pendingReminders.length === 0 ? (
                  <div className="px-4 py-6 text-center">
                    <p className="text-[12px] font-medium text-ink-soft">
                      Sin notificaciones pendientes
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-ghost">
                      Aquí aparecerán los avisos que el equipo programe para ti.
                    </p>
                  </div>
                ) : (
                  <div>
                    {reminderGroups.map((group) => (
                      <section
                        key={group.key}
                        aria-labelledby={`reminder-group-${group.key}`}
                      >
                        <h3
                          id={`reminder-group-${group.key}`}
                          className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line-soft bg-surface-raised px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-ghost"
                        >
                          <span>{group.label}</span>
                          <span className="font-mono tabular-nums text-ink-faint">
                            {group.reminders.length}
                          </span>
                        </h3>
                        <ul className="divide-y divide-line-soft">
                          {group.reminders.map((reminder) => {
                            const isUnread = reminder.is_read === 0;
                            return (
                              <li
                                key={reminder.id}
                                className={`flex gap-3 px-4 py-3 ${
                                  isUnread ? 'bg-surface' : 'bg-surface-sunken'
                                }`}
                              >
                                <span
                                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                    isUnread ? 'bg-[#3F5E4D]' : 'bg-line-emphasis'
                                  }`}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <p
                                      className={`truncate text-[13px] leading-snug ${
                                        isUnread
                                          ? 'font-semibold text-ink'
                                          : 'font-medium text-ink-soft'
                                      }`}
                                    >
                                      {reminder.title}
                                    </p>
                                    <time
                                      dateTime={reminder.remind_at}
                                      title={formatReminderDate(reminder.remind_at)}
                                      className="shrink-0 font-mono text-[10px] tabular-nums text-ink-ghost"
                                    >
                                      {formatReminderDistance(reminder.remind_at, now)}
                                    </time>
                                  </div>
                                  {reminder.message && (
                                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">
                                      {reminder.message}
                                    </p>
                                  )}
                                  <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-ink-faint">
                                    De {reminder.sender_name}
                                  </p>
                                </div>
                                {isUnread && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAsRead(reminder)}
                                    disabled={markingId !== null}
                                    title="Marcar como leído"
                                    aria-label={`Marcar «${reminder.title}» como leído`}
                                    className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-success-border bg-success-tint text-brand-text transition-colors hover:border-brand-border hover:bg-[#3F5E4D] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                                  >
                                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </div>
                )}
              </div>

              <Link
                to="/recordatorios"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-between border-t border-line-soft bg-surface-raised px-4 py-3 text-[12px] font-medium text-brand-text transition-colors hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30"
              >
                Administrar notificaciones
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
            <UserIcon className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-[13px] font-medium leading-tight text-ink">
              {user?.full_name}
            </p>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-ink-ghost">
              {user?.role ? roleLabels[user.role] || user.role : ''}
            </p>
          </div>
        </div>

        <div className="hidden h-5 w-px bg-surface-chip sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={handleLogout}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-danger-border hover:bg-danger-tint hover:text-danger-text active:bg-danger-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  );
}
