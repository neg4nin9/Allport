import type { Appointment } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { formatDateKey, formatTime } from './calendarUtils';
import { formatDate } from '../../utils/dateFormat';

interface DayAgendaPanelProps {
  date: Date;
  appointmentsByDate: Record<string, Appointment[]>;
  onCreateAppointment: (dateStr: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
}

export default function DayAgendaPanel({
  date,
  appointmentsByDate,
  onCreateAppointment,
  onSelectAppointment,
}: DayAgendaPanelProps) {
  const dateKey = formatDateKey(date);
  const dayAppointments = appointmentsByDate[dateKey] || [];

  return (
    <div className="bg-surface mt-2.5">
      <div className="flex items-center justify-between px-3 py-2 border-y border-line bg-surface-raised">
        <p className="text-xs font-semibold text-ink capitalize">
          {formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })} · {dayAppointments.length} citas
        </p>
      </div>
      <div className={dayAppointments.length > 0 ? 'divide-y divide-line stagger-list' : 'divide-y divide-line'}>
        {dayAppointments.length === 0 ? (
          <div className="fade-enter px-4 py-8 text-center">
            <p className="text-sm font-medium text-ink">No hay citas para este día</p>
            <button
              type="button"
              onClick={() => onCreateAppointment(dateKey)}
              className="primary-action mt-3"
            >
              Agendar cita
            </button>
          </div>
        ) : dayAppointments.map((appt) => {
          const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
          return (
            <button
              type="button"
              key={appt.id}
              onClick={() => onSelectAppointment(appt)}
              className="w-full px-4 py-3 text-left transition-[background-color,transform] duration-150 hover:bg-surface-raised motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30"
            >
              <span className="block text-xs font-mono tabular-nums font-semibold text-ink">
                {formatTime(appt.start_datetime)} - {formatTime(appt.end_datetime)}
              </span>
              <span className="mt-1 block text-sm font-semibold text-ink">
                {appt.patient_first_name} {appt.patient_last_name}
              </span>
              <span className="mt-0.5 block text-xs text-ink-soft">{appt.title}</span>
              <span className="mt-1.5 inline-block rounded border border-line-strong bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                {statusConfig.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
