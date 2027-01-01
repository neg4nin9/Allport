import { RepeatIcon as Repeat } from '@phosphor-icons/react';
import type { AppointmentScope } from '../../types/appointment';
import Modal from '../ui/Modal';
import { LoadingSpinner } from '../ui/Loading';
import ScopeRadioGroup, { type ScopeOption } from './ScopeRadioGroup';

const EDIT_SCOPE_OPTIONS: ScopeOption[] = [
  {
    value: 'single',
    label: 'Solo esta cita',
    description: 'Aplica los cambios únicamente a esta sesión (se marcará como excepción).',
  },
  {
    value: 'following',
    label: 'Esta y las siguientes',
    description: 'Actualiza esta sesión y reprograma las ocurrencias futuras pendientes o confirmadas.',
  },
  {
    value: 'series',
    label: 'Toda la serie',
    description: 'Actualiza título, color y notas en toda la serie (conserva completadas y excepciones).',
  },
];

interface EditScopeDialogProps {
  open: boolean;
  editScope: AppointmentScope;
  saving: boolean;
  onScopeChange: (scope: AppointmentScope) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function EditScopeDialog({
  open,
  editScope,
  saving,
  onScopeChange,
  onCancel,
  onConfirm,
}: EditScopeDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      titleId="edit-scope-title"
      title="Editar cita recurrente"
      description="Esta cita pertenece a una serie. ¿A qué citas deseas aplicar estos cambios?"
      maxWidth="max-w-md"
      icon={<Repeat className="h-4 w-4" />}
      iconClassName="border-success-border bg-success-tint text-brand-text"
      closeDisabled={saving}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="secondary-action disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onConfirm}
            aria-busy={saving}
            className="primary-action disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {saving ? (
              <>
                <LoadingSpinner />
                <span key="saving" className="fade-enter">Guardando...</span>
              </>
            ) : (
              'Aplicar cambios'
            )}
          </button>
        </div>
      }
    >
      <ScopeRadioGroup
        name="edit-series-scope"
        options={EDIT_SCOPE_OPTIONS}
        value={editScope}
        onChange={onScopeChange}
        tone="brand"
      />
    </Modal>
  );
}
