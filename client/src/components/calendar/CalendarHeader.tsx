import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { CalendarViewMode } from './CalendarView';

interface CalendarHeaderProps {
  currentDate: Date;
  viewMode: CalendarViewMode;
  headerTitle: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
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
  onPrev,
  onNext,
  onToday,
  onViewModeChange,
}: CalendarHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 py-3.5 lg:px-6 lg:py-4 border-b border-[#E6E1D8] bg-[#F7F4EE]">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-0.5 bg-[#FDFCFA] border border-[#DDD5C7] rounded-lg p-0.5">
          <button
            type="button"
            onClick={onPrev}
            title="Anterior"
            aria-label={viewMode === 'month' ? 'Mes anterior' : viewMode === 'week' ? 'Semana anterior' : 'Día anterior'}
            className="p-1.5 rounded text-[#5C554E] hover:bg-[#F2EEE6] hover:text-[#2C2824] active:bg-[#EDE9E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="px-3 py-1 text-xs font-semibold text-[#2C2824] hover:bg-[#F2EEE6] active:bg-[#EDE9E0] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={onNext}
            title="Siguiente"
            aria-label={viewMode === 'month' ? 'Mes siguiente' : viewMode === 'week' ? 'Semana siguiente' : 'Día siguiente'}
            className="p-1.5 rounded text-[#5C554E] hover:bg-[#F2EEE6] hover:text-[#2C2824] active:bg-[#EDE9E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <h2 className="font-serif text-lg lg:text-xl font-semibold text-[#2C2824] capitalize tracking-tight">
          {headerTitle}
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:gap-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#A39B91] pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar cita o paciente..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-44 sm:w-56 pl-8 pr-3 py-1.5 rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] text-xs text-[#2C2824] placeholder-[#A39B91] hover:border-[#C9C0B1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 focus:border-[#3F5E4D] transition-colors"
          />
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-[#DDD5C7] bg-[#F2EEE6] p-0.5">
          {(['month', 'week', 'day'] as CalendarViewMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              onClick={() => onViewModeChange(mode)}
              className={`px-3 py-1 text-xs rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors ${
                viewMode === mode
                  ? 'bg-[#FDFCFA] text-[#3F5E4D] font-semibold border border-[#E6E1D8]'
                  : 'font-medium text-[#5C554E] hover:text-[#2C2824] hover:bg-[#EDE9E0]/60 border border-transparent'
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
