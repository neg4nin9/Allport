import { useFormDialogFocus } from '../ui/useFormDialogFocus';
import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import React, { useState, useEffect } from 'react';
import { XIcon as X, TargetIcon as Target, CalendarIcon as Calendar, FileTextIcon as FileText, FlagIcon as Flag } from '@phosphor-icons/react';
import { patientService } from '../../services/patient.service';
import type {
  TherapeuticGoal,
  TherapeuticGoalStatus,
  CreateTherapeuticGoalInput,
  UpdateTherapeuticGoalInput,
} from '../../types/patient';
import { createPortal } from 'react-dom';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner } from '../ui/Loading';
import { usePresence } from '../../hooks/usePresence';

interface GoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: number;
  onSaved: (goal: TherapeuticGoal) => void;
  goalToEdit?: TherapeuticGoal | null;
}

const STATUS_OPTIONS: { value: TherapeuticGoalStatus; label: string }[] = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'achieved', label: 'Conseguido' },
];

export default function GoalModal({
  isOpen,
  onClose,
  patientId,
  onSaved,
  goalToEdit,
}: GoalModalProps) {
  const isEditing = Boolean(goalToEdit);

  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    status: TherapeuticGoalStatus;
    target_date: string;
  }>({
    title: '',
    description: '',
    status: 'pending',
    target_date: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { mounted, exiting } = usePresence(isOpen, 140);

  useEffect(() => {
    if (goalToEdit) {
      setFormData({
        title: goalToEdit.title || '',
        description: goalToEdit.description || '',
        status: goalToEdit.status || 'pending',
        target_date: goalToEdit.target_date || '',
      });
    } else {
      setFormData({
        title: '',
        description: '',
        status: 'pending',
        target_date: '',
      });
    }
    setError(null);
  }, [goalToEdit, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, loading]);

  useFormDialogFocus(isOpen, 'goal-modal-title');

  if (!mounted) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.title.trim()) {
      focusFormField('goal-title', 'El título del objetivo es obligatorio.', setError);
      return;
    }

    setLoading(true);

    try {
      const payload: CreateTherapeuticGoalInput | UpdateTherapeuticGoalInput = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        status: formData.status,
        target_date: formData.target_date.trim() || null,
      };

      let savedGoal: TherapeuticGoal;

      if (isEditing && goalToEdit) {
        savedGoal = await patientService.updateGoal(patientId, goalToEdit.id, payload);
      } else {
        savedGoal = await patientService.createGoal(
          patientId,
          payload as CreateTherapeuticGoalInput,
        );
      }

      onSaved(savedGoal);
      onClose();
    } catch (err: any) {
      setError(
        err?.message || 'Error al guardar el objetivo terapéutico. Por favor intenta de nuevo.',
      );
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'w-full rounded-lg border border-line-strong bg-surface py-2 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';

  return createPortal((
    <div
      aria-hidden={exiting}
      ref={(element) => {
        if (!element) return;
        element.inert = exiting;
        if (exiting && document.activeElement instanceof HTMLElement && element.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      }}
      className={`${exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'} fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]`}
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal={!exiting}
        aria-hidden={exiting}
        aria-labelledby="goal-modal-title"
        className={`${exiting ? 'modal-panel-exit' : 'modal-panel-enter'} relative flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <Target className="h-4 w-4" weight="regular" />
            </div>
            <div className="min-w-0">
              <h3
                id="goal-modal-title"
                className="font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar objetivo' : 'Nuevo objetivo'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Cerrar modal"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50 sm:h-auto sm:w-auto sm:p-1.5"
          >
            <X className="h-4 w-4" weight="regular" />
          </button>
        </div>

        <form
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
            <ErrorPopover message={error || ''} />

            <div>
              <label htmlFor="goal-title" className={labelClass}>
                Título del objetivo{' '}
                <RequiredMark />
              </label>
              <div className="group relative">
                <Target className={iconClass} weight="regular" />
                <input
                  autoComplete="off"
                  id="goal-title"
                  type="text"
                  name="title"
                  required
                  maxLength={200}
                  placeholder="Ej. Reducir episodios de ansiedad anticipatoria"
                  value={formData.title}
                  onChange={handleChange}
                  className={`${fieldClass} pl-10 pr-3.5`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="goal-description"
                className={`${labelClass} flex items-center gap-1.5`}
              >
                <FileText className="h-3.5 w-3.5 text-brand-text" weight="regular" />
                Descripción y criterios de logro
              </label>
              <textarea
                autoComplete="off"
                id="goal-description"
                name="description"
                rows={3}
                placeholder="Indicadores medibles, estrategias de intervención o acuerdos terapéuticos..."
                value={formData.description}
                onChange={handleChange}
                className={`${fieldClass} resize-none px-3.5 leading-relaxed`}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="goal-status" className={labelClass}>
                  Estado
                </label>
                <div className="group relative">
                  <Flag className={iconClass} weight="regular" />
                  <select
                    id="goal-status"
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className={`${fieldClass} pl-10 pr-3.5`}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="goal-target-date" className={labelClass}>
                  Fecha objetivo
                </label>
                <div className="group relative">
                  <Calendar className={iconClass} weight="regular" />
                  <input
                    id="goal-target-date"
                    type="date"
                    name="target_date"
                    value={formData.target_date}
                    onChange={handleChange}
                    className={`${fieldClass} pl-10 pr-3.5`}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <SubmitAction reason={!formData.title.trim() ? 'Completa el título del objetivo.' : ''}
                type="submit"
                disabled={loading}
                className="primary-action disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {loading && (
                  <LoadingSpinner size="sm" className="text-white" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Crear Objetivo'}
              </SubmitAction>
            </div>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
}
