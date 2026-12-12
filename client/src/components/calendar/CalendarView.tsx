import { useEffect, useState, useMemo } from 'react';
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
import CalendarFilters from './CalendarFilters';
import MonthView from './MonthView';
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
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<AppointmentStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNarrowScreen, setIsNarrowScreen] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  const effectiveViewMode: CalendarViewMode = isNarrowScreen ? 'day' : viewMode;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleChange = (event: MediaQueryListEvent) => setIsNarrowScreen(event.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  });

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      if (selectedStatusFilter !== 'all' && appt.status !== selectedStatusFilter) return false;
      if (searchQuery.trim()) {
        const term = searchQuery.toLowerCase();
        const name = `${appt.patient_first_name || ''} ${appt.patient_last_name || ''}`.toLowerCase();
        return (appt.title || '').toLowerCase().includes(term) || name.includes(term);
      }
      return true;
    });
  }, [appointments, selectedStatusFilter, searchQuery]);

  const appointmentsByDate = useMemo(() => {
    const map: Record<string, Appointment[]> = {};
    for (const appt of filteredAppointments) {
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
  }, [filteredAppointments]);

  const handlePrev = () => {
    const next = new Date(currentDate);
    if (effectiveViewMode === 'month') next.setMonth(next.getMonth() - 1);
    else if (effectiveViewMode === 'week') next.setDate(next.getDate() - 7);
    else next.setDate(next.getDate() - 1);
    onDateChange(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (effectiveViewMode === 'month') next.setMonth(next.getMonth() + 1);
    else if (effectiveViewMode === 'week') next.setDate(next.getDate() + 7);
    else next.setDate(next.getDate() + 1);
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
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={() => onDateChange(new Date())}
        onViewModeChange={onViewModeChange}
        onCreateAppointment={onCreateAppointment}
      />

      <CalendarFilters
        appointments={appointments}
        selectedStatusFilter={selectedStatusFilter}
        onFilterChange={setSelectedStatusFilter}
      />

      <div className="relative min-h-[550px] overflow-auto">
        {loading && (
          <div className="absolute inset-0 bg-surface/70 backdrop-blur-xs flex items-center justify-center z-20">
            <div className="flex items-center gap-2 bg-surface px-4 py-2 rounded-lg border border-line text-sm text-ink-soft">
              <span className="h-4 w-4 border-2 border-brand-border border-t-transparent rounded-full animate-spin" />
              <span>Cargando agenda...</span>
            </div>
          </div>
        )}

        {effectiveViewMode === 'month' && (
          <MonthView
            currentDate={currentDate}
            monthCells={monthCells}
            appointmentsByDate={appointmentsByDate}
            onDateChange={onDateChange}
            onViewModeChange={onViewModeChange}
            onCreateAppointment={onCreateAppointment}
            onSelectAppointment={onSelectAppointment}
          />
        )}

        {effectiveViewMode === 'week' && (
          <WeekView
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
  );
}
