import { Trash2, Loader2 } from 'lucide-react';
import type { QuickNote } from '../../types/patient';

interface DeleteModalProps {
  note: QuickNote;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteModal({ note, isDeleting, onConfirm, onCancel }: DeleteModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2824]/55 backdrop-blur-sm animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-note-title"
        className="w-full max-w-md rounded-lg bg-surface p-6 border border-line-strong border-t-2 border-t-danger-solid-border space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger-tint border border-danger-border text-danger-text">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 id="delete-note-title" className="text-base font-serif font-semibold text-ink">
              ¿Eliminar esta nota rápida?
            </h3>
            <p className="text-xs text-ink-muted">
              La nota se eliminará permanentemente y no se podrá restaurar.
            </p>
          </div>
        </div>

        <p className="text-xs text-ink-soft bg-surface-raised p-3 rounded-lg border border-line border-l-2 border-l-line-emphasis max-h-32 overflow-y-auto leading-relaxed whitespace-pre-wrap">
          {note.content}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink-soft hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 disabled:opacity-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed transition-colors"
          >
            {isDeleting ? (
              <><Loader2 className="h-3.5 w-3.5 animate-spin" />Eliminando...</>
            ) : (
              'Eliminar Nota'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
