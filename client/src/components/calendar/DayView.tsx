import { Clock, User, Phone, Plus } from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { pad2, formatDateKey, formatTime } from './calendarUtils';
import { formatDate } from '../../utils/dateFormat';

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; accent: string }
> = {
  pending: { bg: 'bg-warning-tint', border: 'border-warning-border', text: 'text-warning-text', accent: 'border-l-warning-border' },
  confirmed: { bg: 'bg-success-tint', border: 'border-success-border', text: 'text-success-text', accent: 'border-l-success-border' },
  completed: { bg: 'bg-surface-elevated', border: 'border-line-emphasis', text: 'text-ink-soft', accent: 'border-l-line-emphasis' },
  cancelled: { bg: 'bg-danger-tint', border: 'border-danger-border', text: 'text-danger-text', accent: 'border-l-danger-border' },
  no_show: { bg: 'bg-surface-raised', border: 'border-line-emphasis', text: 'text-ink-muted', accent: 'border-l-line-emphasis' },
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
      <div className="bg-surface-raised px-4 py-3.5 lg:px-6 border-b border-line flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase font-semibold tracking-[0.14em] text-ink-muted">Agenda del Día</p>
          <h3 className="font-serif text-base lg:text-lg font-semibold text-ink capitalize mt-0.5">
            {formatDate(currentDate, {
              weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
            })}
          </h3>
        </div>
        <div className="text-xs font-mono tabular-nums text-ink-soft bg-surface border border-line-strong px-2.5 py-1 rounded">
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
              className="flex flex-col sm:flex-row sm:items-stretch hover:bg-surface-raised/60 transition-colors group"
            >
              <div className="w-full sm:w-28 px-3 py-2.5 text-left sm:text-right border-b sm:border-b-0 sm:border-r border-line bg-surface-raised/50 flex sm:flex-col items-center sm:items-end justify-between sm:justify-start">
                <span className="text-xs font-mono tabular-nums font-semibold text-ink">{hourTimeStr}</span>
                <button
                  type="button"
                  onClick={() => onCreateAppointment(dayKey, hourTimeStr)}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-[11px] font-medium text-brand-text hover:text-brand-deep-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 rounded flex items-center gap-0.5 sm:mt-1 transition-opacity"
                >
                  <Plus className="h-3 w-3" /> Agendar
                </button>
              </div>

              <div className="flex-1 p-2.5 sm:pl-4 space-y-2">
                {hourAppointments.length === 0 ? (
                  <div
                    onClick={() => onCreateAppointment(dayKey, hourTimeStr)}
                    className="min-h-[36px] flex items-center text-xs text-ink-faint italic cursor-pointer hover:text-brand-text transition-colors"
                  >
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
                        onClick={() => onSelectAppointment(appt)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectAppointment(appt);
                          }
                        }}
                        style={{ borderLeftColor: appt.type_color || statusConfig.hexColor, borderLeftWidth: '4px' }}
                        className={`rounded-lg border p-3.5 sm:p-4 transition-colors hover:border-line-emphasis cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${statusStyle.bg} ${statusStyle.border}`}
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

                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold border border-l-[3px] ${statusStyle.accent} ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                              {statusConfig.label}
                            </span>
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

                        {onUpdateStatus && (
                          <div className="mt-3 pt-2.5 border-t border-line/80 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[10px] uppercase tracking-[0.14em] font-semibold text-ink-muted">
                              Cambiar estado rápido:
                            </div>
                            <div className="flex items-center gap-1.5">
                              {appt.status !== 'confirmed' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onUpdateStatus(appt.id, 'confirmed'); }}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-success-tint text-brand-text border border-success-border hover:bg-success-tint-strong active:bg-success-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
                                >
                                  Confirmar
                                </button>
                              )}
                              {appt.status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onUpdateStatus(appt.id, 'completed'); }}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-surface-elevated text-ink-soft border border-line-emphasis hover:bg-surface-chip active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
                                >
                                  Completar
                                </button>
                              )}
                              {appt.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onUpdateStatus(appt.id, 'cancelled'); }}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-danger-tint text-danger-text border border-danger-border hover:bg-danger-tint-strong active:bg-danger-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 transition-colors"
                                >
                                  Cancelar
                                </button>
                              )}
                            </div>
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
