import { Filter } from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';

interface CalendarFiltersProps {
  appointments: Appointment[];
  selectedStatusFilter: AppointmentStatus | 'all';
  onFilterChange: (status: AppointmentStatus | 'all') => void;
}

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; dot: string }
> = {
  pending:   { bg: 'bg-[#FBF7EE]', border: 'border-[#E8D9B4]', text: 'text-[#7A6035]', dot: 'bg-[#7A6035]' },
  confirmed: { bg: 'bg-[#EFF4F0]', border: 'border-[#C9D9CB]', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]' },
  completed: { bg: 'bg-[#F4F3F0]', border: 'border-[#D8D3CB]', text: 'text-[#5C554E]', dot: 'bg-[#5C554E]' },
  cancelled: { bg: 'bg-[#F9ECEA]', border: 'border-[#E7C8C3]', text: 'text-[#8E3B33]', dot: 'bg-[#8E3B33]' },
  no_show:   { bg: 'bg-[#F7F4EE]', border: 'border-[#DED7C9]', text: 'text-[#7A7269]', dot: 'bg-[#7A7269]' },
};

export default function CalendarFilters({
  appointments,
  selectedStatusFilter,
  onFilterChange,
}: CalendarFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-4 lg:px-6 py-2.5 bg-[#F2EEE6]/70 border-b border-[#E6E1D8] text-xs">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A7269] mr-2 flex items-center gap-1.5">
        <Filter className="h-3 w-3" />
        Filtrar por estado:
      </span>
      <button
        type="button"
        onClick={() => onFilterChange('all')}
        className={`px-2.5 py-1 rounded text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 ${
          selectedStatusFilter === 'all'
            ? 'bg-[#3F5E4D] text-white font-semibold border border-[#3F5E4D]'
            : 'bg-[#FDFCFA] border border-[#DDD5C7] text-[#5C554E] font-medium hover:bg-[#F7F4EE] hover:border-[#D5CEC2] hover:text-[#2C2824]'
        }`}
      >
        Todas <span className="font-mono tabular-nums">({appointments.length})</span>
      </button>
      {(Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[]).map((st) => {
        const conf = APPOINTMENT_STATUS_CONFIG[st];
        const style = CLINICAL_STATUS_STYLES[st];
        const count = appointments.filter((a) => a.status === st).length;
        const isSelected = selectedStatusFilter === st;
        return (
          <button
            type="button"
            key={st}
            onClick={() => onFilterChange(isSelected ? 'all' : st)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 border ${
              isSelected
                ? `${style.bg} ${style.text} ${style.border} ring-1 ring-offset-1`
                : `bg-white ${style.border} ${style.text} opacity-70 hover:opacity-100`
            }`}
          >
            <span className={`h-2 w-2 rounded-full shrink-0 ${style.dot}`} />
            <span>
              {conf.label} <span className="font-mono tabular-nums">({count})</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
