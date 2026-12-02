import { Clock, User, Phone, Plus } from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { pad2, formatDateKey, formatTime } from './calendarUtils';

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; dot: string }
> = {
  pending: { bg: 'bg-[#FBF7EE]', border: 'border-[#E8D9B4]', text: 'text-[#7A6035]', dot: 'bg-[#7A6035]' },
  confirmed: { bg: 'bg-[#EFF4F0]', border: 'border-[#C9D9CB]', text: 'text-[#3F5E4D]', dot: 'bg-[#3F5E4D]' },
  completed: { bg: 'bg-[#F4F3F0]', border: 'border-[#D8D3CB]', text: 'text-[#5C554E]', dot: 'bg-[#5C554E]' },
  cancelled: { bg: 'bg-[#F9ECEA]', border: 'border-[#E7C8C3]', text: 'text-[#8E3B33]', dot: 'bg-[#8E3B33]' },
  no_show: { bg: 'bg-[#F7F4EE]', border: 'border-[#DED7C9]', text: 'text-[#7A7269]', dot: 'bg-[#7A7269]' },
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
    <div className="w-full bg-[#FDFCFA]">
      <div className="bg-[#F7F4EE] px-4 py-3.5 lg:px-6 border-b border-[#E6E1D8] flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase font-semibold tracking-[0.14em] text-[#7A7269]">Agenda del Día</p>
          <h3 className="font-serif text-base lg:text-lg font-semibold text-[#2C2824] capitalize mt-0.5">
            {currentDate.toLocaleDateString('es-MX', {
              weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
            })}
          </h3>
        </div>
        <div className="text-xs font-mono tabular-nums text-[#5C554E] bg-[#FDFCFA] border border-[#DDD5C7] px-2.5 py-1 rounded">
          {totalAppointments} cita(s) programada(s)
        </div>
      </div>

      <div className="divide-y divide-[#EDE9E0]">
        {displayHours.map((hour) => {
          const hourTimeStr = `${pad2(hour)}:00`;
          const hourAppointments = (appointmentsByDate[dayKey] || []).filter(
            (a) => new Date(a.start_datetime).getHours() === hour
          );

          return (
            <div
              key={hour}
              className="flex flex-col sm:flex-row sm:items-stretch hover:bg-[#F7F4EE]/60 transition-colors group"
            >
              <div className="w-full sm:w-28 px-3 py-2.5 text-left sm:text-right border-b sm:border-b-0 sm:border-r border-[#E6E1D8] bg-[#F7F4EE]/50 flex sm:flex-col items-center sm:items-end justify-between sm:justify-start">
                <span className="text-xs font-mono tabular-nums font-semibold text-[#2C2824]">{hourTimeStr}</span>
                <button
                  type="button"
                  onClick={() => onCreateAppointment(dayKey, hourTimeStr)}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-[11px] font-medium text-[#3F5E4D] hover:text-[#2E4739] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 rounded flex items-center gap-0.5 sm:mt-1 transition-opacity"
                >
                  <Plus className="h-3 w-3" /> Agendar
                </button>
              </div>

              <div className="flex-1 p-2.5 sm:pl-4 space-y-2">
                {hourAppointments.length === 0 ? (
                  <div
                    onClick={() => onCreateAppointment(dayKey, hourTimeStr)}
                    className="min-h-[36px] flex items-center text-xs text-[#A39B91] italic cursor-pointer hover:text-[#3F5E4D] transition-colors"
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
                        style={{ borderLeftColor: appt.type_color || statusConfig.hexColor, borderLeftWidth: '4px' }}
                        className={`rounded-lg border p-3.5 sm:p-4 transition-colors hover:border-[#C9C0B1] cursor-pointer ${statusStyle.bg} ${statusStyle.border}`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FDFCFA] text-[#3F5E4D] border border-[#DDD5C7]">
                              <Clock className="h-5 w-5" />
                            </div>
                            <div>
                              <h4 className="font-serif text-sm font-semibold text-[#2C2824]">{appt.title}</h4>
                              <p className="text-xs text-[#5C554E] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                <span className="inline-flex items-center gap-1.5">
                                  <User className="h-3.5 w-3.5 text-[#8A8278]" />
                                  <span className="font-medium text-[#2C2824]">
                                    {appt.patient_first_name} {appt.patient_last_name}
                                  </span>
                                </span>
                                {appt.patient_phone && (
                                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#7A7269]">
                                    <Phone className="h-3 w-3 text-[#8A8278]" /> {appt.patient_phone}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}>
                              <span className={`h-2 w-2 rounded-full shrink-0 ${statusStyle.dot}`} />
                              {statusConfig.label}
                            </span>
                            <div className="text-xs font-mono tabular-nums font-medium text-[#2C2824] bg-[#FDFCFA] px-2.5 py-1 rounded border border-[#DDD5C7]">
                              {formatTime(appt.start_datetime)} - {formatTime(appt.end_datetime)}
                            </div>
                          </div>
                        </div>

                        {appt.notes && (
                          <div className="mt-3 text-xs text-[#5C554E] bg-[#FDFCFA]/85 p-2.5 rounded-md border border-[#E6E1D8] leading-relaxed">
                            <p className="line-clamp-2">{appt.notes}</p>
                          </div>
                        )}

                        {onUpdateStatus && (
                          <div className="mt-3 pt-2.5 border-t border-[#E6E1D8]/80 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#7A7269]">
                              Cambiar estado rápido:
                            </div>
                            <div className="flex items-center gap-1.5">
                              {appt.status !== 'confirmed' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onUpdateStatus(appt.id, 'confirmed'); }}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#EFF4F0] text-[#3F5E4D] border border-[#C9D9CB] hover:bg-[#E1ECE3] active:bg-[#D5E4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
                                >
                                  Confirmar
                                </button>
                              )}
                              {appt.status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onUpdateStatus(appt.id, 'completed'); }}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#F4F3F0] text-[#5C554E] border border-[#D8D3CB] hover:bg-[#EAE7E1] active:bg-[#DFDBD3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
                                >
                                  Completar
                                </button>
                              )}
                              {appt.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onUpdateStatus(appt.id, 'cancelled'); }}
                                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#F9ECEA] text-[#8E3B33] border border-[#E7C8C3] hover:bg-[#F3DDD9] active:bg-[#ECCFC9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30 transition-colors"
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
