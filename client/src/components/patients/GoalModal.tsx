import React, { useState, useEffect } from 'react';
import { X, Target, Calendar, AlertCircle, FileText, Flag } from 'lucide-react';
import { patientService } from '../../services/patient.service';
import type {
  TherapeuticGoal,
  TherapeuticGoalStatus,
  CreateTherapeuticGoalInput,
  UpdateTherapeuticGoalInput,
} from '../../types/patient';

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
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; target_date?: string }>({});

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
    setFieldErrors({});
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

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (!formData.title.trim()) {
      setFieldErrors({ title: 'Describe el resultado que quieres alcanzar.' });
      return;
    }

    if (formData.target_date) {
      const targetDate = new Date(`${formData.target_date}T00:00:00`);
      if (Number.isNaN(targetDate.getTime())) {
        setFieldErrors({ target_date: 'Introduce una fecha objetivo válida.' });
        return;
      }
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
    'w-full rounded-md border border-line-strong bg-surface py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Filete de margen superior */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <Target className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                Plan terapéutico
              </p>
              <h3
                id="goal-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar Objetivo Terapéutico' : 'Nuevo Objetivo Terapéutico'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {isEditing
                  ? 'Actualiza los detalles, estado o fecha límite del objetivo'
                  : 'Define una meta clínica clara para el seguimiento del paciente'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="goal-title" className={labelClass}>
                Título del Objetivo{' '}
                <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">
                  *
                </span>
              </label>
              <div className="group relative">
                <Target className={iconClass} strokeWidth={1.75} />
                <input
                  id="goal-title"
                  type="text"
                  name="title"
                  required
                  maxLength={200}
                  placeholder="Ej. Dormir al menos 7 horas en 5 noches por semana"
                  value={formData.title}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? 'goal-title-error' : 'goal-title-help'}
                  className={`${fieldClass} pl-10 pr-3.5 ${fieldErrors.title ? 'border-danger-border focus:border-danger-text focus:ring-danger-text/20' : ''}`}
                />
              </div>
              <p id="goal-title-help" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                Describe un resultado observable, no una instrucción clínica larga.
              </p>
              {fieldErrors.title && (
                <p id="goal-title-error" role="alert" className="mt-1.5 text-[11px] font-medium text-danger-text">
                  {fieldErrors.title}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="goal-description"
                className={`${labelClass} flex items-center gap-1.5`}
              >
                <FileText className="h-3.5 w-3.5 text-brand-text" strokeWidth={1.75} />
                Descripción y Criterios de Logro
              </label>
              <textarea
                id="goal-description"
                name="description"
                rows={3}
                placeholder="Indica cómo se medirá el avance o qué acuerdo permite alcanzarlo..."
                value={formData.description}
                onChange={handleChange}
                className={`${fieldClass} resize-none px-3.5 leading-relaxed`}
                aria-describedby="goal-description-help"
              />
              <p id="goal-description-help" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                Opcional. Incluye criterios medibles o condiciones de cumplimiento.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="goal-status" className={labelClass}>
                  Estado
                </label>
                <div className="group relative">
                  <Flag className={iconClass} strokeWidth={1.75} />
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
                  Fecha Objetivo
                </label>
                <div className="group relative">
                  <Calendar className={iconClass} strokeWidth={1.75} />
                  <input
                    id="goal-target-date"
                    type="date"
                    name="target_date"
                    value={formData.target_date}
                    onChange={handleChange}
                    aria-invalid={Boolean(fieldErrors.target_date)}
                    aria-describedby={fieldErrors.target_date ? 'goal-target-date-error' : 'goal-target-date-help'}
                    className={`${fieldClass} pl-10 pr-3.5 ${fieldErrors.target_date ? 'border-danger-border focus:border-danger-text focus:ring-danger-text/20' : ''}`}
                  />
                </div>
                <p id="goal-target-date-help" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                  Opcional. Déjala vacía si aún no existe una fecha de cumplimiento.
                </p>
                {fieldErrors.target_date && (
                  <p id="goal-target-date-error" role="alert" className="mt-1.5 text-[11px] font-medium text-danger-text">
                    {fieldErrors.target_date}
                  </p>
                )}
                {formData.target_date && formData.status !== 'achieved' && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                    {(() => {
                      const today = new Date();
                      const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                      return formData.target_date < todayIso
                        ? 'Esta fecha ya venció. El objetivo seguirá marcado como vencido hasta conseguirse.'
                        : 'Cuando llegue esta fecha, el objetivo vencido se distinguirá del conseguido.';
                    })()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              Los campos con{' '}
              <span className="text-xs font-semibold leading-none text-danger-bright-text">*</span>{' '}
              son obligatorios
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {loading && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Crear Objetivo'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
