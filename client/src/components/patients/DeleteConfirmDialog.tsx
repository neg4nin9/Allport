import { AlertTriangle } from 'lucide-react';
import type { Patient } from '../../types/patient';

interface Props {
  patient: Patient;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmDialog({ patient, deleting, onConfirm, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2824]/55 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg bg-surface p-6 border border-line-strong border-t-2 border-t-danger-solid-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger-tint border border-danger-border text-danger-text">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="text-base font-serif font-semibold text-ink">¿Eliminar paciente?</h3>
        </div>
        <p className="text-sm text-ink-soft leading-relaxed">
          Estás a punto de eliminar el expediente de{' '}
          <strong className="font-semibold text-ink">{patient.first_name} {patient.last_name}</strong>. Esta acción no se puede
          deshacer y borrará también sus sesiones, citas, archivos y notas asociadas.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 disabled:opacity-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7A312A] active:bg-[#692923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed transition-colors"
          >
            {deleting && <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
            Sí, eliminar expediente
          </button>
        </div>
      </div>
    </div>
  );
}
