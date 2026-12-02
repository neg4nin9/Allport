import { Plus } from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { WEEK_DAYS, formatTime } from './calendarUtils';

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string }
> = {
  pending: { bg: 'bg-[#FBF7EE]', border: 'border-[#E8D9B4]', text: 'text-[#7A6035]' },
  confirmed: { bg: 'bg-[#EFF4F0]', border: 'border-[#C9D9CB]', text: 'text-[#3F5E4D]' },
  completed: { bg: 'bg-[#F4F3F0]', border: 'border-[#D8D3CB]', text: 'text-[#5C554E]' },
  cancelled: { bg: 'bg-[#F9ECEA]', border: 'border-[#E7C8C3]', text: 'text-[#8E3B33]' },
  no_show: { bg: 'bg-[#F7F4EE]', border: 'border-[#DED7C9]', text: 'text-[#7A7269]' },
};

interface MonthCell {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  key: string;
}

interface MonthViewProps {
  monthCells: MonthCell[];
  appointmentsByDate: Record<string, Appointment[]>;
  onDateChange: (date: Date) => void;
  onViewModeChange: (mode: 'day') => void;
  onCreateAppointment: (dateStr: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
}

export default function MonthView({
  monthCells,
  appointmentsByDate,
  onDateChange,
  onViewModeChange,
  onCreateAppointment,
  onSelectAppointment,
}: MonthViewProps) {
  return (
    <div className="w-full overflow-x-auto bg-[#FDFCFA]">
      <div className="min-w-[640px] md:min-w-0">
        <div className="grid grid-cols-7 border-b border-[#E6E1D8] bg-[#F7F4EE] text-center">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A7269] border-r border-[#E6E1D8] last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 grid-rows-6 divide-x divide-y divide-[#E6E1D8] border-b border-[#E6E1D8]">
          {monthCells.map((cell) => {
            const dayAppointments = appointmentsByDate[cell.key] || [];
            return (
              <div
                key={cell.key}
                onClick={() => { onDateChange(cell.date); onViewModeChange('day'); }}
                className={`min-h-[108px] p-1.5 flex flex-col justify-between transition-colors group cursor-pointer ${
                  cell.isCurrentMonth
                    ? cell.isToday
                      ? 'bg-[#EFF4F0]/35 hover:bg-[#EFF4F0]/60'
                      : 'bg-[#FDFCFA] hover:bg-[#F7F4EE]'
                    : 'bg-[#F4F0E8]/60 text-[#A39B91] hover:bg-[#F2EEE6]/80'
                }`}
              >
                <div className="flex items-center justify-between pointer-events-none">
                  <span
                    className={`text-xs font-mono tabular-nums inline-flex items-center justify-center h-6 w-6 rounded transition-colors ${
                      cell.isToday
                        ? 'bg-[#3F5E4D] text-white font-bold'
                        : cell.isCurrentMonth
                        ? 'text-[#2C2824] font-medium'
                        : 'text-[#A39B91]'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {cell.isCurrentMonth && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onCreateAppointment(cell.key); }}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-events-auto h-5 w-5 rounded text-[#8A8278] hover:bg-[#EFF4F0] hover:text-[#3F5E4D] active:bg-[#E1ECE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 flex items-center justify-center transition-all"
                      title="Agendar cita este día"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex-1 mt-1 space-y-1 overflow-hidden pointer-events-auto">
                  {dayAppointments.slice(0, 3).map((appt) => {
                    const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
                    const statusStyle = CLINICAL_STATUS_STYLES[appt.status] || CLINICAL_STATUS_STYLES.confirmed;
                    const timeStr = formatTime(appt.start_datetime);
                    const patientName = appt.patient_first_name
                      ? `${appt.patient_first_name} ${appt.patient_last_name ? appt.patient_last_name[0] + '.' : ''}`
                      : '';
                    return (
                      <div
                        key={appt.id}
                        onClick={(e) => { e.stopPropagation(); onSelectAppointment(appt); }}
                        style={{ borderLeftColor: appt.type_color || statusConfig.hexColor, borderLeftWidth: '3px' }}
                        className={`px-1.5 py-0.5 rounded text-[11px] leading-tight font-medium border truncate transition-colors hover:border-[#C9C0B1] cursor-pointer ${statusStyle.bg} ${statusStyle.border}`}
                        title={`${timeStr} - ${appt.title} (${appt.patient_first_name || 'Paciente'} ${appt.patient_last_name || ''}) [${statusConfig.label}]`}
                      >
                        <span className={`font-mono tabular-nums font-semibold mr-1 ${statusStyle.text}`}>{timeStr}</span>
                        <span className="text-[#2C2824] truncate">
                          {patientName ? `${patientName}: ` : ''}{appt.title}
                        </span>
                      </div>
                    );
                  })}
                  {dayAppointments.length > 3 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDateChange(cell.date); onViewModeChange('day'); }}
                      className="text-[10px] font-mono tabular-nums font-semibold text-[#3F5E4D] hover:text-[#2E4739] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 rounded block w-full text-left pl-1"
                    >
                      +{dayAppointments.length - 3} más...
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
