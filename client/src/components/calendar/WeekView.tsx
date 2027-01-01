import { useEffect, useState } from 'react';
import { PlusIcon as Plus } from '@phosphor-icons/react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { pad2, formatTime, formatDateKey } from './calendarUtils';
import { formatDate } from '../../utils/dateFormat';
import DayAgendaPanel from './DayAgendaPanel';

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string }
> = {
  pending: { bg: 'bg-warning-tint', border: 'border-warning-border', text: 'text-warning-text' },
  confirmed: { bg: 'bg-success-tint', border: 'border-success-border', text: 'text-brand-text' },
  completed: { bg: 'bg-surface-elevated', border: 'border-line-emphasis', text: 'text-ink-soft' },
  cancelled: { bg: 'bg-danger-tint', border: 'border-danger-border', text: 'text-danger-text' },
  no_show: { bg: 'bg-surface-raised', border: 'border-line-emphasis', text: 'text-ink-muted' },
};

interface WeekDay {
  date: Date;
  isToday: boolean;
  key: string;
}

interface WeekViewProps {
  currentDate: Date;
  weekDays: WeekDay[];
  displayHours: number[];
  appointmentsByDate: Record<string, Appointment[]>;
  onCreateAppointment: (dateStr: string, timeStr?: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
}

export default function WeekView({
  currentDate,
  weekDays,
  displayHours,
  appointmentsByDate,
  onCreateAppointment,
  onSelectAppointment,
}: WeekViewProps) {
  const [selectedDate, setSelectedDate] = useState(currentDate);
  const appointmentCount = weekDays.reduce((count, day) => count + (appointmentsByDate[day.key] || []).length, 0);

  useEffect(() => {
    setSelectedDate(currentDate);
  }, [currentDate]);

  const selectedKey = formatDateKey(selectedDate);
  return (
    <>
    <div className="md:hidden bg-surface">
      <div className="grid grid-cols-7 border-b border-line">
        {weekDays.map((day) => {
          const count = (appointmentsByDate[day.key] || []).length;
          const isSelected = day.key === selectedKey;
          return <button type="button" key={day.key} onClick={() => setSelectedDate(day.date)} aria-label={`${formatDate(day.date, { weekday: 'long', day: 'numeric' })}, ${count} citas`} aria-pressed={isSelected} className={`relative min-w-0 px-0.5 py-2 text-center border-r border-line last:border-r-0 transition-[background-color,box-shadow] duration-150 motion-reduce:transition-none motion-reduce:transform-none active:scale-[0.98] ${day.isToday ? 'bg-success-tint/60' : 'bg-surface'} ${isSelected ? 'z-10 ring-2 ring-inset ring-[#3F5E4D] shadow-sm' : ''}`}>
            <span className="block text-[10px] font-semibold uppercase text-ink-muted">{formatDate(day.date, { weekday: 'short' })}</span>
            <span className={`mx-auto mt-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${day.isToday ? 'bg-[#3F5E4D] text-white' : 'text-ink'}`}>{day.date.getDate()}</span>
            <span className={`mt-1 block text-[10px] font-semibold tabular-nums ${count ? 'text-brand-text' : 'text-ink-faint'}`}>{count || '·'}</span>
          </button>;
        })}
      </div>
      <button type="button" onClick={() => setSelectedDate(weekDays.find((day) => day.isToday)?.date || weekDays[0].date)} className="w-full px-3 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-surface-raised">{appointmentCount} citas esta semana · Toca un día para ver su agenda</button>
      <DayAgendaPanel
        key={selectedKey}
        date={selectedDate}
        appointmentsByDate={appointmentsByDate}
        onCreateAppointment={onCreateAppointment}
        onSelectAppointment={onSelectAppointment}
      />
    </div>
    <div className="hidden md:block w-full min-w-[700px] bg-surface">
      <div className="grid grid-cols-8 border-b border-line bg-surface-raised sticky top-0 z-10">
        <div className="py-3 px-2 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted border-r border-line flex items-center justify-center">
          Hora
        </div>
        {weekDays.map((day) => (
          <div
            key={day.key}
            className={`py-2 px-1 text-center border-r border-line last:border-r-0 ${day.isToday ? 'bg-success-tint' : ''}`}
          >
            <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${day.isToday ? 'text-brand-text' : 'text-ink-muted'}`}>
              {formatDate(day.date, { weekday: 'short' })}
            </p>
            <span
              className={`inline-flex items-center justify-center h-6 w-6 rounded font-mono tabular-nums text-xs font-bold mt-0.5 ${
                day.isToday ? 'bg-[#3F5E4D] text-white' : 'text-ink'
              }`}
            >
              {day.date.getDate()}
            </span>
          </div>
        ))}
      </div>

      <div className="divide-y divide-line-soft">
        {displayHours.map((hour) => (
          <div key={hour} className="grid grid-cols-8 min-h-[64px] divide-x divide-line-soft">
            <div className="py-2 px-2 text-right text-[11px] font-mono tabular-nums text-ink-ghost select-none bg-surface-raised/60">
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
                  className={`p-1 relative group cursor-pointer hover:bg-surface-raised/80 transition-[background-color,box-shadow] duration-150 motion-reduce:transition-none ${day.isToday ? 'bg-success-tint/35' : ''}`}
                >
                  {dayAppointments.map((appt) => {
                    const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
                    const statusStyle = CLINICAL_STATUS_STYLES[appt.status] || CLINICAL_STATUS_STYLES.confirmed;
                    return (
                      <div
                        key={appt.id}
                        onClick={(e) => { e.stopPropagation(); onSelectAppointment(appt); }}
                        style={{ borderLeftColor: appt.type_color || statusConfig.hexColor, borderLeftWidth: '3px' }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectAppointment(appt);
                          }
                        }}
                        className={`p-1 rounded-md mb-1 border text-xs transition-[transform,background-color,border-color] duration-150 hover:-translate-y-px hover:border-line-emphasis motion-reduce:transform-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${statusStyle.bg} ${statusStyle.border}`}
                      >
                        <div className={`flex items-center justify-between text-[10px] font-mono tabular-nums font-semibold ${statusStyle.text}`}>
                          <span>{formatTime(appt.start_datetime)} - {formatTime(appt.end_datetime)}</span>
                        </div>
                        <p className="font-semibold text-ink truncate">
                          {appt.patient_first_name} {appt.patient_last_name}
                        </p>
                        <p className="text-[11px] text-ink-soft truncate">{appt.title}</p>
                      </div>
                    );
                  })}
                  {dayAppointments.length === 0 && (
                    <div className="h-full w-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                      <span className="text-[10px] text-brand-text font-medium flex items-center gap-0.5">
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
    </>
  );
}
