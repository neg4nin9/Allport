import { Trash2 } from 'lucide-react';
import { LoadingSpinner } from '../ui/Loading';
import type { PatientFile } from '../../types/patient';
import { createPortal } from 'react-dom';

interface DeleteFileModalProps {
  file: PatientFile;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteFileModal({ file, isDeleting, onConfirm, onCancel }: DeleteFileModalProps) {
  return createPortal((
    <div className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div role="alertdialog" aria-modal="true" aria-labelledby="delete-file-title" className="modal-panel-enter w-full max-w-md rounded-lg border border-line bg-surface p-6 shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]">
        <div aria-hidden="true" className="-mx-6 -mt-6 mb-5 h-[2px] bg-[#8E3B33]" />
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-danger-border bg-danger-tint text-danger-text">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 id="delete-file-title" className="font-serif text-lg font-semibold text-ink">¿Eliminar archivo adjunto?</h3>
          </div>
        </div>

        <p className="my-5 truncate rounded-md border border-line bg-surface-raised p-3 font-mono text-sm font-medium text-ink">
          {file.original_name}
        </p>

        <div className="flex items-center justify-end gap-2.5 border-t border-line-soft pt-4">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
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
              <>
                <LoadingSpinner size="sm" className="text-current" />
                Eliminando...
              </>
            ) : (
              'Eliminar Archivo'
            )}
          </button>
        </div>
      </div>
    </div>
  ), document.body);
}
