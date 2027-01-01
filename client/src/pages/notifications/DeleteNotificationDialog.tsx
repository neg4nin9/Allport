import { WarningIcon as Warning } from '@phosphor-icons/react';
import Modal from '../../components/ui/Modal';
import { LoadingSpinner } from '../../components/ui/Loading';
import { formatNotificationDateTime } from '../../utils/notifications';
import type { Notification } from '../../types/notification';

interface DeleteNotificationDialogProps {
  notification: Notification;
  deleting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteNotificationDialog({
  notification,
  deleting,
  error,
  onConfirm,
  onCancel,
}: DeleteNotificationDialogProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-notification-title"
      title="¿Eliminar notificación?"
      role="alertdialog"
      accent="danger"
      icon={<Warning className="h-4 w-4" weight="regular" />}
      iconClassName="text-danger-text"
      maxWidth="max-w-md"
      closeDisabled={deleting}
      mobileSheet
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="secondary-action min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="danger-action min-h-11 w-full disabled:cursor-not-allowed sm:min-h-10 sm:w-auto"
          >
            {deleting && <LoadingSpinner size="sm" className="text-current" />}
            Sí, eliminar notificación
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        Estás a punto de eliminar{' '}
        <strong className="font-semibold text-ink">{notification.title}</strong>. Esta acción
        no se puede deshacer y desaparecerá de la agenda de los participantes.
      </p>
      <div className="mt-3 rounded-md border-l-2 border-l-line-emphasis bg-surface-raised px-3 py-2">
        <p className="font-mono text-[11px] tabular-nums text-ink-muted">
          {formatNotificationDateTime(notification.scheduled_at)}
        </p>
      </div>
      {error && (
        <div
          role="alert"
          className="error-enter mt-4 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs text-danger-text"
        >
          {error}
        </div>
      )}
    </Modal>
  );
}
