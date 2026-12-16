import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BellPlus,
  Inbox,
  Send,
  Pencil,
  Trash2,
  AlertCircle,
  AlertTriangle,
  X,
  MoreVertical,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import { notifyRemindersChanged } from '../../hooks/useReminders';
import {
  isReminderUpcoming,
  reminderDayOffset,
} from '../../utils/reminders';
import ReminderModal from '../../components/reminders/ReminderModal';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { Notification } from '../../types/notification';
import { formatDateTime } from '../../utils/dateFormat';

type ReminderTab = 'received' | 'sent';
type ReminderFilter = 'active' | 'inactive';
type ReminderGroupKey = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'invalid';

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

function formatReminderDateTime(value: string): string {
  return formatDateTime(value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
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
  const [reminderFilter, setReminderFilter] = useState<ReminderFilter>('active');
  const [items, setItems] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reminderToEdit, setReminderToEdit] = useState<Notification | null>(null);

  const [reminderToDelete, setReminderToDelete] = useState<Notification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [markingIds, setMarkingIds] = useState<Set<number>>(() => new Set());
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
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
    return visibleItems.filter((item) =>
      reminderFilter === 'active'
        ? isReminderUpcoming(item.remind_at)
        : !isReminderUpcoming(item.remind_at),
    );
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
      overdue: 'Vencidas',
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

  const toggleExpanded = async (reminder: Notification) => {
    const id = reminder.id;
    const opening = !expandedIds.has(id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

    if (!opening || scope !== 'received' || reminder.is_read !== 0 || markingIds.has(id)) return;
    setItems((prev) => prev.map((item) => item.id === id ? { ...item, is_read: 1 } : item));
    setMarkingIds((prev) => new Set(prev).add(id));
    try {
      const updated = await notificationService.markAsRead(id);
      setItems((prev) => prev.map((item) => item.id === id ? updated : item));
      notifyRemindersChanged();
    } catch (err) {
      setItems((prev) => prev.map((item) => item.id === id ? { ...item, is_read: 0 } : item));
      setToastMessage(readableError(err, 'No se pudo marcar la notificación como leída.'));
    } finally {
      setMarkingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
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
    `inline-flex min-h-9 items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
      active
        ? 'bg-surface text-ink shadow-sm ring-1 ring-line/70'
        : 'text-ink-muted hover:bg-surface/70 hover:text-ink'
    }`;

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg sm:inset-x-auto sm:bottom-6 sm:right-6"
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="page-title flex items-center gap-2.5">
            Notificaciones programadas
          </h1>
          </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="primary-action hidden sm:inline-flex"
        >
          <BellPlus className="h-4 w-4" strokeWidth={1.75} />
          Nueva notificación
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3" aria-label="Filtros de notificaciones">
      <div className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface-muted p-1" role="tablist" aria-label="Bandejas de notificaciones">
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
            className="text-xs font-normal tabular-nums text-ink-muted"
          >
            · {received.length}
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
            className="text-xs font-normal tabular-nums text-ink-muted"
          >
            · {sent.length}
          </span>
        </button>
      </div>

      <span aria-hidden="true" className="mx-1 hidden h-6 border-l border-line-emphasis sm:block" />

      <div className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface-muted p-1" role="group" aria-label="Estado de notificaciones">
        {([
          ['active', 'Activas'],
          ['inactive', 'Inactivas'],
        ] as const).map(([value, label]) => {
          const active = reminderFilter === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => setReminderFilter(value)}
              className={tabClass(active)}
            >
              {label}
            </button>
          );
        })}
      </div>
      </div>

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
            {reminderFilter === 'inactive'
              ? 'No tienes notificaciones inactivas'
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
            className="primary-action mt-4"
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
              </div>
              <ul className="space-y-1.5">
                {group.reminders.map((reminder) => {
            const isUnread = reminder.is_read === 0;
            const isOwnReminder = reminder.sender_id === user?.id;
            const counterpart = `Para ${reminder.recipient_name}`;

            return (
              <li
                key={reminder.id}
                className={`rounded-lg border bg-surface transition-[box-shadow,border-color] duration-150 hover:border-line-emphasis hover:shadow-sm ${expandedIds.has(reminder.id) ? 'border-line-emphasis shadow-sm' : ''} ${
                  isUnread && scope === 'received'
                    ? 'border-success-border'
                    : 'border-line'
                }`}
              >
                <div className="flex items-start gap-2 sm:gap-3">
                  <button type="button" onClick={() => void toggleExpanded(reminder)} aria-expanded={expandedIds.has(reminder.id)} aria-label={`${expandedIds.has(reminder.id) ? 'Contraer' : 'Abrir'} notificación: ${reminder.title}${isUnread && scope === 'received' ? ', sin leer' : ''}`} className="group flex min-w-0 flex-1 items-start gap-2.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:gap-3 p-4">
                    {scope === 'received' ? (
                      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-ink-muted" title={isUnread ? 'Sin leer' : 'Leída'}>
                        {isUnread && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[#3F5E4D]" aria-label="Sin leer" />}
                        <BellRing className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                    ) : (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-ink-muted">
                        <Send className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 flex-col items-start gap-y-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:my-auto">
                        <h2 className={`w-full truncate text-sm text-ink ${isUnread && scope === 'received' ? 'font-semibold' : 'font-normal'} sm:w-auto`}>
                          {reminder.title}
                        </h2>
                        <span className="text-[11px] tabular-nums text-ink-muted">
                          {formatReminderDateTime(reminder.remind_at)}
                        </span>
                      </div>
                      {scope === 'sent' && <div className="mt-1 text-[11px] font-medium text-ink-muted">{counterpart}</div>}
                      {expandedIds.has(reminder.id) && <div className="mt-2 border-t border-line-soft pt-2 text-sm">
                        <p className="text-xs text-ink-muted">{scope === 'sent' ? `Para ${reminder.recipient_name}` : `De ${reminder.sender_name}`} <span aria-hidden="true">·</span> Enviado el {formatReminderDateTime(reminder.created_at)}</p>
                        {reminder.message && <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line leading-relaxed text-ink-soft">{reminder.message}</p>}
                      </div>}
                    </div>
                  </button>
                  <div className="relative shrink-0 m-4">
                    <button type="button" aria-label="Acciones de notificación" aria-expanded={openMenuId === reminder.id} onClick={() => setOpenMenuId(openMenuId === reminder.id ? null : reminder.id)} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:border hover:border-line-emphasis hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:h-8 sm:w-8">
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {openMenuId === reminder.id && <div className="absolute right-0 top-full z-20 mt-1 min-w-36 rounded-md border border-line bg-surface p-1 shadow-lg">
                      {isOwnReminder && <button type="button" onClick={() => { setOpenMenuId(null); handleOpenEdit(reminder); }} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-ink-soft hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"><Pencil className="h-3.5 w-3.5" />Editar</button>}
                      <button type="button" onClick={() => { setOpenMenuId(null); setReminderToDelete(reminder); setDeleteError(null); }} className="mt-1 flex w-full items-center gap-2 rounded border-t border-line-soft px-3 py-2 text-left text-xs text-danger-text hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"><Trash2 className="h-3.5 w-3.5" />Eliminar</button>
                    </div>}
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

      <ReminderModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSaved={handleSaved}
        reminderToEdit={reminderToEdit}
        defaultRecipientId={user?.id ?? null}
      />
      <button
        type="button"
        onClick={handleOpenCreate}
        aria-label="Nueva notificación"
        title="Nueva notificación"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand-border bg-[#3F5E4D] text-white shadow-lg transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/50 sm:hidden"
      >
        <BellPlus className="h-6 w-6" strokeWidth={1.75} />
      </button>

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
