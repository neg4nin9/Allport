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
  const [fieldErrors, setFieldErrors] = useState<{
    recipient_id?: string;
    title?: string;
    remind_at?: string;
    lead_days?: string;
  }>({});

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
    setFieldErrors({});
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
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const recipientId = Number(formData.recipient_id);
    if (!Number.isSafeInteger(recipientId) || recipientId <= 0) {
      setFieldErrors({ recipient_id: 'Selecciona el destinatario de la notificación.' });
      return;
    }

    if (!formData.title.trim()) {
      setFieldErrors({ title: 'Escribe un título breve que indique qué debe revisarse.' });
      return;
    }

    if (!formData.remind_at) {
      setFieldErrors({ remind_at: 'Selecciona la fecha y hora en que debe aparecer.' });
      return;
    }

    const remindDate = new Date(formData.remind_at);
    if (Number.isNaN(remindDate.getTime())) {
      setFieldErrors({ remind_at: 'Introduce una fecha y hora válidas.' });
      return;
    }

    if (!isEditing && remindDate.getTime() <= Date.now()) {
      setFieldErrors({ remind_at: 'La notificación debe programarse después de este momento.' });
      return;
    }

    const leadDays = Number.parseInt(formData.lead_days, 10);
    if (!Number.isFinite(leadDays) || leadDays < 0) {
      setFieldErrors({ lead_days: 'Selecciona cuántos días antes debe aparecer.' });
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
          ? 'Notificación actualizada correctamente.'
          : 'Notificación creada correctamente.',
      );
      onClose();
    } catch (err) {
      setError(readableError(err, 'No se pudo guardar la notificación. Intenta de nuevo.'));
    } finally {
      setSaving(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'w-full rounded-md border border-line-strong bg-surface py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-ghost';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule = 'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';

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
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <BellPlus className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                Agenda clínica
              </p>
              <h3
                id="reminder-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar Notificación' : 'Nueva Notificación'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {isEditing
                  ? 'Actualiza el contenido y la fecha de la notificación'
                  : 'Programa un aviso para ti o para otro miembro del equipo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50"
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
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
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
                ¿Para quién es la notificación?{' '}
                <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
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
                  aria-invalid={Boolean(fieldErrors.recipient_id)}
                  aria-describedby={fieldErrors.recipient_id ? 'reminder-recipient-error' : undefined}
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
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                >
                  ▾
                </span>
              </div>
              {isEditing ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                  El destinatario no puede modificarse una vez creada la notificación.
                </p>
              ) : (
                selectedRecipient &&
                user &&
                selectedRecipient.id === user.id && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                    Es una notificación personal; aparecerá en tu bandeja de recibidos.
                  </p>
                )
              )}
              {fieldErrors.recipient_id && (
                <p id="reminder-recipient-error" role="alert" className="mt-1.5 text-[11px] font-medium text-danger-text">
                  {fieldErrors.recipient_id}
                </p>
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
                    Título <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                  </label>
                  <div className="group relative">
                    <UserRound className={iconClass} strokeWidth={1.75} />
                    <input
                      id="reminder-title"
                      type="text"
                      name="title"
                      required
                      maxLength={200}
                      placeholder="Ej. Revisar informe de seguimiento"
                      value={formData.title}
                      onChange={handleChange}
                      aria-invalid={Boolean(fieldErrors.title)}
                      aria-describedby={fieldErrors.title ? 'reminder-title-error' : 'reminder-title-help'}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                  <p id="reminder-title-help" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                    Usa una acción breve, como “Revisar”, “Confirmar” o “Actualizar”.
                  </p>
                  {fieldErrors.title && (
                    <p id="reminder-title-error" role="alert" className="mt-1.5 text-[11px] font-medium text-danger-text">
                      {fieldErrors.title}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="reminder-message" className={labelClass}>
                    Mensaje <span className="normal-case text-ink-faint">(opcional)</span>
                  </label>
                  <div className="group relative">
                    <AlignLeft className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-faint transition-colors group-focus-within:text-brand-text" strokeWidth={1.75} />
                    <textarea
                      id="reminder-message"
                      name="message"
                      rows={3}
                      maxLength={2000}
                      placeholder="Detalle o indicaciones para la notificación…"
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
                    Fecha y hora <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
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
                      aria-invalid={Boolean(fieldErrors.remind_at)}
                      aria-describedby={fieldErrors.remind_at ? 'reminder-remind-at-error' : 'reminder-remind-at-help'}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                  {fieldErrors.remind_at && (
                    <p id="reminder-remind-at-error" role="alert" className="mt-1.5 text-[11px] font-medium text-danger-text">
                      {fieldErrors.remind_at}
                    </p>
                  )}
                  <p id="reminder-remind-at-help" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                    Debe ser posterior al momento actual.
                  </p>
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
                      aria-invalid={Boolean(fieldErrors.lead_days)}
                      aria-describedby={fieldErrors.lead_days ? 'reminder-lead-days-error' : 'reminder-lead-days-help'}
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
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                    >
                      ▾
                    </span>
                  </div>
                </div>
              </div>
              {fieldErrors.lead_days && (
                <p id="reminder-lead-days-error" role="alert" className="mt-1.5 text-[11px] font-medium text-danger-text">
                  {fieldErrors.lead_days}
                </p>
              )}
              <p id="reminder-lead-days-help" className="mt-2 text-[11px] leading-relaxed text-ink-faint">
                La notificación aparecerá en la campana de notificaciones dentro de la ventana de
                antelación configurada.
              </p>
            </section>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              Los campos con <span className="text-xs font-semibold leading-none text-danger-bright-text">*</span> son obligatorios
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {saving && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Crear Notificación'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
