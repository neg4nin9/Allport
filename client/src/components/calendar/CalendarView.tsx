import { useMemo } from 'react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import {
  formatDateKey,
  startOfWeek,
  addDays,
  isSameDay,
  DEFAULT_START_HOUR,
  DEFAULT_END_HOUR,
} from './calendarUtils';
import CalendarHeader from './CalendarHeader';
import MonthView from './MonthView';
import { LoadingStatus } from '../ui/Loading';
import WeekView from './WeekView';
import DayView from './DayView';
import { formatDate } from '../../utils/dateFormat';

export type CalendarViewMode = 'month' | 'week' | 'day';

interface CalendarViewProps {
  appointments: Appointment[];
  currentDate: Date;
  onDateChange: (newDate: Date) => void;
  viewMode: CalendarViewMode;
  onViewModeChange: (newMode: CalendarViewMode) => void;
  onSelectAppointment: (appointment: Appointment) => void;
  onCreateAppointment: (dateStr?: string, timeStr?: string) => void;
  onUpdateStatus?: (appointmentId: number, status: AppointmentStatus) => void;
  loading?: boolean;
}

export default function CalendarView({
  appointments,
  currentDate,
  onDateChange,
  viewMode,
  onViewModeChange,
  onSelectAppointment,
  onCreateAppointment,
  onUpdateStatus,
  loading = false,
}: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const effectiveViewMode = viewMode;

  const appointmentsByDate = useMemo(() => {
    const map: Record<string, Appointment[]> = {};
    for (const appt of appointments) {
      const d = new Date(appt.start_datetime);
      if (!isNaN(d.getTime())) {
        const key = formatDateKey(d);
        if (!map[key]) map[key] = [];
        map[key].push(appt);
      }
    }
    for (const key in map) {
      map[key].sort((a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime());
    }
    return map;
  }, [appointments]);

  const shiftDate = (direction: -1 | 1) => {
    const next = new Date(currentDate);
    const amount = effectiveViewMode === 'month' ? 1 : effectiveViewMode === 'week' ? 7 : 1;
    if (effectiveViewMode === 'month') next.setMonth(next.getMonth() + direction);
    else next.setDate(next.getDate() + direction * amount);
    onDateChange(next);
  };

  const headerTitle = useMemo(() => {
    if (effectiveViewMode === 'month') {
      return formatDate(currentDate, { month: 'long', year: 'numeric' });
    }
    if (effectiveViewMode === 'week') {
      const start = startOfWeek(currentDate);
      const end = addDays(start, 6);
      if (start.getMonth() === end.getMonth()) {
        return `${start.getDate()} - ${end.getDate()} de ${formatDate(start, { month: 'long', year: 'numeric' })}`;
      }
      return `${start.getDate()} de ${formatDate(start, { month: 'short' })} - ${end.getDate()} de ${formatDate(end, { month: 'short', year: 'numeric' })}`;
    }
    return formatDate(currentDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [effectiveViewMode, currentDate]);

  const monthCells = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const start = startOfWeek(new Date(year, month, 1));
    return Array.from({ length: 42 }, (_, i) => {
      const date = addDays(start, i);
      return { date, isCurrentMonth: date.getMonth() === month, isToday: isSameDay(date, today), key: formatDateKey(date) };
    });
  }, [currentDate, today]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate);
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      return { date, isToday: isSameDay(date, today), key: formatDateKey(date) };
    });
  }, [currentDate, today]);

  const displayHours = useMemo(() => {
    let minHour = DEFAULT_START_HOUR;
    let maxHour = DEFAULT_END_HOUR;
    const check = (iso: string) => {
      const h = new Date(iso).getHours();
      if (!isNaN(h)) { if (h < minHour) minHour = Math.max(0, h); if (h > maxHour) maxHour = Math.min(23, h); }
    };
    if (effectiveViewMode === 'week') weekDays.forEach((d) => (appointmentsByDate[d.key] || []).forEach((a) => check(a.start_datetime)));
    else if (effectiveViewMode === 'day') (appointmentsByDate[formatDateKey(currentDate)] || []).forEach((a) => check(a.start_datetime));
    return Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);
  }, [effectiveViewMode, weekDays, currentDate, appointmentsByDate]);

  return (
    <div className="flex flex-col bg-surface rounded-lg border border-line overflow-hidden">
      <CalendarHeader
        currentDate={currentDate}
        viewMode={effectiveViewMode}
        headerTitle={headerTitle}
        onPrev={() => shiftDate(-1)}
        onNext={() => shiftDate(1)}
        onToday={() => onDateChange(new Date())}
        onViewModeChange={onViewModeChange}
        onCreateAppointment={onCreateAppointment}
      />

      <div className={`relative overflow-auto transition-[height,min-height] duration-200 motion-reduce:transition-none ${effectiveViewMode === 'day' ? 'min-h-[550px]' : 'min-h-0'}`}>
        {loading && (
          <div className="fade-enter absolute inset-0 z-20 flex items-center justify-center bg-surface/70 backdrop-blur-xs">
            <LoadingStatus
              label="Cargando agenda..."
              className="rounded-lg border border-line bg-surface px-4 py-2"
            />
          </div>
        )}

        <div key={`${effectiveViewMode}-${formatDateKey(currentDate)}`} className="fade-enter">
          {effectiveViewMode === 'month' && (
            <MonthView
              currentDate={currentDate}
              monthCells={monthCells}
              appointmentsByDate={appointmentsByDate}
              onCreateAppointment={onCreateAppointment}
              onSelectAppointment={onSelectAppointment}
            />
          )}

          {effectiveViewMode === 'week' && (
            <WeekView
              currentDate={currentDate}
              weekDays={weekDays}
              displayHours={displayHours}
              appointmentsByDate={appointmentsByDate}
              onCreateAppointment={onCreateAppointment}
              onSelectAppointment={onSelectAppointment}
            />
          )}

          {effectiveViewMode === 'day' && (
            <DayView
              currentDate={currentDate}
              displayHours={displayHours}
              appointmentsByDate={appointmentsByDate}
              onCreateAppointment={onCreateAppointment}
              onSelectAppointment={onSelectAppointment}
              onUpdateStatus={onUpdateStatus}
            />
          )}
        </div>
      </div>
    </div>
  );
}
