import { useEffect, useMemo, useRef, useState } from 'react';
import { BellIcon as Bell, SignOutIcon as SignOut, ListIcon as List, UserIcon, CaretDownIcon as CaretDown, MagnifyingGlassIcon as MagnifyingGlass } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import { usePresence } from '../../hooks/usePresence';
import TopbarNotifications from './TopbarNotifications';
import {
  groupNotifications,
  isNotificationUpcoming,
} from '../../utils/notifications';
import type { Notification } from '../../types/notification';
import { formatDate } from '../../utils/dateFormat';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
  onOpenGlobalSearch?: () => void;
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
  const notificationsPresence = usePresence(isOpen, 140);
  const userMenuPresence = usePresence(isUserOpen, 120);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const notificationButtonRef = useRef<HTMLButtonElement | null>(null);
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
      if (event.key === 'Escape') {
        setIsOpen(false);
        notificationButtonRef.current?.focus();
      }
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
          ref={notificationButtonRef}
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

          {notificationsPresence.mounted && (
            <div
              aria-hidden={notificationsPresence.exiting || undefined}
              ref={(element) => { element?.toggleAttribute('inert', notificationsPresence.exiting); }}
              className={`fixed inset-x-4 top-16 z-30 mx-auto w-auto max-w-sm ${
                notificationsPresence.exiting
                  ? 'popover-exit'
                  : 'popover-enter'
              } md:absolute md:inset-x-auto md:right-0 md:top-full md:mx-0 md:mt-2 md:w-[calc(100vw-2rem)]`}
            >
              <TopbarNotifications
                pendingUnreadCount={pendingUnreadCount}
                isLoading={isLoading}
                error={error}
                pendingNotifications={pendingNotifications}
                notificationGroups={notificationGroups}
                now={now}
                markingId={markingId}
                fetchNotifications={fetchNotifications}
                handleMarkAsRead={handleMarkAsRead}
                onClose={() => setIsOpen(false)}
              />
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
            <CaretDown className={`h-4 w-4 transition-transform duration-150 ${isUserOpen ? 'rotate-180' : ''}`} />
          </button>
          {userMenuPresence.mounted && (
            <div
              id="topbar-user-menu"
              aria-hidden={userMenuPresence.exiting || undefined}
              ref={(element) => { element?.toggleAttribute('inert', userMenuPresence.exiting); }}
              className={`absolute right-0 top-full z-30 mt-2 w-48 rounded-lg border border-line bg-surface p-1 shadow-xl ${
                userMenuPresence.exiting
                  ? 'popover-exit'
                  : 'popover-enter'
              }`}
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
