import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BellPlus,
  Inbox,
  Send,
  Pencil,
  Trash2,
  Check,
  CheckCheck,
  AlertCircle,
  AlertTriangle,
  Clock,
  CalendarClock,
  Loader2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import { notifyRemindersChanged } from '../../hooks/useReminders';
import {
  formatReminderDistance,
  isReminderUpcoming,
  reminderDayOffset,
} from '../../utils/reminders';
import ReminderModal from '../../components/reminders/ReminderModal';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { Notification } from '../../types/notification';
import { formatDateTime } from '../../utils/dateFormat';

type ReminderTab = 'received' | 'sent';
type ReminderFilter = 'all' | 'unread' | 'upcoming' | 'overdue';
type ReminderGroupKey = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'invalid';

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

function formatReminderDateTime(value: string): string {
  return formatDateTime(value, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }) || 'Fecha inválida';
}

function RemindersSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Cargando notificaciones">
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="animate-pulse space-y-3 rounded-lg border border-line bg-surface p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-surface-hover" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-surface-hover" />
              <div className="h-3 w-1/3 rounded bg-surface-muted" />
            </div>
          </div>
          <div className="h-3 w-full rounded bg-surface-muted" />
        </div>
      ))}
    </div>
  );
}

interface DeleteReminderDialogProps {
  reminder: Notification;
  deleting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteReminderDialog({
  reminder,
  deleting,
  error,
  onConfirm,
  onCancel,
}: DeleteReminderDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2824]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg border border-line-strong border-t-2 border-t-danger-solid-border bg-surface p-6">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-danger-border bg-danger-tint text-danger-text">
            <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h3 className="font-serif text-base font-semibold text-ink">
            ¿Eliminar notificación?
          </h3>
        </div>
        <p className="text-sm leading-relaxed text-ink-soft">
          Estás a punto de eliminar{' '}
          <strong className="font-semibold text-ink">{reminder.title}</strong>. Esta acción
          no se puede deshacer y desaparecerá de la agenda de los participantes.
        </p>
        <div className="mt-3 rounded-md border-l-2 border-l-line-emphasis bg-surface-raised px-3 py-2">
          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
            {formatReminderDateTime(reminder.remind_at)}
          </p>
        </div>
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs text-danger-text"
          >
            {error}
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-chip disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 active:bg-[#692923] disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {deleting && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
            Sí, eliminar notificación
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RemindersPage() {
  const { user } = useAuth();
  usePageMeta(
    'Notificaciones',
    'Programa avisos para ti o para el equipo y consulta los que has enviado.'
  );

  const [scope, setScope] = useState<ReminderTab>('received');
  const [reminderFilter, setReminderFilter] = useState<ReminderFilter>('all');
  const [items, setItems] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reminderToEdit, setReminderToEdit] = useState<Notification | null>(null);

  const [reminderToDelete, setReminderToDelete] = useState<Notification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [markingId, setMarkingId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadReminders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await notificationService.getAll({
        type: 'reminder',
        scope: 'all',
        limit: 200,
      });
      setItems(data);
    } catch (err) {
      setError(readableError(err, 'No se pudieron cargar las notificaciones.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReminders();
  }, [loadReminders]);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  const received = useMemo(
    () => items.filter((item) => user && item.recipient_id === user.id),
    [items, user],
  );
  const sent = useMemo(
    () => items.filter((item) => user && item.sender_id === user.id),
    [items, user],
  );

  const visibleItems = scope === 'received' ? received : sent;
  const filteredItems = useMemo(() => {
    if (reminderFilter === 'unread') {
      return visibleItems.filter(
        (item) => item.is_read === 0 && isReminderUpcoming(item.remind_at),
      );
    }
    if (reminderFilter === 'upcoming') {
      return visibleItems.filter((item) => isReminderUpcoming(item.remind_at));
    }
    if (reminderFilter === 'overdue') {
      return visibleItems.filter((item) => {
        const date = new Date(item.remind_at);
        return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
      });
    }
    return visibleItems.filter((item) => isReminderUpcoming(item.remind_at));
  }, [reminderFilter, visibleItems]);

  const reminderGroups = useMemo(() => {
    const buckets = new Map<ReminderGroupKey, Notification[]>();
    for (const reminder of filteredItems) {
      const date = new Date(reminder.remind_at);
      let key: ReminderGroupKey = 'invalid';
      if (!Number.isNaN(date.getTime())) {
        if (!isReminderUpcoming(reminder.remind_at)) key = 'overdue';
        else {
          const dayOffset = reminderDayOffset(reminder.remind_at) ?? 0;
          if (dayOffset === 0) key = 'today';
          else if (dayOffset === 1) key = 'tomorrow';
          else if (dayOffset <= 7) key = 'week';
          else key = 'later';
        }
      }
      const bucket = buckets.get(key);
      if (bucket) bucket.push(reminder);
      else buckets.set(key, [reminder]);
    }

    const labels: Record<ReminderGroupKey, string> = {
      overdue: 'Vencidos',
      today: 'Hoy',
      tomorrow: 'Mañana',
      week: 'Esta semana',
      later: 'Más adelante',
      invalid: 'Sin fecha válida',
    };
    const order: ReminderGroupKey[] = [
      'overdue',
      'today',
      'tomorrow',
      'week',
      'later',
      'invalid',
    ];
    return order
      .filter((key) => buckets.has(key))
      .map((key) => ({
        key,
        label: labels[key],
        reminders: [...(buckets.get(key) ?? [])].sort((a, b) => {
          const aTime = new Date(a.remind_at).getTime();
          const bTime = new Date(b.remind_at).getTime();
          return aTime - bTime;
        }),
      }));
  }, [filteredItems]);

  const handleOpenCreate = () => {
    setReminderToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (reminder: Notification) => {
    setReminderToEdit(reminder);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setReminderToEdit(null);
  };

  const handleSaved = (message: string) => {
    setToastMessage(message);
    loadReminders();
  };

  const handleMarkAsRead = async (reminder: Notification) => {
    if (markingId !== null) return;
    setMarkingId(reminder.id);
    try {
      const updated = await notificationService.markAsRead(reminder.id);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setToastMessage('Notificación marcada como leída.');
      notifyRemindersChanged();
    } catch (err) {
      setToastMessage(readableError(err, 'No se pudo marcar la notificación como leída.'));
    } finally {
      setMarkingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!reminderToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await notificationService.remove(reminderToDelete.id);
      setItems((prev) => prev.filter((item) => item.id !== reminderToDelete.id));
      setReminderToDelete(null);
      setToastMessage('Notificación eliminada correctamente.');
      notifyRemindersChanged();
    } catch (err) {
      setDeleteError(readableError(err, 'No se pudo eliminar la notificación.'));
    } finally {
      setDeleting(false);
    }
  };

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
      active
        ? 'border-brand-border bg-[#3F5E4D] text-[#FDFCFA]'
        : 'border-line bg-surface text-ink-soft hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
    }`;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg"
        >
          <span className="text-sm">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Cerrar notificación"
            className="rounded p-0.5 text-[#C9C2B8] transition-colors hover:bg-[#3A352F] hover:text-[#F7F4EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB59C]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2.5">
            <BellRing className="h-6 w-6 text-brand-text" strokeWidth={1.75} />
            Notificaciones
          </h1>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
        >
          <BellPlus className="h-4 w-4" strokeWidth={1.75} />
          Nueva notificación
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Bandejas de notificaciones">
        <button
          type="button"
          role="tab"
          aria-selected={scope === 'received'}
          onClick={() => setScope('received')}
          className={tabClass(scope === 'received')}
        >
          <Inbox className="h-4 w-4" strokeWidth={1.75} />
          Recibidos
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
              scope === 'received' ? 'bg-surface/20 text-[#FDFCFA]' : 'bg-surface-muted text-ink-soft'
            }`}
          >
            {received.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scope === 'sent'}
          onClick={() => setScope('sent')}
          className={tabClass(scope === 'sent')}
        >
          <Send className="h-4 w-4" strokeWidth={1.75} />
          Enviados
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
              scope === 'sent' ? 'bg-surface/20 text-[#FDFCFA]' : 'bg-surface-muted text-ink-soft'
            }`}
          >
            {sent.length}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4" aria-label="Filtros de notificaciones">
        {([
          ['all', 'Todos'],
          ['unread', 'Sin leer'],
          ['upcoming', 'Próximos'],
          ['overdue', 'Vencidos'],
        ] as const).map(([value, label]) => {
          const active = reminderFilter === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => setReminderFilter(value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                active
                  ? 'bg-surface-chip text-ink'
                  : 'text-ink-muted hover:bg-surface-raised hover:text-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {isLoading ? (
        <RemindersSkeleton />
      ) : error ? (
        <div className="rounded-lg border border-danger-border bg-surface p-8 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-danger-text" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-ink">Error al cargar notificaciones</h3>
          <p className="mt-1 text-sm text-danger-text">{error}</p>
          <button
            type="button"
            onClick={loadReminders}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-danger-border bg-danger-tint px-4 py-2 text-xs font-medium text-danger-text transition-colors hover:border-danger-solid-border/40 hover:bg-danger-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
          >
            Reintentar
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
            {scope === 'received' ? (
              <Inbox className="h-6 w-6" strokeWidth={1.75} />
            ) : (
              <Send className="h-6 w-6" strokeWidth={1.75} />
            )}
          </div>
          <h3 className="text-base font-semibold text-ink">
            {reminderFilter === 'unread'
              ? 'No tienes notificaciones sin leer'
              : reminderFilter === 'upcoming'
                ? 'No tienes notificaciones próximas'
                : reminderFilter === 'overdue'
                  ? 'No tienes notificaciones vencidas'
                  : scope === 'received'
                    ? 'No tienes notificaciones recibidas'
                    : 'Aún no has enviado notificaciones'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            {scope === 'received'
              ? 'Cuando alguien del equipo programe un aviso para ti, aparecerá aquí y en la campana.'
              : 'Crea una notificación para ti o para un compañero del equipo clínico.'}
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
          >
            <BellPlus className="h-4 w-4" strokeWidth={1.75} />
            Crear notificación
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {reminderGroups.map((group) => (
            <section key={group.key} aria-labelledby={`reminder-group-${group.key}`}>
              <div className="mb-2 flex items-center justify-between">
                <h2
                  id={`reminder-group-${group.key}`}
                  className="text-xs font-semibold text-ink-soft"
                >
                  {group.label}
                </h2>
                <span className="font-mono text-[10px] tabular-nums text-ink-faint">
                  {group.reminders.length}
                </span>
              </div>
              <ul className="space-y-2">
                {group.reminders.map((reminder) => {
            const isUnread = reminder.is_read === 0;
            const isOwnReminder = reminder.sender_id === user?.id;
            const counterpart = isOwnReminder
              ? `Para ${reminder.recipient_name}`
              : `De ${reminder.sender_name}`;

            return (
              <li
                key={reminder.id}
                className={`rounded-lg border bg-surface transition-colors ${
                  isUnread && scope === 'received'
                    ? 'border-success-border'
                    : 'border-line'
                }`}
              >
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                      isUnread && scope === 'received'
                        ? 'border-success-border bg-success-tint text-brand-text'
                        : 'border-line bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {isOwnReminder ? (
                      <Send className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <BellRing className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {isUnread && scope === 'received' && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3F5E4D]"
                              aria-label="Sin leer"
                            />
                          )}
                          <h2 className="truncate text-[15px] font-semibold text-ink">
                            {reminder.title}
                          </h2>
                        </div>
                        {reminder.message && (
                          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                            {reminder.message}
                          </p>
                        )}
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          isUnread
                            ? 'border-warning-border bg-warning-tint text-warning-accent-text'
                            : 'border-success-border bg-success-tint text-brand-deeper-text'
                        }`}
                      >
                        {isUnread ? (
                          <Clock className="h-3 w-3" strokeWidth={1.75} />
                        ) : (
                          <CheckCheck className="h-3 w-3" strokeWidth={1.75} />
                        )}
                        {isUnread ? 'Sin leer' : 'Leído'}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-ghost">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span className="font-mono tabular-nums">
                          {formatReminderDateTime(reminder.remind_at)}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {formatReminderDistance(reminder.remind_at)}
                      </span>
                      <span className="font-medium uppercase tracking-[0.08em] text-ink-faint">
                        {counterpart}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsRead(reminder)}
                          disabled={markingId !== null}
                          className="inline-flex items-center gap-1.5 rounded-md border border-success-border bg-success-tint px-2.5 py-1.5 text-xs font-medium text-brand-text transition-colors hover:border-brand-border hover:bg-[#3F5E4D] hover:text-[#FDFCFA] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                        >
                          {markingId === reminder.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                          ) : (
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                          )}
                          Marcar como leído
                        </button>
                      )}

                      {isOwnReminder && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(reminder)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-raised hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Editar
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setReminderToDelete(reminder);
                          setDeleteError(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-ghost transition-colors hover:border-danger-border hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              </li>
                );
              })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Modals */}
      <ReminderModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSaved={handleSaved}
        reminderToEdit={reminderToEdit}
        defaultRecipientId={user?.id ?? null}
      />

      {reminderToDelete && (
        <DeleteReminderDialog
          reminder={reminderToDelete}
          deleting={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            setReminderToDelete(null);
            setDeleteError(null);
          }}
        />
      )}
    </div>
  );
}
