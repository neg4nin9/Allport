import { Trash2, Loader2 } from 'lucide-react';
import type { PatientFile } from '../../types/patient';

interface DeleteFileModalProps {
  file: PatientFile;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteFileModal({ file, isDeleting, onConfirm, onCancel }: DeleteFileModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2824]/55 backdrop-blur-sm animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-file-title"
        className="w-full max-w-md rounded-lg bg-surface p-6 border border-line-strong space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger-tint border border-danger-border text-danger-text">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 id="delete-file-title" className="break-words text-base font-serif font-semibold text-ink">
              ¿Eliminar «{file.original_name}»?
            </h3>
            <p className="text-xs text-ink-muted">
              El archivo se eliminará permanentemente del expediente. No hay papelera ni opción para restaurarlo.
            </p>
          </div>
        </div>

        <p className="text-xs font-mono text-ink bg-surface-raised p-3 rounded-lg border border-line font-medium truncate">
          {file.original_name}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink-soft hover:bg-surface-hover hover:text-ink disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7A312A] active:bg-[#692923] disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Eliminando...
              </>
            ) : (
              'Eliminar Archivo'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
