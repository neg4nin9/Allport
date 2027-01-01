import { ClockIcon as Clock, UserIcon as User, PhoneIcon as Phone } from '@phosphor-icons/react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { pad2, formatDateKey, formatTime } from './calendarUtils';
import AppointmentStatusBadge from './AppointmentStatusBadge';

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string }
> = {
  pending: { bg: 'bg-warning-tint', border: 'border-warning-border' },
  confirmed: { bg: 'bg-success-tint', border: 'border-success-border' },
  completed: { bg: 'bg-surface-elevated', border: 'border-line-emphasis' },
  cancelled: { bg: 'bg-danger-tint', border: 'border-danger-border' },
  no_show: { bg: 'bg-surface-raised', border: 'border-line-emphasis' },
};

interface DayViewProps {
  currentDate: Date;
  displayHours: number[];
  appointmentsByDate: Record<string, Appointment[]>;
  onCreateAppointment: (dateStr: string, timeStr: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
  onUpdateStatus?: (appointmentId: number, status: AppointmentStatus) => void;
}

export default function DayView({
  currentDate,
  displayHours,
  appointmentsByDate,
  onCreateAppointment,
  onSelectAppointment,
  onUpdateStatus,
}: DayViewProps) {
  const dayKey = formatDateKey(currentDate);
  const totalAppointments = (appointmentsByDate[dayKey] || []).length;

  return (
    <div className="w-full bg-surface">
      <div className="bg-surface-raised px-3 py-2.5 sm:px-4 sm:py-3.5 lg:px-6 border-b border-line flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase font-semibold tracking-[0.14em] text-ink-muted">Agenda del Día</p>
        </div>
        <div className="text-[11px] font-mono tabular-nums text-ink-soft bg-surface border border-line-strong px-2 py-1 rounded">
          {totalAppointments} cita(s) programada(s)
        </div>
      </div>

      <div className="divide-y divide-line-soft">
        {displayHours.map((hour) => {
          const hourTimeStr = `${pad2(hour)}:00`;
          const hourAppointments = (appointmentsByDate[dayKey] || []).filter(
            (a) => new Date(a.start_datetime).getHours() === hour
          );

          return (
            <div
              key={hour}
              onClick={() => onCreateAppointment(dayKey, hourTimeStr)}
              className="flex flex-col sm:flex-row sm:items-stretch hover:bg-surface-raised/60 transition-colors group cursor-pointer"
            >
              <div className="w-full sm:w-28 px-3 py-2.5 text-left sm:text-right border-b sm:border-b-0 sm:border-r border-line bg-surface-raised/50 flex sm:flex-col items-center sm:items-end justify-between sm:justify-start">
                <span className="text-xs font-mono tabular-nums font-semibold text-ink">{hourTimeStr}</span>
              </div>

              <div className={`flex-1 p-2.5 sm:pl-4 space-y-2 ${hourAppointments.length > 0 ? 'stagger-list' : ''}`}>
                {hourAppointments.length === 0 ? (
                  <div className="fade-enter flex items-center text-xs text-ink-faint italic group-hover:text-brand-text transition-[color,transform] duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none">
                    Espacio disponible — clic para programar cita
                  </div>
                ) : (
                  hourAppointments.map((appt) => {
                    const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
                    const statusStyle = CLINICAL_STATUS_STYLES[appt.status] || CLINICAL_STATUS_STYLES.confirmed;
                    return (
                      <div
                        key={appt.id}
                        id={`appt-${appt.id}`}
                        onClick={(e) => { e.stopPropagation(); onSelectAppointment(appt); }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectAppointment(appt);
                          }
                        }}
                        style={{ borderLeftColor: appt.type_color || statusConfig.hexColor, borderLeftWidth: '4px' }}
                        className={`rounded-lg border p-3.5 sm:p-4 transition-[transform,background-color,border-color,box-shadow] duration-150 hover:-translate-y-px hover:border-line-emphasis hover:shadow-sm motion-reduce:transform-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${statusStyle.bg} ${statusStyle.border}`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-text border border-line-strong">
                              <Clock className="h-5 w-5" />
                            </div>
                            <div>
                              <h4 className="font-serif text-sm font-semibold text-ink">{appt.title}</h4>
                              <p className="text-xs text-ink-soft flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                <span className="inline-flex items-center gap-1.5">
                                  <User className="h-3.5 w-3.5 text-ink-ghost" />
                                  <span className="font-medium text-ink">
                                    {appt.patient_first_name} {appt.patient_last_name}
                                  </span>
                                </span>
                                {appt.patient_phone && (
                                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-ink-muted">
                                    <Phone className="h-3 w-3 text-ink-ghost" /> {appt.patient_phone}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <AppointmentStatusBadge
                              status={appt.status}
                              size="md"
                              onChange={onUpdateStatus ? (newStatus) => onUpdateStatus(appt.id, newStatus) : undefined}
                            />
                            <div className="text-xs font-mono tabular-nums font-medium text-ink bg-surface px-2.5 py-1 rounded border border-line-strong">
                              {formatTime(appt.start_datetime)} - {formatTime(appt.end_datetime)}
                            </div>
                          </div>
                        </div>

                        {appt.notes && (
                          <div className="mt-3 text-xs text-ink-soft bg-surface/85 p-2.5 rounded-md border border-line leading-relaxed">
                            <p className="line-clamp-2">{appt.notes}</p>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
