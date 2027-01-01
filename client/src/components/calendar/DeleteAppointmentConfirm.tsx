import { WarningIcon as Warning } from '@phosphor-icons/react';
import type { AppointmentScope } from '../../types/appointment';
import Modal from '../ui/Modal';
import ScopeRadioGroup, { type ScopeOption } from './ScopeRadioGroup';

const DELETE_SCOPE_OPTIONS: ScopeOption[] = [
  {
    value: 'single',
    label: 'Solo esta cita',
    description: 'Elimina únicamente esta sesión.',
  },
  {
    value: 'following',
    label: 'Esta y las siguientes',
    description: 'Elimina esta sesión y las ocurrencias futuras no completadas.',
  },
  {
    value: 'series',
    label: 'Toda la serie',
    description: 'Elimina todas las citas no completadas de esta serie.',
  },
];

interface DeleteAppointmentConfirmProps {
  open: boolean;
  isSeries: boolean;
  deleteScope: AppointmentScope;
  deleting: boolean;
  onScopeChange: (scope: AppointmentScope) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteAppointmentConfirm({
  open,
  isSeries,
  deleteScope,
  deleting,
  onScopeChange,
  onConfirm,
  onCancel,
}: DeleteAppointmentConfirmProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      titleId="delete-appointment-title"
      title={isSeries ? '¿Eliminar cita recurrente?' : '¿Eliminar esta cita?'}
      role="alertdialog"
      accent="danger"
      maxWidth="max-w-md"
      icon={<Warning className="h-4 w-4" />}
      iconClassName="border-danger-border bg-danger-tint text-danger-text"
      closeDisabled={deleting}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="secondary-action text-ink-soft disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="danger-action"
          >
            <span key={deleting ? 'deleting' : 'confirm'} className="fade-enter">
              {deleting ? 'Eliminando...' : 'Confirmar eliminación'}
            </span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="error-enter rounded-lg border border-danger-border bg-danger-tint p-4 text-sm leading-relaxed text-danger-deep-text">
          {isSeries
            ? 'Esta cita forma parte de una serie. Elige el alcance de la eliminación (las citas completadas se conservan).'
            : 'Esta acción quitará la cita permanentemente de la agenda. No podrá recuperarse.'}
        </div>

        {isSeries && (
          <section aria-labelledby="delete-series-scope-label" className="space-y-2">
            <h4 id="delete-series-scope-label" className="field-label">
              Alcance de la eliminación
            </h4>
            <ScopeRadioGroup
              name="delete-series-scope"
              options={DELETE_SCOPE_OPTIONS}
              value={deleteScope}
              onChange={onScopeChange}
              tone="danger"
            />
          </section>
        )}
      </div>
    </Modal>
  );
}
