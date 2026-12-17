import type { SessionItem } from '../../types/session';
import { formatDate } from '../../utils/dateFormat';
import { createPortal } from 'react-dom';

interface DeleteSessionDialogProps {
  session: SessionItem;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteSessionDialog({ session, deleting, onConfirm, onCancel }: DeleteSessionDialogProps) {
  return createPortal((
    <div className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div role="alertdialog" aria-modal="true" aria-labelledby="delete-session-title" className="modal-panel-enter w-full max-w-md rounded-lg bg-surface p-6 border border-line-strong border-t-2 border-t-danger-solid-border">
        <h3 id="delete-session-title" className="text-base font-serif font-semibold text-ink mb-2">¿Eliminar sesión clínica?</h3>
        <p className="text-sm text-ink-soft leading-relaxed">
          ¿Seguro que deseas eliminar la sesión del{' '}
          <strong className="font-mono tabular-nums font-semibold text-ink">{formatDate(session.session_date)}</strong>{' '}
          <span className="font-mono tabular-nums text-ink-muted">(ID #{session.id})</span>? Esta acción no se puede deshacer.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 disabled:opacity-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed transition-colors"
          >
            {deleting ? 'Eliminando...' : 'Eliminar Sesión'}
          </button>
        </div>
      </div>
    </div>
  ), document.body);
}
