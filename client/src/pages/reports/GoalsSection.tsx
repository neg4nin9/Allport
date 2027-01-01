import { TargetIcon as Target } from '@phosphor-icons/react';
import { percentage } from './reportUtils';
import type { Overview } from './reportUtils';

interface Props {
  goals: Overview['goals'];
  goalsTotal: number;
}

export function GoalsSection({ goals, goalsTotal }: Props) {
  return (
    <section aria-labelledby="goals-title" className="rounded-lg border border-line bg-surface p-3 sm:p-5">
      <div className="flex items-start gap-2 sm:gap-3">
        <div className="mt-0.5 shrink-0 rounded-full border border-line bg-surface-raised p-1.5 text-brand-text sm:p-2"><Target className="h-4 w-4" /></div>
        <div>
          <h2 id="goals-title" className="font-semibold text-ink">Objetivos terapéuticos</h2>
        </div>
      </div>
      {goalsTotal === 0 ? <div className="mt-5 flex items-center gap-3 rounded-md bg-surface-raised p-4">
        <Target className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <p className="text-sm text-ink-muted">No hay objetivos terapéuticos registrados.</p>
      </div> : <>
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <p key={goalsTotal} className="fade-enter text-3xl font-semibold tabular-nums text-ink">{goalsTotal}</p>
          <p className="text-xs text-ink-muted">{percentage(goals.achieved, goalsTotal)} alcanzados</p>
        </div>
        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-surface-muted" role="img" aria-label={`${goals.achieved} alcanzados, ${goals.in_progress} en progreso, ${goals.pending} pendientes`}>
          <span key={`achieved-${goalsTotal}-${goals.achieved}`} className="report-bar block h-full bg-brand-text" style={{ width: `${(goals.achieved / goalsTotal) * 100}%`, animationDelay: '0ms' }} />
          <span key={`in-progress-${goalsTotal}-${goals.in_progress}`} className="report-bar block h-full bg-warning-accent2-text" style={{ width: `${(goals.in_progress / goalsTotal) * 100}%`, animationDelay: '80ms' }} />
          <span key={`pending-${goalsTotal}-${goals.pending}`} className="report-bar block h-full bg-ink-ghost/45" style={{ width: `${(goals.pending / goalsTotal) * 100}%`, animationDelay: '160ms' }} />
        </div>
        <dl className="mt-2 divide-y divide-line text-sm">
          <div className="flex items-center justify-between gap-3 py-1.5 transition-colors hover:bg-surface-raised"><dt className="flex items-center gap-2 text-ink-muted"><i className="h-2 w-2 rounded-full bg-brand-text" />Alcanzados</dt><dd className="font-medium tabular-nums text-ink">{goals.achieved}</dd></div>
          <div className="flex items-center justify-between gap-3 py-1.5 transition-colors hover:bg-surface-raised"><dt className="flex items-center gap-2 text-ink-muted"><i className="h-2 w-2 rounded-full bg-warning-accent2-text" />En progreso</dt><dd className="font-medium tabular-nums text-ink">{goals.in_progress}</dd></div>
          <div className="flex items-center justify-between gap-3 py-1.5 transition-colors hover:bg-surface-raised"><dt className="flex items-center gap-2 text-ink-muted"><i className="h-2 w-2 rounded-full bg-ink-ghost/45" />Pendientes</dt><dd className="font-medium tabular-nums text-ink">{goals.pending}</dd></div>
        </dl>
      </>}
    </section>
  );
}
