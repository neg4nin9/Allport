import { TrashIcon as Trash } from '@phosphor-icons/react';
import { LoadingSpinner } from '../ui/Loading';
import type { PatientFile } from '../../types/patient';
import Modal from '../ui/Modal';

interface DeleteFileModalProps {
  file: PatientFile;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteFileModal({ file, isDeleting, onConfirm, onCancel }: DeleteFileModalProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-file-title"
      title="¿Eliminar archivo adjunto?"
      description="Esta acción no se puede deshacer."
      icon={<Trash className="h-4 w-4" />}
      iconClassName="text-danger-text"
      role="alertdialog"
      accent="danger"
      maxWidth="max-w-md"
      closeDisabled={isDeleting}
      bodyClassName="min-h-0 flex-1 px-5 py-5 sm:px-6"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="secondary-action disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-danger-solid-border bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {isDeleting ? (
              <>
                <LoadingSpinner size="sm" className="text-current" />
                Eliminando...
              </>
            ) : (
              'Eliminar Archivo'
            )}
          </button>
        </div>
      }
    >
      <p className="break-words rounded-lg border border-line bg-surface-raised px-3 py-2.5 font-mono text-sm font-medium text-ink">
        {file.original_name}
      </p>
    </Modal>
  );
}
