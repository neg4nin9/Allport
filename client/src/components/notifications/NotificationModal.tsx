import { useFormDialogFocus } from '../ui/useFormDialogFocus';
import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  X,
  BellPlus,
  CalendarClock,
  AlignLeft,
  Users,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { createPortal } from 'react-dom';
import { notificationService } from '../../services/notification.service';
import { notifyNotificationsChanged } from '../../hooks/useNotifications';
import type { Notification, NotificationRecipient } from '../../types/notification';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner } from '../ui/Loading';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (message: string) => void;
  notificationToEdit?: Notification | null;
  defaultRecipientId?: number | null;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  therapist: 'Terapeuta',
  assistant: 'Asistente',
};

const EMPTY_FORM = {
  recipient_id: '',
  title: '',
  message: '',
  scheduled_at: '',
};

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function defaultScheduledAt(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return toDateTimeLocal(date.toISOString());
}

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

export default function NotificationModal({
  isOpen,
  onClose,
  onSaved,
  notificationToEdit,
  defaultRecipientId,
}: NotificationModalProps) {
  const { user } = useAuth();
  const isEditing = Boolean(notificationToEdit);

  const [recipients, setRecipients] = useState<NotificationRecipient[]>([]);
  const [recipientsLoading, setRecipientsLoading] = useState(false);
  const [recipientsError, setRecipientsError] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setRecipientsLoading(true);
    setRecipientsError(false);

    notificationService
      .getRecipients()
      .then((data) => {
        if (!cancelled) {
          setRecipients(data);
          if (!notificationToEdit) {
            setFormData((current) => ({
              ...current,
              recipient_id: data.some((item) => String(item.id) === current.recipient_id)
                ? current.recipient_id
                : data.some((item) => item.id === user?.id) ? String(user?.id) : '',
            }));
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRecipients([]);
          setRecipientsError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setRecipientsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, notificationToEdit, user?.id]);

  useEffect(() => {
    if (!isOpen) return;

    if (notificationToEdit) {
      setFormData({
        recipient_id: String(notificationToEdit.recipient_id),
        title: notificationToEdit.title,
        message: notificationToEdit.message ?? '',
        scheduled_at: toDateTimeLocal(notificationToEdit.scheduled_at),
      });
    } else {
      const fallbackRecipient = defaultRecipientId ?? user?.id ?? null;
      setFormData({
        ...EMPTY_FORM,
        recipient_id: fallbackRecipient ? String(fallbackRecipient) : '',
        scheduled_at: defaultScheduledAt(),
      });
    }

    setError(null);
  }, [isOpen, notificationToEdit, defaultRecipientId, user?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  const recipientOptions = useMemo<NotificationRecipient[]>(() => {
    const list = [...recipients];
    if (notificationToEdit && !list.some((recipient) => recipient.id === notificationToEdit.recipient_id)) {
      list.unshift({ id: notificationToEdit.recipient_id, full_name: notificationToEdit.recipient_name, role: '' });
    }
    return list;
  }, [recipients, notificationToEdit]);

  useFormDialogFocus(isOpen, 'notification-modal-title');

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
      focusFormField('notification-recipient', 'Selecciona el destinatario de la notificación.', setError);
      return;
    }
    if (!isEditing && !recipients.some((recipient) => recipient.id === recipientId)) {
      focusFormField('notification-recipient', 'El destinatario ya no está disponible.', setError);
      return;
    }

    if (!formData.title.trim()) {
      focusFormField('notification-title', 'El título de la notificación es obligatorio.', setError);
      return;
    }

    if (!formData.scheduled_at) {
      focusFormField('notification-scheduled-at', 'La fecha y hora de la notificación son obligatorias.', setError);
      return;
    }

    const scheduledDate = new Date(formData.scheduled_at);
    if (Number.isNaN(scheduledDate.getTime())) {
      focusFormField('notification-scheduled-at', 'La fecha y hora de la notificación no son válidas.', setError);
      return;
    }

    setSaving(true);

    try {
      if (isEditing && notificationToEdit) {
        await notificationService.update(notificationToEdit.id, {
          title: formData.title.trim(),
          message: formData.message.trim() || null,
          scheduled_at: scheduledDate.toISOString(),
        });
      } else {
        await notificationService.create({
          type: 'notification',
          recipient_id: recipientId,
          title: formData.title.trim(),
          message: formData.message.trim() || null,
          scheduled_at: scheduledDate.toISOString(),
        });
      }

      notifyNotificationsChanged();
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
    'w-full rounded-md border border-line-strong bg-surface py-2.5 text-base text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-ghost sm:text-sm';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule = 'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';

  const selectedRecipient = recipientOptions.find(
    (recipient) => String(recipient.id) === formData.recipient_id,
  );

  return createPortal((
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[#2C2824]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-modal-title"
        className="modal-panel-enter relative flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-line border-b-0 bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)] sm:rounded-lg sm:border-b"
        onClick={(event) => event.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <BellPlus className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h3
                id="notification-modal-title"
                className="font-serif text-lg leading-snug tracking-tight text-ink sm:text-xl"
              >
                {isEditing ? 'Editar Notificación' : 'Nueva Notificación'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar modal"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50 sm:h-auto sm:w-auto sm:p-1.5"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:space-y-6 sm:px-6 sm:py-6">
            <ErrorPopover message={error || ''} />

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Destinatario</h4>
              </div>
              <label htmlFor="notification-recipient" className={labelClass}>
                ¿Para quién es la notificación?{' '}
                <RequiredMark />
              </label>
              <div className="group relative">
                <Users className={iconClass} strokeWidth={1.75} />
                <select
                  id="notification-recipient"
                  name="recipient_id"
                  required
                  value={formData.recipient_id}
                  onChange={handleChange}
                  disabled={isEditing || recipientsLoading || recipientsError}
                  className={`${fieldClass} cursor-pointer appearance-none pl-10 pr-9`}
                >
                  <option value="">
                    {recipientsLoading ? 'Cargando destinatarios…' : 'Seleccionar destinatario…'}
                  </option>
                  {recipientOptions.map((recipient) => (
                    <option key={recipient.id} value={String(recipient.id)}>
                      {user && recipient.id === user.id ? 'Yo' : recipient.full_name}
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
              {recipientsError && !isEditing && (
                <p role="alert" className="mt-1.5 text-xs text-ink-muted">
                  No se pudieron cargar los destinatarios. Cierra y vuelve a abrir el formulario.
                </p>
              )}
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
            </section>

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Contenido</h4>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="notification-title" className={labelClass}>
                    Título <RequiredMark />
                  </label>
                  <div className="group relative">
                    <UserRound className={iconClass} strokeWidth={1.75} />
                    <input
                      id="notification-title"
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
                  <label htmlFor="notification-message" className={labelClass}>
                    Mensaje <span className="normal-case text-ink-faint">(opcional)</span>
                  </label>
                  <div className="group relative">
                    <AlignLeft className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-faint transition-colors group-focus-within:text-brand-text" strokeWidth={1.75} />
                    <textarea
                      id="notification-message"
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

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Programación</h4>
              </div>
              <div>
                <label htmlFor="notification-scheduled-at" className={labelClass}>
                  Fecha y hora <RequiredMark />
                </label>
                <div className="group relative">
                  <CalendarClock className={iconClass} strokeWidth={1.75} />
                  <input
                    id="notification-scheduled-at"
                    type="datetime-local"
                    name="scheduled_at"
                    required
                    value={formData.scheduled_at}
                    onChange={handleChange}
                    className={`${fieldClass} pl-10 pr-3.5`}
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
                La campana mostrará cuánto falta para esta fecha y agrupará el aviso
                según su cercanía.
              </p>
            </section>
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:flex-row sm:items-center sm:justify-end sm:px-6 sm:pb-4">
            <div className="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-11 w-full rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:w-auto"
              >
                Cancelar
              </button>
              <SubmitAction
                reason={!formData.recipient_id
                  ? 'Selecciona un destinatario.'
                  : !formData.title.trim()
                  ? 'Completa el título.'
                  : !formData.scheduled_at
                  ? 'Selecciona la fecha y hora.'
                  : ''}
                type="submit"
                disabled={saving}
                className="primary-action min-h-11 w-full disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint sm:min-h-10 sm:w-auto"
              >
                {saving && (
                  <LoadingSpinner size="sm" className="text-white" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Crear Notificación'}
              </SubmitAction>
            </div>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
}
