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
  { bg: string; border: string; text: string; accent: string }
> = {
  pending:   { bg: 'bg-warning-tint', border: 'border-warning-border', text: 'text-warning-text', accent: 'border-l-warning-border' },
  confirmed: { bg: 'bg-success-tint', border: 'border-success-border', text: 'text-success-text', accent: 'border-l-success-border' },
  completed: { bg: 'bg-surface-elevated', border: 'border-line-emphasis', text: 'text-ink-soft', accent: 'border-l-line-emphasis' },
  cancelled: { bg: 'bg-danger-tint', border: 'border-danger-border', text: 'text-danger-text', accent: 'border-l-danger-border' },
  no_show:   { bg: 'bg-surface-raised', border: 'border-line-emphasis', text: 'text-ink-muted', accent: 'border-l-line-emphasis' },
};

export default function CalendarFilters({
  appointments,
  selectedStatusFilter,
  onFilterChange,
}: CalendarFiltersProps) {
  const counts = appointments.reduce<Record<AppointmentStatus, number>>(
    (statusCounts, appointment) => {
      statusCounts[appointment.status] += 1;
      return statusCounts;
    },
    { pending: 0, confirmed: 0, completed: 0, cancelled: 0, no_show: 0 }
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-4 lg:px-6 py-2.5 bg-surface-muted/70 border-b border-line text-xs">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mr-2 flex items-center gap-1.5">
        <Filter className="h-3 w-3" />
        Filtrar por estado:
      </span>
      <button
        type="button"
        onClick={() => onFilterChange('all')}
        className={`px-2.5 py-1 rounded text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
          selectedStatusFilter === 'all'
            ? 'bg-[#3F5E4D] text-white font-semibold border border-brand-border'
            : 'bg-surface border border-line-strong text-ink-soft font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
        }`}
      >
        Todas <span className="font-mono tabular-nums">({appointments.length})</span>
      </button>
      {(Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[]).map((st) => {
        const conf = APPOINTMENT_STATUS_CONFIG[st];
        const style = CLINICAL_STATUS_STYLES[st];
        const count = counts[st];
        const isSelected = selectedStatusFilter === st;
        return (
          <button
            type="button"
            key={st}
            onClick={() => onFilterChange(isSelected ? 'all' : st)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 border border-l-[3px] ${style.accent} ${
              isSelected
                ? `${style.bg} ${style.text} ${style.border} ring-1 ring-offset-1`
                : `bg-surface ${style.border} ${style.text} opacity-70 hover:opacity-100`
            }`}
          >
            <span>
              {conf.label} <span className="font-mono tabular-nums">({count})</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
