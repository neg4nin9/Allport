import type { SessionItem } from '../../types/session';
import { formatDate } from '../../utils/dateFormat';
import { WarningIcon as Warning, TrashIcon as Trash } from '@phosphor-icons/react';
import Modal from '../ui/Modal';

interface DeleteSessionDialogProps {
  session: SessionItem;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteSessionDialog({ session, deleting, onConfirm, onCancel }: DeleteSessionDialogProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-session-title"
      title="¿Eliminar sesión clínica?"
      icon={<Warning className="h-4 w-4" />}
      iconClassName="text-danger-text"
      role="alertdialog"
      accent="danger"
      maxWidth="max-w-md"
      closeDisabled={deleting}
      bodyClassName="min-h-0 flex-1 px-5 py-5 sm:px-6"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="secondary-action disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-danger-solid-border px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
          >
            <Trash className="h-4 w-4" />
            {deleting ? 'Eliminando...' : 'Eliminar sesión'}
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        ¿Seguro que deseas eliminar la sesión del{' '}
        <strong className="font-mono font-semibold tabular-nums text-ink">{formatDate(session.session_date)}</strong>{' '}
        <span className="font-mono tabular-nums text-ink-muted">(ID #{session.id})</span>? Esta acción no se puede deshacer.
      </p>
    </Modal>
  );
}
