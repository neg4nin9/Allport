import type { SessionItem } from '../../types/session';

interface DeleteSessionDialogProps {
  session: SessionItem;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteSessionDialog({ session, deleting, onConfirm, onCancel }: DeleteSessionDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2824]/55 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg bg-[#FDFCFA] p-6 border border-[#DDD5C7] border-t-2 border-t-[#8E3B33]">
        <h3 className="text-base font-serif font-semibold text-[#2C2824] mb-2">¿Eliminar sesión clínica?</h3>
        <p className="text-sm text-[#5C554E] leading-relaxed">
          ¿Seguro que deseas eliminar la sesión del{' '}
          <strong className="font-mono tabular-nums font-semibold text-[#2C2824]">{session.session_date}</strong>{' '}
          <span className="font-mono tabular-nums text-[#7A7269]">(ID #{session.id})</span>? Esta acción no se puede deshacer.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#5C554E] hover:bg-[#EDE9E0] active:bg-[#E6E1D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 disabled:opacity-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30 disabled:bg-[#EDE9E0] disabled:text-[#A39B91] disabled:cursor-not-allowed transition-colors"
          >
            {deleting ? 'Eliminando...' : 'Eliminar Sesión'}
          </button>
        </div>
      </div>
    </div>
  );
}
