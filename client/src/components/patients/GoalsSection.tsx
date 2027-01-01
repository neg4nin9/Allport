import { useMemo, useRef, useState } from 'react';
import { WarningCircleIcon as WarningCircle, CheckCircleIcon as CheckCircle, PlusIcon as Plus, ArrowsClockwiseIcon as ArrowsClockwise, TargetIcon as Target, TrashIcon as Trash } from '@phosphor-icons/react';
import type { TherapeuticGoalStatus } from '../../types/patient';
import GoalModal from './GoalModal';
import { createPortal } from 'react-dom';
import { LoadingSpinner, Skeleton } from '../ui/Loading';
import { usePatientGoals } from './usePatientGoals';
import { GoalCard } from './GoalCard';
import { usePresence } from '../../hooks/usePresence';
import { useFormDialogFocus } from '../ui/useFormDialogFocus';

type GoalFilter = 'all' | TherapeuticGoalStatus;

interface GoalsSectionProps {
  patientId: number;
  onNotify?: (message: string) => void;
  onCountChange?: (count: number) => void;
}

const FILTER_OPTIONS: { value: GoalFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'achieved', label: 'Conseguido' },
];

export default function GoalsSection({
  patientId,
  onNotify,
  onCountChange,
}: GoalsSectionProps) {
  const {
    goals, loading, error, loadGoals, isModalOpen, setIsModalOpen, goalToEdit, setGoalToEdit,
    goalToDelete, setGoalToDelete, deletingGoal, updatingGoalId, handleOpenNew, handleOpenEdit,
    handleGoalSaved, handleMarkAchieved, handleConfirmDelete,
  } = usePatientGoals({ patientId, onNotify, onCountChange });
  const [statusFilter, setStatusFilter] = useState<GoalFilter>('all');
  const deleteOpen = Boolean(goalToDelete);
  const lastGoalToDeleteRef = useRef(goalToDelete);
  if (goalToDelete) lastGoalToDeleteRef.current = goalToDelete;
  const displayedGoalToDelete = goalToDelete ?? (deleteOpen ? null : lastGoalToDeleteRef.current);
  const { mounted: deleteMounted, exiting: deleteExiting } = usePresence(deleteOpen, 150);
  useFormDialogFocus(deleteOpen, 'delete-goal-title', () => {
    if (!deletingGoal) setGoalToDelete(null);
  });

  const countsByStatus = useMemo(() => {
    const counts: Record<GoalFilter, number> = {
      all: goals.length,
      pending: 0,
      in_progress: 0,
      achieved: 0,
    };
    for (const g of goals) {
      if (g.status in counts) {
        counts[g.status] += 1;
      }
    }
    return counts;
  }, [goals]);

  const filteredGoals = useMemo(() => {
    if (statusFilter === 'all') return goals;
    return goals.filter((g) => g.status === statusFilter);
  }, [goals, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-line-soft pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold leading-snug text-ink">
            Objetivos Terapéuticos
          </h3>
        </div>
        <button
          type="button"
          onClick={handleOpenNew}
          className="primary-action self-start flex-shrink-0 sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" weight="regular" aria-hidden="true" />
          Nuevo Objetivo
        </button>
      </div>

      {!loading && !error && goals.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar objetivos por estado">
            {FILTER_OPTIONS.map((opt) => {
              const isSelected = statusFilter === opt.value;
              const count = countsByStatus[opt.value];
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                    isSelected
                      ? 'bg-[#3F5E4D] font-semibold text-white'
                      : 'border border-line bg-surface font-medium text-ink-muted hover:border-line-emphasis hover:bg-surface-raised'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded px-1 py-0.5 font-mono text-[10px] tabular-nums leading-none ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'bg-surface-muted text-ink-ghost'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <CheckCircle className="h-3.5 w-3.5 text-brand-text" weight="regular" aria-hidden="true" />
            <span className="font-mono text-[11px] tabular-nums">
              {countsByStatus.achieved}/{countsByStatus.all} conseguidos
            </span>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3" role="status" aria-label="Cargando objetivos terapéuticos">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-3 rounded-lg border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <Skeleton tone="muted" className="h-7 w-24" />
              </div>
              <Skeleton tone="muted" className="h-3 w-3/4" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="error-enter flex flex-col items-center justify-center gap-3 rounded-lg border border-danger-border bg-danger-tint/40 p-8 text-center"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-danger-border bg-danger-tint text-danger-text">
            <WarningCircle className="h-5 w-5" weight="regular" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-ink">Error al cargar los objetivos</h4>
            <p className="mt-1 text-xs text-ink-muted">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadGoals}
            className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-raised"
          >
            <ArrowsClockwise className="h-3.5 w-3.5" weight="regular" />
            Reintentar
          </button>
        </div>
      ) : goals.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-10 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-muted">
            <Target className="h-5 w-5 text-ink-faint" weight="regular" aria-hidden="true" />
          </div>
          <h4 className="text-sm font-semibold text-ink">Sin objetivos terapéuticos registrados</h4>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-ink-muted">
            Registra los objetivos clínicos del proceso terapéutico para dar seguimiento a su progreso y fechas meta.
          </p>
          <button
            type="button"
            onClick={handleOpenNew}
            className="primary-action mt-4"
          >
            <Plus className="h-3.5 w-3.5" weight="regular" />
            Crear Primer Objetivo
          </button>
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            No hay objetivos con estado «{FILTER_OPTIONS.find((o) => o.value === statusFilter)?.label}»
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Cambia el filtro para revisar otros objetivos terapéuticos del paciente.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="mt-3 inline-flex items-center rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-raised"
          >
            Ver todos los objetivos
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGoals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} updatingGoalId={updatingGoalId}
              onMarkAchieved={handleMarkAchieved} onEdit={handleOpenEdit} onDelete={setGoalToDelete} />
          ))}
        </div>
      )}

      <GoalModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setGoalToEdit(null);
        }}
        patientId={patientId}
        goalToEdit={goalToEdit}
        onSaved={handleGoalSaved}
      />

      {deleteMounted && displayedGoalToDelete && (
        createPortal(<div
          className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px] ${
            deleteExiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
          }`}
          onClick={deleteExiting ? undefined : () => {
            if (!deletingGoal) setGoalToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal={!deleteExiting}
            aria-labelledby="delete-goal-title"
            aria-hidden={deleteExiting || undefined}
            ref={(element) => { element?.toggleAttribute('inert', deleteExiting); }}
            className={`w-full max-w-md space-y-4 rounded-lg border border-line-strong border-t-2 border-t-danger-solid-border bg-surface p-6 ${
              deleteExiting ? 'modal-panel-exit' : 'modal-panel-enter'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-danger-border bg-danger-tint text-danger-text">
                <Trash className="h-5 w-5" weight="regular" />
              </div>
              <div>
                <h3 id="delete-goal-title" className="font-serif text-base font-semibold text-ink">
                  ¿Eliminar objetivo terapéutico?
                </h3>
                <p className="text-xs text-ink-muted">
                  Esta acción eliminará el objetivo de forma permanente.
                </p>
              </div>
            </div>

            <p className="rounded-lg border border-line border-l-2 border-l-line-emphasis bg-surface-raised p-3 text-xs font-medium leading-relaxed text-ink-soft">
              {displayedGoalToDelete.title}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deletingGoal}
                onClick={() => setGoalToDelete(null)}
                className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink-soft transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-chip disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingGoal}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 active:bg-[#692923] disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {deletingGoal ? (
                  <>
                    <LoadingSpinner size="sm" className="text-current" />
                    Eliminando...
                  </>
                ) : (
                  'Eliminar Objetivo'
                )}
              </button>
            </div>
          </div>
        </div>, document.body)
      )}
    </div>
  );
}
