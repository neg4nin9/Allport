import { CalendarIcon as Calendar, CheckCircleIcon as CheckCircle, ClockIcon as Clock, PencilSimpleIcon as PencilSimple, TrashIcon as Trash, TrendUpIcon as TrendUp } from '@phosphor-icons/react';
import type { TherapeuticGoal, TherapeuticGoalStatus } from '../../types/patient';
import { formatDate } from '../../utils/dateFormat';
import { LoadingSpinner } from '../ui/Loading';

const STATUS_CONFIG: Record<
  TherapeuticGoalStatus,
  {
    label: string;
    badgeClasses: string;
    accentClasses: string;
    icon: React.ReactNode;
  }
> = {
  pending: {
    label: 'Pendiente',
    badgeClasses: 'border-warning-border bg-warning-tint text-warning-text',
    accentClasses: 'border-l-warning-border',
    icon: <Clock className="h-3 w-3" weight="bold" />,
  },
  in_progress: {
    label: 'En progreso',
    badgeClasses: 'border-info-border bg-info-tint text-info-text',
    accentClasses: 'border-l-info-border',
    icon: <TrendUp className="h-3 w-3" weight="bold" />,
  },
  achieved: {
    label: 'Conseguido',
    badgeClasses: 'border-success-border bg-success-tint text-success-text',
    accentClasses: 'border-l-success-border',
    icon: <CheckCircle className="h-3 w-3" weight="bold" />,
  },
};

function formatTargetDate(dateStr: string): string {
  return formatDate(`${dateStr}T00:00:00`) || dateStr;
}

function isPastTargetDate(dateStr: string): boolean {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
  return dateStr < todayIso;
}

interface Props {
  goal: TherapeuticGoal;
  updatingGoalId: number | null;
  onMarkAchieved: (goal: TherapeuticGoal) => void;
  onEdit: (goal: TherapeuticGoal) => void;
  onDelete: (goal: TherapeuticGoal) => void;
}

export function GoalCard({ goal, updatingGoalId, onMarkAchieved, onEdit, onDelete }: Props) {
  const cfg = STATUS_CONFIG[goal.status] ?? STATUS_CONFIG.pending;
  const isAchieved = goal.status === 'achieved';
  const isUpdating = updatingGoalId === goal.id;
  const overdue =
    Boolean(goal.target_date) && !isAchieved && isPastTargetDate(goal.target_date!);

  return (
    <article
      key={goal.id}
      className={`card-interactive rounded-lg border bg-surface ${
        isAchieved
          ? 'border-success-border/70 hover:border-success-border'
          : 'border-line hover:border-line-emphasis'
      }`}
    >
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              key={goal.status}
              className={`fade-enter inline-flex items-center gap-1.5 rounded border border-l-[3px] px-2 py-0.5 text-[11px] font-semibold tracking-[0.03em] ${cfg.accentClasses} ${cfg.badgeClasses}`}
            >
              {cfg.label}
            </span>

            <h4
              className={`text-sm font-semibold leading-snug ${
                isAchieved ? 'text-ink-soft' : 'text-ink'
              }`}
            >
              {goal.title}
            </h4>
          </div>

          {goal.description && (
            <p className="whitespace-pre-wrap border-l-2 border-l-line-emphasis bg-surface-raised px-3 py-2 text-xs leading-relaxed text-ink-soft">
              {goal.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
            {goal.target_date && (
              <span
                className={`inline-flex items-center gap-1.5 ${
                  overdue ? 'font-medium text-danger-text' : 'text-ink-muted'
                }`}
              >
                <Calendar className="h-3.5 w-3.5 flex-shrink-0" weight="regular" aria-hidden="true" />
                <span>Fecha objetivo:</span>
                <span className="font-mono tabular-nums">
                  {formatTargetDate(goal.target_date)}
                </span>
                {overdue && (
                  <span className="error-enter rounded border border-danger-border bg-danger-tint px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-danger-text">
                    Vencida
                  </span>
                )}
              </span>
            )}

            {goal.created_at && (
              <span className="font-mono tabular-nums text-ink-faint">
                Creado el {formatDate(goal.created_at)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-1.5 self-end sm:self-start">
          {!isAchieved && (
            <button
              type="button"
              onClick={() => onMarkAchieved(goal)}
              disabled={isUpdating}
              title="Marcar como conseguido"
              aria-label={`Marcar "${goal.title}" como conseguido`}
              className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-md border border-success-border bg-success-tint px-2.5 py-1.5 text-xs font-medium text-brand-deep-text transition-colors hover:bg-success-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isUpdating ? (
                <LoadingSpinner size="sm" className="text-current" />
              ) : (
                <CheckCircle className="h-3.5 w-3.5" weight="regular" />
              )}
              <span className="hidden md:inline">Conseguido</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onEdit(goal)}
            title="Editar objetivo"
            aria-label={`Editar objetivo "${goal.title}"`}
            className="pressable flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-muted transition-colors hover:border-line-emphasis hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            <PencilSimple className="h-3.5 w-3.5" weight="regular" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(goal)}
            title="Eliminar objetivo"
            aria-label={`Eliminar objetivo "${goal.title}"`}
            className="pressable flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-muted transition-colors hover:border-danger-border hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
          >
            <Trash className="h-3.5 w-3.5" weight="regular" />
          </button>
        </div>
      </div>
    </article>
  );
}
