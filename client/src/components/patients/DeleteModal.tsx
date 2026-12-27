import { TrashIcon as Trash } from '@phosphor-icons/react';
import { LoadingSpinner } from '../ui/Loading';
import type { QuickNote } from '../../types/patient';
import Modal from '../ui/Modal';
import { modalSecondaryActionClass } from '../ui/modalFormStyles';

interface DeleteModalProps {
  note: QuickNote;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteModal({ note, isDeleting, onConfirm, onCancel }: DeleteModalProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-note-title"
      title="¿Eliminar nota rápida?"
      icon={<Trash className="h-4 w-4" />}
      iconClassName="text-danger-text"
      role="alertdialog"
      accent="danger"
      maxWidth="max-w-md"
      closeDisabled={isDeleting}
      footer={(
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className={modalSecondaryActionClass}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-danger-solid-border bg-[#8E3B33] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {isDeleting ? (
              <><LoadingSpinner size="sm" className="text-current" />Eliminando...</>
            ) : (
              'Eliminar nota'
            )}
          </button>
        </div>
      )}
    >
      <p className="mb-3 text-sm leading-relaxed text-ink-soft">
        Esta acción eliminará la nota rápida. No se puede deshacer.
      </p>
      <p className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-raised p-3 text-sm leading-relaxed text-ink">
        {note.content}
      </p>
    </Modal>
  );
}
