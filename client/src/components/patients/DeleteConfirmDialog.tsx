import { WarningIcon as Warning, ArchiveIcon as Archive } from '@phosphor-icons/react';
import type { Patient } from '../../types/patient';
import { LoadingSpinner } from '../ui/Loading';
import Modal from '../ui/Modal';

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

  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-patient-title"
      title={isPurge ? '¿Eliminar definitivamente?' : '¿Archivar paciente?'}
      icon={isPurge ? <Warning className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
      iconClassName="text-danger-text"
      role="alertdialog"
      accent="danger"
      maxWidth="max-w-md"
      bodyClassName="px-5 py-5 sm:px-6"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="secondary-action disabled:cursor-not-allowed disabled:opacity-60"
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
            {deleting && <LoadingSpinner className="text-current" />}
            {isPurge ? 'Sí, eliminar definitivamente' : 'Sí, archivar'}
          </button>
        </div>
      }
    >
        <p className="text-sm leading-relaxed text-ink-soft">
          {isPurge ? (
            <>
              Vas a eliminar para siempre el expediente de{' '}
              <strong className="font-semibold text-ink">{patient.first_name} {patient.last_name}</strong>. Esta
              acción no se puede deshacer y borrará también sus sesiones, citas, archivos y notas asociadas.
            </>
          ) : (
            <>
              El expediente de{' '}
              <strong className="font-semibold text-ink">{patient.first_name} {patient.last_name}</strong> se moverá
              a la papelera y dejará de aparecer en el listado principal. Podrás restaurarlo cuando quieras.
            </>
          )}
        </p>
    </Modal>
  );
}
