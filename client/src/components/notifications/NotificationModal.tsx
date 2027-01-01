import Modal from '../ui/Modal';
import { modalPrimaryActionClass, modalSecondaryActionClass } from '../ui/modalFormStyles';
import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { BellSimpleIcon as BellSimple, CalendarIcon as Calendar, TextAlignLeftIcon as TextAlignLeft, UsersIcon as Users, UserCircleIcon as UserCircle } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import { notifyNotificationsChanged } from '../../hooks/useNotifications';
import type { Notification, NotificationRecipient } from '../../types/notification';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner } from '../ui/Loading';
import DynamicCollapsible from '../ui/DynamicCollapsible';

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

  const recipientOptions = useMemo<NotificationRecipient[]>(() => {
    const list = [...recipients];
    if (notificationToEdit && !list.some((recipient) => recipient.id === notificationToEdit.recipient_id)) {
      list.unshift({ id: notificationToEdit.recipient_id, full_name: notificationToEdit.recipient_name, role: '' });
    }
    return list;
  }, [recipients, notificationToEdit]);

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
    'mb-1.5 flex h-6 items-center text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-ghost';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule = 'mb-2 flex items-center gap-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';

  const selectedRecipient = recipientOptions.find(
    (recipient) => String(recipient.id) === formData.recipient_id,
  );

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      closeDisabled={saving}
      titleId="notification-modal-title"
      title={isEditing ? 'Editar notificación' : 'Nueva notificación'}
      icon={<BellSimple className="h-4 w-4" weight="regular" />}
      maxWidth="max-w-2xl"
      bodyClassName="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6"
      footer={
        <div className="flex w-full items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={modalSecondaryActionClass}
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
            form="notification-form"
            disabled={saving}
            className={modalPrimaryActionClass}
          >
            {saving && <LoadingSpinner size="sm" className="text-white" />}
            {isEditing ? 'Guardar cambios' : 'Crear notificación'}
          </SubmitAction>
        </div>
      }
    >
      <form
        id="notification-form"
        onInvalidCapture={(event) => handleFormInvalid(event, setError)}
        onChangeCapture={() => { if (error) setError(null); }}
        onSubmit={handleSubmit}
        className="space-y-5"
      >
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
            <Users className={iconClass} weight="regular" />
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
            <DynamicCollapsible
              open={Boolean(selectedRecipient && user && selectedRecipient.id === user.id)}
            >
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                Es una notificación personal; aparecerá en tu bandeja de recibidos.
              </p>
            </DynamicCollapsible>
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
                <UserCircle className={iconClass} weight="regular" />
                <input
                  autoComplete="off"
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
                <TextAlignLeft className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-faint transition-colors group-focus-within:text-brand-text" weight="regular" />
                <textarea
                  autoComplete="off"
                  id="notification-message"
                  name="message"
                  rows={3}
                  maxLength={2000}
                  placeholder="Detalle o indicaciones para la notificación…"
                  value={formData.message}
                  onChange={handleChange}
                  className={`${fieldClass} h-auto resize-none py-2.5 pl-10 pr-3.5 leading-relaxed`}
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
              <Calendar className={`hidden sm:block ${iconClass}`} weight="regular" />
              <input
                id="notification-scheduled-at"
                type="datetime-local"
                name="scheduled_at"
                required
                value={formData.scheduled_at}
                onChange={handleChange}
                className={`${fieldClass} px-3.5 tabular-nums sm:pl-10`}
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
            La campana mostrará cuánto falta para esta fecha y agrupará el aviso
            según su cercanía.
          </p>
        </section>
      </form>
    </Modal>
  );
}
