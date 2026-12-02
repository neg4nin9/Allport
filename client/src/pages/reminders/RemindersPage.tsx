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
import ReminderModal from '../../components/reminders/ReminderModal';
import type { Notification } from '../../types/notification';

type ReminderTab = 'received' | 'sent';

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

function formatReminderDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha inválida';

  return `${date.toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })} · ${date.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function RemindersSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Cargando recordatorios">
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="animate-pulse space-y-3 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-[#EDE9E0]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-[#EDE9E0]" />
              <div className="h-3 w-1/3 rounded bg-[#F2EEE6]" />
            </div>
          </div>
          <div className="h-3 w-full rounded bg-[#F2EEE6]" />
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
      <div className="w-full max-w-md rounded-lg border border-[#DDD5C7] border-t-2 border-t-[#8E3B33] bg-[#FDFCFA] p-6">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E7C8C3] bg-[#F9ECEA] text-[#8E3B33]">
            <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h3 className="font-serif text-base font-semibold text-[#2C2824]">
            ¿Eliminar recordatorio?
          </h3>
        </div>
        <p className="text-sm leading-relaxed text-[#5C554E]">
          Estás a punto de eliminar{' '}
          <strong className="font-semibold text-[#2C2824]">{reminder.title}</strong>. Esta acción
          no se puede deshacer y desaparecerá de la agenda de los participantes.
        </p>
        <div className="mt-3 rounded-md border-l-2 border-l-[#C9C2B8] bg-[#F7F4EE] px-3 py-2">
          <p className="font-mono text-[11px] tabular-nums text-[#7A7269]">
            {formatReminderDateTime(reminder.remind_at)}
          </p>
        </div>
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3 py-2 text-xs text-[#8E3B33]"
          >
            {error}
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#5C554E] transition-colors hover:bg-[#EDE9E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 active:bg-[#E6E1D8] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30 active:bg-[#692923] disabled:cursor-not-allowed disabled:bg-[#EDE9E0] disabled:text-[#A39B91]"
          >
            {deleting && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
            Sí, eliminar recordatorio
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RemindersPage() {
  const { user } = useAuth();

  const [scope, setScope] = useState<ReminderTab>('received');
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
      setError(readableError(err, 'No se pudieron cargar los recordatorios.'));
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
      setToastMessage('Recordatorio marcado como leído.');
      notifyRemindersChanged();
    } catch (err) {
      setToastMessage(readableError(err, 'No se pudo marcar el recordatorio como leído.'));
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
      setToastMessage('Recordatorio eliminado correctamente.');
      notifyRemindersChanged();
    } catch (err) {
      setDeleteError(readableError(err, 'No se pudo eliminar el recordatorio.'));
    } finally {
      setDeleting(false);
    }
  };

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 ${
      active
        ? 'border-[#3F5E4D] bg-[#3F5E4D] text-[#FDFCFA]'
        : 'border-[#E6E1D8] bg-[#FDFCFA] text-[#5C554E] hover:border-[#C9C0B1] hover:bg-[#F7F4EE] hover:text-[#2C2824]'
    }`;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-lg border border-[#3F5E4D]/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg"
        >
          <div className="h-1.5 w-1.5 rounded-full bg-[#8FB59C]" />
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
      <div className="flex flex-col gap-4 border-b border-[#E6E1D8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-[#2C2824]">
            <BellRing className="h-6 w-6 text-[#3F5E4D]" strokeWidth={1.75} />
            Recordatorios
          </h1>
          <p className="mt-1 text-sm text-[#7A7269]">
            Programa avisos para ti o para el equipo y consulta los que has enviado.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739]"
        >
          <BellPlus className="h-4 w-4" strokeWidth={1.75} />
          Nuevo recordatorio
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Bandejas de recordatorios">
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
              scope === 'received' ? 'bg-[#FDFCFA]/20 text-[#FDFCFA]' : 'bg-[#F2EEE6] text-[#5C554E]'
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
              scope === 'sent' ? 'bg-[#FDFCFA]/20 text-[#FDFCFA]' : 'bg-[#F2EEE6] text-[#5C554E]'
            }`}
          >
            {sent.length}
          </span>
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <RemindersSkeleton />
      ) : error ? (
        <div className="rounded-lg border border-[#E7C8C3] bg-[#FDFCFA] p-8 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-[#8E3B33]" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-[#2C2824]">Error al cargar recordatorios</h3>
          <p className="mt-1 text-sm text-[#8E3B33]">{error}</p>
          <button
            type="button"
            onClick={loadReminders}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-4 py-2 text-xs font-medium text-[#8E3B33] transition-colors hover:border-[#8E3B33]/40 hover:bg-[#F4E1DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#EFD6D2]"
          >
            Reintentar
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D5CEC2] bg-[#FDFCFA] p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
            {scope === 'received' ? (
              <Inbox className="h-6 w-6" strokeWidth={1.75} />
            ) : (
              <Send className="h-6 w-6" strokeWidth={1.75} />
            )}
          </div>
          <h3 className="text-base font-semibold text-[#2C2824]">
            {scope === 'received'
              ? 'No tienes recordatorios recibidos'
              : 'Aún no has enviado recordatorios'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[#7A7269]">
            {scope === 'received'
              ? 'Cuando alguien del equipo programe un aviso para ti, aparecerá aquí y en la campana.'
              : 'Crea un recordatorio para ti o para un compañero del equipo clínico.'}
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739]"
          >
            <BellPlus className="h-4 w-4" strokeWidth={1.75} />
            Crear recordatorio
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleItems.map((reminder) => {
            const isUnread = reminder.is_read === 0;
            const isOwnReminder = reminder.sender_id === user?.id;
            const counterpart = isOwnReminder
              ? `Para ${reminder.recipient_name}`
              : `De ${reminder.sender_name}`;

            return (
              <li
                key={reminder.id}
                className={`rounded-lg border bg-[#FDFCFA] transition-colors ${
                  isUnread && scope === 'received'
                    ? 'border-[#C9D9CB]'
                    : 'border-[#E6E1D8]'
                }`}
              >
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                      isUnread && scope === 'received'
                        ? 'border-[#C9D9CB] bg-[#EFF4F0] text-[#3F5E4D]'
                        : 'border-[#E6E1D8] bg-[#F2EEE6] text-[#7A7269]'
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
                          <h2 className="truncate text-[15px] font-semibold text-[#2C2824]">
                            {reminder.title}
                          </h2>
                        </div>
                        {reminder.message && (
                          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#5C554E]">
                            {reminder.message}
                          </p>
                        )}
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          isUnread
                            ? 'border-[#EAD8B8] bg-[#FAF3E6] text-[#8A5A19]'
                            : 'border-[#CFE0D4] bg-[#EFF5F0] text-[#2F523B]'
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

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#8A8278]">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span className="font-mono tabular-nums">
                          {formatReminderDateTime(reminder.remind_at)}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {reminder.lead_days} {reminder.lead_days === 1 ? 'día' : 'días'} antes
                      </span>
                      <span className="font-medium uppercase tracking-[0.08em] text-[#A39B91]">
                        {counterpart}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EDE9E0] pt-3">
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsRead(reminder)}
                          disabled={markingId !== null}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#C9D9CB] bg-[#EFF4F0] px-2.5 py-1.5 text-xs font-medium text-[#3F5E4D] transition-colors hover:border-[#3F5E4D] hover:bg-[#3F5E4D] hover:text-[#FDFCFA] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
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
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-2.5 py-1.5 text-xs font-medium text-[#5C554E] transition-colors hover:border-[#3F5E4D]/40 hover:bg-[#F7F4EE] hover:text-[#2E4739] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30"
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
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-2.5 py-1.5 text-xs font-medium text-[#8A8278] transition-colors hover:border-[#E7C8C3] hover:bg-[#F9ECEA] hover:text-[#8E3B33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30"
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
