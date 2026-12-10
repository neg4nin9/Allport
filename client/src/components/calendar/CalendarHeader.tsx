import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import type { CalendarViewMode } from './CalendarView';

interface CalendarHeaderProps {
  currentDate: Date;
  viewMode: CalendarViewMode;
  headerTitle: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onClearSearch?: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onCreateAppointment: (dateStr?: string) => void;
}

export default function CalendarHeader({
  viewMode,
  headerTitle,
  searchQuery,
  onSearchChange,
  onClearSearch,
  onPrev,
  onNext,
  onToday,
  onViewModeChange,
}: CalendarHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 py-3.5 lg:px-6 lg:py-4 border-b border-line bg-surface-raised">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-0.5 bg-surface border border-line-strong rounded-lg p-0.5">
          <button
            type="button"
            onClick={onPrev}
            title="Anterior"
            aria-label={viewMode === 'month' ? 'Mes anterior' : viewMode === 'week' ? 'Semana anterior' : 'Día anterior'}
            className="p-1.5 rounded text-ink-soft hover:bg-surface-muted hover:text-ink active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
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
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <h2 className="font-serif text-lg lg:text-xl font-semibold text-ink capitalize tracking-tight">
          {headerTitle}
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:gap-3">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-faint" />
            <input
              type="text"
              aria-label="Buscar cita o paciente"
              placeholder="Buscar cita o paciente..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-44 rounded-lg border border-line-strong bg-surface py-1.5 pl-8 pr-8 text-xs text-ink placeholder-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 sm:w-56"
            />
            {searchQuery && onClearSearch && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-line-strong bg-surface-muted p-0.5">
          {(['month', 'week', 'day'] as CalendarViewMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              onClick={() => onViewModeChange(mode)}
              className={`px-3 py-1 text-xs rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors ${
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
