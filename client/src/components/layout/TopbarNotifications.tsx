import { Link } from 'react-router-dom';
import { CheckIcon as Check, CaretRightIcon as CaretRight } from '@phosphor-icons/react';
import { Skeleton } from '../ui/Loading';
import type { Notification } from '../../types/notification';
import type { NotificationGroup } from '../../utils/notifications';
import { formatNotificationDistance } from '../../utils/notifications';
import { formatDate, formatTime } from '../../utils/dateFormat';

function formatNotificationDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const day = formatDate(date, { day: 'numeric', month: 'short' });
  const hours = date.getHours();
  const minutes = date.getMinutes();

  if (hours === 0 && minutes === 0) return day;

  return `${day} · ${formatTime(date)}`;
}

interface TopbarNotificationsProps {
  pendingUnreadCount: number;
  isLoading: boolean;
  error: string | null;
  pendingNotifications: Notification[];
  notificationGroups: NotificationGroup[];
  now: Date;
  markingId: number | null;
  fetchNotifications: () => void;
  handleMarkAsRead: (notification: Notification) => void;
  onClose: () => void;
}

export default function TopbarNotifications({
  pendingUnreadCount, isLoading, error, pendingNotifications, notificationGroups,
  now, markingId, fetchNotifications, handleMarkAsRead, onClose,
}: TopbarNotificationsProps) {
  return (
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
      onClick={onClose}
      className="flex items-center justify-between border-t border-line-soft bg-surface-raised px-4 py-3 text-[12px] font-medium text-brand-text transition-colors hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30"
    >
      Administrar notificaciones
      <CaretRight className="h-4 w-4" weight="regular" />
    </Link>
  </div>
  );
}
