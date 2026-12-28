import { WarningCircleIcon as WarningCircle, TrashIcon as Trash } from '@phosphor-icons/react';
import Modal from '../ui/Modal';
import { LoadingSpinner } from '../ui/Loading';
import type { Contact } from '../../services/contact.service';

interface DeleteContactDialogProps {
  contact: Contact;
  deleting: boolean;
  error: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteContactDialog({
  contact,
  deleting,
  error,
  onConfirm,
  onCancel,
}: DeleteContactDialogProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-contact-title"
      title="¿Eliminar contacto?"
      role="alertdialog"
      accent="danger"
      icon={<Trash className="h-4 w-4" weight="regular" />}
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
            Sí, eliminar contacto
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        <strong className="font-semibold text-ink">{contact.full_name}</strong>{' '}
        dejará de estar disponible como destinatario de tus notificaciones.
        Las notificaciones ya enviadas no se modificarán.
      </p>
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs leading-relaxed text-danger-text"
        >
          <WarningCircle
            aria-hidden="true"
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            weight="regular"
          />
          <span>{error}</span>
        </div>
      )}
    </Modal>
  );
}
