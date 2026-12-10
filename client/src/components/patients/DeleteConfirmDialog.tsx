import { AlertTriangle, Archive } from 'lucide-react';
import type { Patient } from '../../types/patient';

interface Props {
  patient: Patient;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** `archive` mueve el expediente a la papelera; `purge` lo borra para siempre. */
  mode?: 'archive' | 'purge';
}

export default function DeleteConfirmDialog({
  patient,
  deleting,
  onConfirm,
  onCancel,
  mode = 'archive',
}: Props) {
  const isPurge = mode === 'purge';
  const patientName = `${patient.first_name} ${patient.last_name}`.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2824]/55 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-patient-title"
        className="w-full max-w-md rounded-lg bg-surface p-6 border border-line-strong border-t-2 border-t-danger-solid-border"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger-tint border border-danger-border text-danger-text">
            {isPurge ? <AlertTriangle className="h-5 w-5" /> : <Archive className="h-5 w-5" />}
          </div>
          <h3 id="delete-patient-title" className="text-base font-serif font-semibold text-ink">
            {isPurge
              ? `¿Eliminar definitivamente a ${patientName}?`
              : `¿Archivar a ${patientName}?`}
          </h3>
        </div>
        <p className="text-sm text-ink-soft leading-relaxed">
          {isPurge ? (
            <>
              Vas a eliminar para siempre el expediente de{' '}
              <strong className="font-semibold text-ink">{patientName}</strong>. Esta eliminación es permanente,
              no se puede restaurar y también borrará sus sesiones, citas, archivos y notas asociadas.
            </>
          ) : (
            <>
              El expediente de{' '}
              <strong className="font-semibold text-ink">{patientName}</strong> se moverá
              a la papelera y dejará de aparecer en el directorio principal. Podrás restaurarlo desde la papelera.
            </>
          )}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft hover:bg-surface-hover active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 disabled:opacity-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed transition-colors ${
              isPurge
                ? 'bg-[#8E3B33] hover:bg-[#7A312A] active:bg-[#692923] focus-visible:ring-danger-text/30 disabled:bg-surface-hover disabled:text-ink-faint'
                : 'bg-[#3F5E4D] hover:bg-[#35503F] active:bg-[#2E4739] focus-visible:ring-brand-ring/40 disabled:bg-surface-hover disabled:text-ink-faint'
            }`}
          >
            {deleting && <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
            {isPurge ? 'Sí, eliminar definitivamente' : 'Sí, archivar'}
          </button>
        </div>
      </div>
    </div>
  );
}
