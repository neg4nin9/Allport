import { CaretLeftIcon as CaretLeft, CaretRightIcon as CaretRight } from '@phosphor-icons/react';
import type { CalendarViewMode } from './CalendarView';

interface CalendarHeaderProps {
  currentDate: Date;
  viewMode: CalendarViewMode;
  headerTitle: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onCreateAppointment: (dateStr?: string) => void;
}

export default function CalendarHeader({
  viewMode,
  headerTitle,
  onPrev,
  onNext,
  onToday,
  onViewModeChange,
}: CalendarHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3.5 lg:px-6 lg:py-4 border-b border-line bg-surface-raised">
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-0.5 bg-surface border border-line-strong rounded-lg p-0.5">
          <button
            type="button"
            onClick={onPrev}
            title="Anterior"
            aria-label={viewMode === 'month' ? 'Mes anterior' : viewMode === 'week' ? 'Semana anterior' : 'Día anterior'}
            className="p-1.5 rounded text-ink-soft hover:bg-surface-muted hover:text-ink active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
          >
            <CaretLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="px-3 py-1 text-xs font-semibold text-ink hover:bg-surface-muted active:bg-surface-hover rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={onNext}
            title="Siguiente"
            aria-label={viewMode === 'month' ? 'Mes siguiente' : viewMode === 'week' ? 'Semana siguiente' : 'Día siguiente'}
            className="p-1.5 rounded text-ink-soft hover:bg-surface-muted hover:text-ink active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
          >
            <CaretRight className="h-5 w-5" />
          </button>
        </div>
        <h2 className="min-w-0 flex-1 font-serif text-sm font-semibold leading-tight text-ink capitalize tracking-tight sm:text-lg lg:text-xl">
          {headerTitle}
        </h2>
      </div>

      <div className="flex items-center gap-2 lg:gap-3">
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-line-strong bg-surface-muted p-0.5">
          {(['month', 'week', 'day'] as CalendarViewMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              onClick={() => onViewModeChange(mode)}
              className={`px-2 py-1 text-[11px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors sm:px-3 sm:text-xs ${
                viewMode === mode
                  ? 'bg-surface text-brand-text font-semibold border border-line'
                  : 'font-medium text-ink-soft hover:text-ink hover:bg-surface-hover/60 border border-transparent'
              }`}
            >
              {mode === 'month' ? 'Mes' : mode === 'week' ? 'Semana' : 'Día'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
