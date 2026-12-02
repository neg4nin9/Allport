import { Plus } from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { pad2, formatTime } from './calendarUtils';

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

interface WeekDay {
  date: Date;
  isToday: boolean;
  key: string;
}

interface WeekViewProps {
  weekDays: WeekDay[];
  displayHours: number[];
  appointmentsByDate: Record<string, Appointment[]>;
  onCreateAppointment: (dateStr: string, timeStr: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
}

export default function WeekView({
  weekDays,
  displayHours,
  appointmentsByDate,
  onCreateAppointment,
  onSelectAppointment,
}: WeekViewProps) {
  return (
    <div className="w-full min-w-[700px] bg-[#FDFCFA]">
      <div className="grid grid-cols-8 border-b border-[#E6E1D8] bg-[#F7F4EE] sticky top-0 z-10">
        <div className="py-3 px-2 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A7269] border-r border-[#E6E1D8] flex items-center justify-center">
          Hora
        </div>
        {weekDays.map((day) => (
          <div
            key={day.key}
            className={`py-2 px-1 text-center border-r border-[#E6E1D8] last:border-r-0 ${day.isToday ? 'bg-[#EFF4F0]' : ''}`}
          >
            <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${day.isToday ? 'text-[#3F5E4D]' : 'text-[#7A7269]'}`}>
              {day.date.toLocaleDateString('es-MX', { weekday: 'short' })}
            </p>
            <span
              className={`inline-flex items-center justify-center h-6 w-6 rounded font-mono tabular-nums text-xs font-bold mt-0.5 ${
                day.isToday ? 'bg-[#3F5E4D] text-white' : 'text-[#2C2824]'
              }`}
            >
              {day.date.getDate()}
            </span>
          </div>
        ))}
      </div>

      <div className="divide-y divide-[#EDE9E0]">
        {displayHours.map((hour) => (
          <div key={hour} className="grid grid-cols-8 min-h-[64px] divide-x divide-[#EDE9E0]">
            <div className="py-2 px-2 text-right text-[11px] font-mono tabular-nums text-[#8A8278] select-none bg-[#F7F4EE]/60">
              {pad2(hour)}:00
            </div>
            {weekDays.map((day) => {
              const slotTimeStr = `${pad2(hour)}:00`;
              const dayAppointments = (appointmentsByDate[day.key] || []).filter(
                (a) => new Date(a.start_datetime).getHours() === hour
              );
              return (
                <div
                  key={day.key}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) onCreateAppointment(day.key, slotTimeStr);
                  }}
                  className={`p-1 relative group cursor-pointer hover:bg-[#F7F4EE]/80 transition-colors ${day.isToday ? 'bg-[#EFF4F0]/35' : ''}`}
                >
                  {dayAppointments.map((appt) => {
                    const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
                    const statusStyle = CLINICAL_STATUS_STYLES[appt.status] || CLINICAL_STATUS_STYLES.confirmed;
                    return (
                      <div
                        key={appt.id}
                        onClick={(e) => { e.stopPropagation(); onSelectAppointment(appt); }}
                        style={{ borderLeftColor: appt.type_color || statusConfig.hexColor, borderLeftWidth: '3px' }}
                        className={`p-1.5 rounded-md mb-1 border text-xs transition-colors hover:border-[#C9C0B1] cursor-pointer ${statusStyle.bg} ${statusStyle.border}`}
                      >
                        <div className={`flex items-center justify-between text-[10px] font-mono tabular-nums font-semibold ${statusStyle.text}`}>
                          <span>{formatTime(appt.start_datetime)} - {formatTime(appt.end_datetime)}</span>
                          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${statusStyle.dot}`} />
                        </div>
                        <p className="font-semibold text-[#2C2824] truncate mt-0.5">
                          {appt.patient_first_name} {appt.patient_last_name}
                        </p>
                        <p className="text-[11px] text-[#5C554E] truncate">{appt.title}</p>
                      </div>
                    );
                  })}
                  {dayAppointments.length === 0 && (
                    <div className="h-full w-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                      <span className="text-[10px] text-[#3F5E4D] font-medium flex items-center gap-0.5">
                        <Plus className="h-3 w-3" /> Añadir
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
