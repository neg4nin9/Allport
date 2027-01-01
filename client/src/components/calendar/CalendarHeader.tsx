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
            className="p-1.5 rounded text-ink-soft hover:bg-surface-muted hover:text-ink active:scale-90 active:bg-surface-hover motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-[transform,background-color,color]"
          >
            <CaretLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="px-3 py-1 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] active:bg-surface-hover motion-reduce:transform-none rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-[transform,background-color,color]"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={onNext}
            title="Siguiente"
            aria-label={viewMode === 'month' ? 'Mes siguiente' : viewMode === 'week' ? 'Semana siguiente' : 'Día siguiente'}
            className="p-1.5 rounded text-ink-soft hover:bg-surface-muted hover:text-ink active:scale-90 active:bg-surface-hover motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-[transform,background-color,color]"
          >
            <CaretRight className="h-5 w-5" />
          </button>
        </div>
        <h2 key={headerTitle} className="fade-enter min-w-0 flex-1 font-serif text-sm font-semibold leading-tight text-ink capitalize tracking-tight sm:text-lg lg:text-xl">
          {headerTitle}
        </h2>
      </div>

      <div className="flex items-center gap-2 lg:gap-3">
        <div className="relative grid shrink-0 grid-cols-3 items-center rounded-lg border border-line-strong bg-surface-muted p-0.5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0.5 top-0.5 w-[calc((100%-4px)/3)] rounded-md border border-line bg-surface shadow-sm transition-transform duration-200 motion-reduce:transition-none"
            style={{ transform: `translateX(${(['month', 'week', 'day'] as CalendarViewMode[]).indexOf(viewMode) * 100}%)` }}
          />
          {(['month', 'week', 'day'] as CalendarViewMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              onClick={() => onViewModeChange(mode)}
              className={`relative z-10 px-2 py-1 text-[11px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:scale-[0.98] motion-reduce:transform-none transition-[transform,color,background-color] duration-150 sm:px-3 sm:text-xs ${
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
