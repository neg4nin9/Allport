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
      <div className="w-full max-w-md rounded-lg bg-[#FDFCFA] p-6 border border-[#DDD5C7] border-t-2 border-t-[#8E3B33] space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F9ECEA] border border-[#E7C8C3] text-[#8E3B33]">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-serif font-semibold text-[#2C2824]">¿Eliminar nota rápida?</h3>
            <p className="text-xs text-[#7A7269]">Esta anotación será eliminada definitivamente.</p>
          </div>
        </div>

        <p className="text-xs text-[#5C554E] bg-[#F7F4EE] p-3 rounded-lg border border-[#E6E1D8] border-l-2 border-l-[#C9C2B8] max-h-32 overflow-y-auto leading-relaxed whitespace-pre-wrap">
          {note.content}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] px-4 py-2 text-xs font-semibold text-[#5C554E] hover:bg-[#EDE9E0] active:bg-[#E6E1D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 disabled:opacity-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30 disabled:bg-[#EDE9E0] disabled:text-[#A39B91] disabled:cursor-not-allowed transition-colors"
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
