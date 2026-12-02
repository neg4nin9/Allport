import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  X,
  BellPlus,
  AlertCircle,
  CalendarClock,
  AlignLeft,
  Users,
  UserRound,
  Clock,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import { notifyRemindersChanged } from '../../hooks/useReminders';
import type { Notification, ReminderRecipient } from '../../types/notification';

interface ReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (message: string) => void;
  reminderToEdit?: Notification | null;
  defaultRecipientId?: number | null;
}

const LEAD_DAY_OPTIONS = [0, 1, 3, 7, 14] as const;

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  therapist: 'Terapeuta',
  assistant: 'Asistente',
};

const EMPTY_FORM = {
  recipient_id: '',
  title: '',
  message: '',
  remind_at: '',
  lead_days: '3',
};

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** Converts an ISO string into the local `datetime-local` input value. */
function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** Default reminder: tomorrow at 09:00 local time. */
function defaultRemindAt(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return toDateTimeLocal(date.toISOString());
}

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

export default function ReminderModal({
  isOpen,
  onClose,
  onSaved,
  reminderToEdit,
  defaultRecipientId,
}: ReminderModalProps) {
  const { user } = useAuth();
  const isEditing = Boolean(reminderToEdit);

  const [recipients, setRecipients] = useState<ReminderRecipient[]>([]);
  const [recipientsLoading, setRecipientsLoading] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the team directory used by the recipient selector.
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setRecipientsLoading(true);

    notificationService
      .getRecipients()
      .then((data) => {
        if (!cancelled) setRecipients(data);
      })
      .catch(() => {
        // Fall back to the current user so a reminder can still be created.
        if (!cancelled) setRecipients([]);
      })
      .finally(() => {
        if (!cancelled) setRecipientsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Seed the form whenever the modal opens or the edited reminder changes.
  useEffect(() => {
    if (!isOpen) return;

    if (reminderToEdit) {
      setFormData({
        recipient_id: String(reminderToEdit.recipient_id),
        title: reminderToEdit.title,
        message: reminderToEdit.message ?? '',
        remind_at: toDateTimeLocal(reminderToEdit.remind_at),
        lead_days: String(reminderToEdit.lead_days ?? 3),
      });
    } else {
      const fallbackRecipient = defaultRecipientId ?? user?.id ?? null;
      setFormData({
        ...EMPTY_FORM,
        recipient_id: fallbackRecipient ? String(fallbackRecipient) : '',
        remind_at: defaultRemindAt(),
      });
    }

    setError(null);
  }, [isOpen, reminderToEdit, defaultRecipientId, user?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  // Current user is always a valid recipient even if the directory failed.
  const recipientOptions = useMemo<ReminderRecipient[]>(() => {
    const list = [...recipients];
    if (user && !list.some((recipient) => recipient.id === user.id)) {
      list.unshift({ id: user.id, full_name: user.full_name, role: user.role });
    }
    return list;
  }, [recipients, user]);

  if (!isOpen) return null;

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const recipientId = Number(formData.recipient_id);
    if (!Number.isSafeInteger(recipientId) || recipientId <= 0) {
      setError('Selecciona el destinatario del recordatorio.');
      return;
    }

    if (!formData.title.trim()) {
      setError('El título del recordatorio es obligatorio.');
      return;
    }

    if (!formData.remind_at) {
      setError('La fecha y hora del recordatorio son obligatorias.');
      return;
    }

    const remindDate = new Date(formData.remind_at);
    if (Number.isNaN(remindDate.getTime())) {
      setError('La fecha y hora del recordatorio no son válidas.');
      return;
    }

    const leadDays = Number.parseInt(formData.lead_days, 10);
    if (!Number.isFinite(leadDays) || leadDays < 0) {
      setError('Los días de antelación no son válidos.');
      return;
    }

    setSaving(true);

    try {
      if (isEditing && reminderToEdit) {
        await notificationService.update(reminderToEdit.id, {
          title: formData.title.trim(),
          message: formData.message.trim() || null,
          remind_at: remindDate.toISOString(),
          lead_days: leadDays,
        });
      } else {
        await notificationService.create({
          type: 'reminder',
          recipient_id: recipientId,
          title: formData.title.trim(),
          message: formData.message.trim() || null,
          remind_at: remindDate.toISOString(),
          lead_days: leadDays,
        });
      }

      notifyRemindersChanged();
      onSaved?.(
        isEditing
          ? 'Recordatorio actualizado correctamente.'
          : 'Recordatorio creado correctamente.',
      );
      onClose();
    } catch (err) {
      setError(readableError(err, 'No se pudo guardar el recordatorio. Intenta de nuevo.'));
    } finally {
      setSaving(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-[#7A7269]';
  const fieldClass =
    'w-full rounded-md border border-[#DDD5C7] bg-[#FDFCFA] py-2.5 text-sm text-[#2C2824] placeholder:text-[#A39B91] transition-colors hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20 disabled:cursor-not-allowed disabled:bg-[#F2EEE6] disabled:text-[#8A8278]';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39B91] transition-colors group-focus-within:text-[#3F5E4D]';
  const sectionRule = 'mb-3 flex items-center gap-2 border-b border-[#EDE9E0] pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#7A7269]';

  const selectedRecipient = recipientOptions.find(
    (recipient) => String(recipient.id) === formData.recipient_id,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reminder-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E1D8] px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
              <BellPlus className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A39B91]">
                Agenda clínica
              </p>
              <h3
                id="reminder-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-[#2C2824]"
              >
                {isEditing ? 'Editar Recordatorio' : 'Nuevo Recordatorio'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#7A7269]">
                {isEditing
                  ? 'Actualiza el contenido y la fecha del recordatorio'
                  : 'Programa un aviso para ti o para otro miembro del equipo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-[#8A8278] transition-colors hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E6E1D8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3.5 py-3 text-[13px] leading-snug text-[#8E3B33]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            {/* 01 · Destinatario */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  01
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Destinatario</h4>
              </div>
              <label htmlFor="reminder-recipient" className={labelClass}>
                ¿Para quién es el recordatorio?{' '}
                <span className="text-[#8E3B33]">*</span>
              </label>
              <div className="group relative">
                <Users className={iconClass} strokeWidth={1.75} />
                <select
                  id="reminder-recipient"
                  name="recipient_id"
                  required
                  value={formData.recipient_id}
                  onChange={handleChange}
                  disabled={isEditing || recipientsLoading}
                  className={`${fieldClass} cursor-pointer appearance-none pl-10 pr-9`}
                >
                  <option value="">
                    {recipientsLoading ? 'Cargando equipo…' : 'Seleccionar destinatario…'}
                  </option>
                  {recipientOptions.map((recipient) => (
                    <option key={recipient.id} value={String(recipient.id)}>
                      {recipient.full_name}
                      {user && recipient.id === user.id ? ' (yo)' : ''}
                      {recipient.role ? ` · ${ROLE_LABELS[recipient.role] ?? recipient.role}` : ''}
                    </option>
                  ))}
                </select>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A39B91]"
                >
                  ▾
                </span>
              </div>
              {isEditing ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#A39B91]">
                  El destinatario no puede modificarse una vez creado el recordatorio.
                </p>
              ) : (
                selectedRecipient &&
                user &&
                selectedRecipient.id === user.id && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#A39B91]">
                    Es un recordatorio personal; aparecerá en tu bandeja de recibidos.
                  </p>
                )
              )}
            </section>

            {/* 02 · Contenido */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  02
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Contenido</h4>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="reminder-title" className={labelClass}>
                    Título <span className="text-[#8E3B33]">*</span>
                  </label>
                  <div className="group relative">
                    <UserRound className={iconClass} strokeWidth={1.75} />
                    <input
                      id="reminder-title"
                      type="text"
                      name="title"
                      required
                      maxLength={200}
                      placeholder="Ej. Revisar expediente de Ana García"
                      value={formData.title}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reminder-message" className={labelClass}>
                    Mensaje <span className="normal-case text-[#A39B91]">(opcional)</span>
                  </label>
                  <div className="group relative">
                    <AlignLeft className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#A39B91] transition-colors group-focus-within:text-[#3F5E4D]" strokeWidth={1.75} />
                    <textarea
                      id="reminder-message"
                      name="message"
                      rows={3}
                      maxLength={2000}
                      placeholder="Detalle o indicaciones para el recordatorio…"
                      value={formData.message}
                      onChange={handleChange}
                      className={`${fieldClass} resize-none pl-10 pr-3.5`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 03 · Programación */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  03
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Programación</h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reminder-remind-at" className={labelClass}>
                    Fecha y hora <span className="text-[#8E3B33]">*</span>
                  </label>
                  <div className="group relative">
                    <CalendarClock className={iconClass} strokeWidth={1.75} />
                    <input
                      id="reminder-remind-at"
                      type="datetime-local"
                      name="remind_at"
                      required
                      value={formData.remind_at}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reminder-lead-days" className={labelClass}>
                    Días de antelación
                  </label>
                  <div className="group relative">
                    <Clock className={iconClass} strokeWidth={1.75} />
                    <select
                      id="reminder-lead-days"
                      name="lead_days"
                      value={formData.lead_days}
                      onChange={handleChange}
                      className={`${fieldClass} cursor-pointer appearance-none pl-10 pr-9`}
                    >
                      {LEAD_DAY_OPTIONS.map((option) => (
                        <option key={option} value={String(option)}>
                          {option === 0
                            ? 'El mismo día'
                            : `${option} ${option === 1 ? 'día' : 'días'} antes`}
                        </option>
                      ))}
                    </select>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A39B91]"
                    >
                      ▾
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#A39B91]">
                El recordatorio aparecerá en la campana de notificaciones dentro de la ventana de
                antelación configurada.
              </p>
            </section>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-[#E6E1D8] bg-[#F7F4EE]/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-[#A39B91] sm:order-1">
              Los campos con <span className="text-[#8E3B33]">*</span> son obligatorios
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#5C554E] transition-colors hover:border-[#D5CEC2] hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E9E4D9] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-[#E3DCD0] disabled:bg-[#EDE9E0] disabled:text-[#A39B91]"
              >
                {saving && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Crear Recordatorio'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
