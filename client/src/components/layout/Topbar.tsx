import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellIcon as Bell, CheckIcon as Check, CaretRightIcon as CaretRight, SignOutIcon as SignOut, ListIcon as List, UserIcon, CaretDownIcon as CaretDown, MagnifyingGlassIcon as MagnifyingGlass } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import { Skeleton } from '../ui/Loading';
import {
  formatNotificationDistance,
  groupNotifications,
  isNotificationUpcoming,
} from '../../utils/notifications';
import type { Notification } from '../../types/notification';
import { formatDate, formatTime } from '../../utils/dateFormat';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
  onOpenGlobalSearch?: () => void;
}

function formatNotificationDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const day = formatDate(date, { day: 'numeric', month: 'short' });
  const hours = date.getHours();
  const minutes = date.getMinutes();

  if (hours === 0 && minutes === 0) return day;

  return `${day} · ${formatTime(date)}`;
}

export default function Topbar({ onOpenMobileMenu, onOpenGlobalSearch }: TopbarProps) {
  const { user, logout } = useAuth();
  const {
    notifications,
    isLoading,
    error,
    fetchNotifications,
    markAsRead,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const [isUserOpen, setIsUserOpen] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const userButtonRef = useRef<HTMLButtonElement | null>(null);

  const pendingNotifications = useMemo(
    () => notifications.filter((notification) => isNotificationUpcoming(notification.scheduled_at, now)),
    [notifications, now],
  );
  const pendingUnreadCount = useMemo(
    () => pendingNotifications.filter((notification) => notification.is_read === 0).length,
    [pendingNotifications],
  );
  const notificationGroups = useMemo(
    () => groupNotifications(pendingNotifications, now),
    [pendingNotifications, now],
  );

  // Mantiene actualizadas las etiquetas "En 2 días" / "Hace 3 h" sin recargar.
  useEffect(() => {
    if (pendingNotifications.length === 0) return;
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, [pendingNotifications.length]);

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
    setIsUserOpen(false);
    setIsOpen(next);
    if (next) fetchNotifications();
  };

  useEffect(() => {
    if (!isUserOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) setIsUserOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserOpen(false);
        userButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserOpen]);

  const handleMarkAsRead = async (notification: Notification) => {
    if (markingId !== null) return;
    setMarkingId(notification.id);
    try {
      await markAsRead(notification.id);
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

  const today = formatDate(new Date(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú de navegación"
          className="rounded-md p-2 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink active:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 md:hidden"
        >
          <List className="h-5 w-5" weight="regular" />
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

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onOpenGlobalSearch}
          aria-label="Abrir búsqueda global"
          title="Buscar (Ctrl/Cmd + K)"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-2.5 text-ink-muted transition-colors hover:border-line-emphasis hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          <MagnifyingGlass className="h-4 w-4" weight="regular" />
          <span className="hidden text-xs lg:inline">Buscar</span>
          <kbd className="hidden rounded-full border border-line-soft bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-ink-faint lg:inline">
            {typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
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
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
              isOpen
                ? 'border-brand-border/40 bg-success-tint text-brand-text'
                : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
            }`}
          >
            <Bell
              className={`h-4 w-4 ${pendingUnreadCount > 0 ? 'bell-ring' : ''}`}
              weight="regular"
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
              className="fixed inset-x-4 top-16 z-30 mx-auto w-auto max-w-sm overflow-hidden rounded-lg border border-line border-t-2 border-t-brand-border bg-surface shadow-xl md:absolute md:inset-x-auto md:right-0 md:top-full md:mx-0 md:mt-2 md:w-[calc(100vw-2rem)]"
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
                        <Skeleton className="h-3 w-3/4" />
                        <Skeleton tone="muted" className="h-2.5 w-1/2" />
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
                      onClick={() => fetchNotifications()}
                      className="mt-2 text-[11px] font-medium text-brand-text underline-offset-2 hover:underline"
                    >
                      Reintentar
                    </button>
                  </div>
                ) : pendingNotifications.length === 0 ? (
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
                    {notificationGroups.map((group) => (
                      <section
                        key={group.key}
                        aria-labelledby={`notification-group-${group.key}`}
                      >
                        <h3
                          id={`notification-group-${group.key}`}
                          className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line-soft bg-surface-raised px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-ghost"
                        >
                          <span>{group.label}</span>
                          <span className="font-mono tabular-nums text-ink-faint">
                            {group.notifications.length}
                          </span>
                        </h3>
                        <ul className="divide-y divide-line-soft">
                          {group.notifications.map((notification) => {
                            const isUnread = notification.is_read === 0;
                            return (
                              <li
                                key={notification.id}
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
                                      {notification.title}
                                    </p>
                                    <time
                                      dateTime={notification.scheduled_at}
                                      title={formatNotificationDate(notification.scheduled_at)}
                                      className="shrink-0 font-mono text-[10px] tabular-nums text-ink-ghost"
                                    >
                                      {formatNotificationDistance(notification.scheduled_at, now)}
                                    </time>
                                  </div>
                                  {notification.message && (
                                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">
                                      {notification.message}
                                    </p>
                                  )}
                                  <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-ink-faint">
                                    De {notification.sender_name}
                                  </p>
                                </div>
                                {isUnread && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAsRead(notification)}
                                    disabled={markingId !== null}
                                    title="Marcar como leído"
                                    aria-label={`Marcar «${notification.title}» como leído`}
                                    className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-success-border bg-success-tint text-brand-text transition-colors hover:border-brand-border hover:bg-[#3F5E4D] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                                  >
                                    <Check className="h-3.5 w-3.5" weight="bold" />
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
                to="/notificaciones"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-between border-t border-line-soft bg-surface-raised px-4 py-3 text-[12px] font-medium text-brand-text transition-colors hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30"
              >
                Administrar notificaciones
                <CaretRight className="h-4 w-4" weight="regular" />
              </Link>
            </div>
          )}
        </div>

        <div className="relative" ref={userMenuRef}>
          <button
            ref={userButtonRef}
            type="button"
            aria-label={`Menú de usuario de ${user?.full_name ?? ''}`}
            aria-expanded={isUserOpen}
            aria-controls="topbar-user-menu"
            onClick={() => {
              setIsOpen(false);
              setIsUserOpen((open) => !open);
            }}
            className="flex min-h-10 items-center gap-2 rounded-md text-ink-muted transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-muted text-brand-text">
              <UserIcon className="h-4 w-4" weight="regular" />
            </span>
            <span className="hidden text-right sm:block">
              <span className="block text-[13px] font-medium leading-tight text-ink">
                {user?.full_name}
              </span>
              <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.12em] text-ink-ghost">
                {user?.role ? roleLabels[user.role] || user.role : ''}
              </span>
            </span>
            <CaretDown className={`h-4 w-4 ${isUserOpen ? 'rotate-180' : ''}`} />
          </button>
          {isUserOpen && (
            <div
              id="topbar-user-menu"
              className="absolute right-0 top-full z-30 mt-2 w-48 rounded-lg border border-line bg-surface p-1 shadow-xl"
            >
              {/* Oculto temporalmente: la página de perfil no se usa por ahora.
              <Link
                to="/perfil"
                onClick={() => setIsUserOpen(false)}
                className="flex min-h-11 items-center gap-2 rounded-md px-3 text-sm text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                <UserIcon className="h-4 w-4" /> Mi perfil
              </Link>
              */}
              <button
                type="button"
                onClick={() => {
                  setIsUserOpen(false);
                  void handleLogout();
                }}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                <SignOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
