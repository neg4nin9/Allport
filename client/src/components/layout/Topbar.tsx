import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronRight,
  LogOut,
  Menu,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { REMINDER_WINDOW_OPTIONS, useReminders } from '../../hooks/useReminders';
import type { Notification } from '../../types/notification';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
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

export default function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { user, logout } = useAuth();
  const {
    reminders,
    unreadCount,
    daysAhead,
    setDaysAhead,
    isLoading,
    error,
    fetchReminders,
    markAsRead,
  } = useReminders();

  const [isOpen, setIsOpen] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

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
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E6E1D8] bg-[#FDFCFA]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Left side: mobile menu trigger + dateline */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú de navegación"
          className="rounded-md p-2 text-[#7A7269] transition-colors hover:bg-[#F2EEE6] hover:text-[#2C2824] active:bg-[#E9E4D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 md:hidden"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>

        <span className="hidden h-4 w-px bg-[#E6E1D8] sm:block" aria-hidden="true" />

        <p className="hidden min-w-0 items-baseline gap-2.5 sm:flex">
          <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A39B91]">
            Registro
          </span>
          <span className="truncate font-mono text-[11px] tabular-nums text-[#7A7269]">
            {today}
          </span>
        </p>
      </div>

      {/* User info & logout */}
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        {/* Notifications */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={handleToggle}
            aria-label={
              unreadCount > 0
                ? `Recordatorios: ${unreadCount} sin leer`
                : 'Recordatorios'
            }
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 ${
              isOpen
                ? 'border-[#3F5E4D]/40 bg-[#EFF4F0] text-[#3F5E4D]'
                : 'border-[#E6E1D8] bg-[#FDFCFA] text-[#7A7269] hover:border-[#C9C0B1] hover:bg-[#F7F4EE] hover:text-[#2C2824]'
            }`}
          >
            <Bell className="h-4 w-4" strokeWidth={1.75} />
            {unreadCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full border border-[#FDFCFA] bg-[#3F5E4D] px-1 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {isOpen && (
            <div
              role="dialog"
              aria-label="Recordatorios"
              className="absolute right-0 top-full z-30 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-lg border border-[#E6E1D8] border-t-2 border-t-[#3F5E4D] bg-[#FDFCFA] shadow-xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#EDE9E0] bg-[#F7F4EE] px-4 py-3">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A39B91]">
                    Agenda clínica
                  </p>
                  <h2 className="mt-0.5 font-serif text-[15px] leading-tight text-[#2C2824]">
                    Recordatorios
                  </h2>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#7A7269]">
                  {unreadCount} sin leer
                </span>
              </div>

              <div className="border-b border-[#EDE9E0] px-4 py-3">
                <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8A8278]">
                  Mostrar desde (días antes)
                </p>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Días de antelación de los recordatorios"
                >
                  {REMINDER_WINDOW_OPTIONS.map((option) => {
                    const isActive = option === daysAhead;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setDaysAhead(option)}
                        aria-pressed={isActive}
                        className={`rounded-md border px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 ${
                          isActive
                            ? 'border-[#3F5E4D] bg-[#3F5E4D] font-semibold text-white'
                            : 'border-[#E6E1D8] bg-[#FDFCFA] text-[#5C554E] hover:border-[#C9C0B1] hover:bg-[#F7F4EE]'
                        }`}
                      >
                        {option} {option === 1 ? 'día' : 'días'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {isLoading ? (
                  <div role="status" aria-label="Cargando recordatorios" className="space-y-3 px-4 py-4">
                    {[0, 1, 2].map((row) => (
                      <div key={row} className="space-y-1.5">
                        <div className="h-3 w-3/4 animate-pulse rounded bg-[#EDE9E0]" />
                        <div className="h-2.5 w-1/2 animate-pulse rounded bg-[#F2EEE6]" />
                      </div>
                    ))}
                  </div>
                ) : error ? (
                  <div role="alert" className="px-4 py-4">
                    <p className="rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3 py-2 text-[12px] text-[#8E3B33]">
                      {error}
                    </p>
                    <button
                      type="button"
                      onClick={() => fetchReminders()}
                      className="mt-2 text-[11px] font-medium text-[#3F5E4D] underline-offset-2 hover:underline"
                    >
                      Reintentar
                    </button>
                  </div>
                ) : reminders.length === 0 ? (
                  <div className="px-4 py-6 text-center">
                    <p className="text-[12px] font-medium text-[#5C554E]">
                      Sin recordatorios en esta ventana
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#8A8278]">
                      No hay recordatorios pendientes para los próximos {daysAhead}{' '}
                      {daysAhead === 1 ? 'día' : 'días'}.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[#EDE9E0]">
                    {reminders.map((reminder) => {
                      const isUnread = reminder.is_read === 0;
                      return (
                        <li
                          key={reminder.id}
                          className={`flex gap-3 px-4 py-3 ${
                            isUnread ? 'bg-[#FDFCFA]' : 'bg-[#F9F7F2]'
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                              isUnread ? 'bg-[#3F5E4D]' : 'bg-[#D5CEC2]'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p
                                className={`truncate text-[13px] leading-snug ${
                                  isUnread
                                    ? 'font-semibold text-[#2C2824]'
                                    : 'font-medium text-[#5C554E]'
                                }`}
                              >
                                {reminder.title}
                              </p>
                              <time
                                dateTime={reminder.remind_at}
                                className="shrink-0 font-mono text-[10px] tabular-nums text-[#8A8278]"
                              >
                                {formatReminderDate(reminder.remind_at)}
                              </time>
                            </div>
                            {reminder.message && (
                              <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#7A7269]">
                                {reminder.message}
                              </p>
                            )}
                            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#A39B91]">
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
                              className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#C9D9CB] bg-[#EFF4F0] text-[#3F5E4D] transition-colors hover:border-[#3F5E4D] hover:bg-[#3F5E4D] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <Link
                to="/recordatorios"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-between border-t border-[#EDE9E0] bg-[#F7F4EE] px-4 py-3 text-[12px] font-medium text-[#3F5E4D] transition-colors hover:bg-[#EFF4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3F5E4D]/30"
              >
                Administrar recordatorios
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
            <UserIcon className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-[13px] font-medium leading-tight text-[#2C2824]">
              {user?.full_name}
            </p>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8A8278]">
              {user?.role ? roleLabels[user.role] || user.role : ''}
            </p>
          </div>
        </div>

        <div className="hidden h-5 w-px bg-[#E6E1D8] sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={handleLogout}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-2.5 py-1.5 text-xs font-medium text-[#5C554E] transition-colors hover:border-[#E7C8C3] hover:bg-[#F9ECEA] hover:text-[#8E3B33] active:bg-[#F4DFDC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  );
}
