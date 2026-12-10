import { useState, useMemo } from 'react';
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

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      if (selectedStatusFilter !== 'all' && appt.status !== selectedStatusFilter) return false;
      if (searchQuery.trim()) {
        const term = searchQuery.trim().toLowerCase();
        const name = `${appt.patient_first_name || ''} ${appt.patient_last_name || ''}`.toLowerCase();
        return (appt.title || '').toLowerCase().includes(term) || name.includes(term);
      }
      return true;
    });
  }, [appointments, selectedStatusFilter, searchQuery]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || selectedStatusFilter !== 'all';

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
    if (viewMode === 'month') next.setMonth(next.getMonth() - 1);
    else if (viewMode === 'week') next.setDate(next.getDate() - 7);
    else next.setDate(next.getDate() - 1);
    onDateChange(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (viewMode === 'month') next.setMonth(next.getMonth() + 1);
    else if (viewMode === 'week') next.setDate(next.getDate() + 7);
    else next.setDate(next.getDate() + 1);
    onDateChange(next);
  };

  const headerTitle = useMemo(() => {
    if (viewMode === 'month') {
      return currentDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const start = startOfWeek(currentDate);
      const end = addDays(start, 6);
      if (start.getMonth() === end.getMonth()) {
        return `${start.getDate()} - ${end.getDate()} de ${start.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}`;
      }
      return `${start.getDate()} de ${start.toLocaleDateString('es-MX', { month: 'short' })} - ${end.getDate()} de ${end.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' })}`;
    }
    return currentDate.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [viewMode, currentDate]);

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
    if (viewMode === 'week') weekDays.forEach((d) => (appointmentsByDate[d.key] || []).forEach((a) => check(a.start_datetime)));
    else if (viewMode === 'day') (appointmentsByDate[formatDateKey(currentDate)] || []).forEach((a) => check(a.start_datetime));
    return Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);
  }, [viewMode, weekDays, currentDate, appointmentsByDate]);

  return (
    <div className="flex flex-col bg-surface rounded-lg border border-line overflow-hidden">
      <CalendarHeader
        currentDate={currentDate}
        viewMode={viewMode}
        headerTitle={headerTitle}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onClearSearch={() => setSearchQuery('')}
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

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 text-xs text-ink-muted lg:px-6" aria-live="polite">
        <div>
          <span>
            Mostrando <strong className="font-semibold tabular-nums text-ink">{filteredAppointments.length}</strong>
            {' '}de <span className="tabular-nums">{appointments.length}</span> citas
            {!hasActiveFilters && <span className="ml-2">Sin búsqueda ni filtros.</span>}
          </span>
          {filteredAppointments.length === 0 && (
            <span className="ml-2">
              {appointments.length === 0 && !hasActiveFilters
                ? 'No hay citas en este periodo.'
                : 'No hay citas que coincidan con la búsqueda y los filtros.'}
            </span>
          )}
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedStatusFilter('all');
            }}
            className="rounded-md border border-line bg-surface px-2.5 py-1.5 font-medium text-ink-soft hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
          >
            Limpiar búsqueda y filtros
          </button>
        )}
      </div>

      <div className="relative min-h-[550px] overflow-auto">
        {loading && (
          <div className="absolute inset-0 bg-surface/70 backdrop-blur-xs flex items-center justify-center z-20">
            <div className="flex items-center gap-2 bg-surface px-4 py-2 rounded-lg border border-line text-sm text-ink-soft">
              <span className="h-4 w-4 border-2 border-brand-border border-t-transparent rounded-full animate-spin" />
              <span>Cargando agenda...</span>
            </div>
          </div>
        )}

        {viewMode === 'month' && (
          <MonthView
            monthCells={monthCells}
            appointmentsByDate={appointmentsByDate}
            onDateChange={onDateChange}
            onViewModeChange={onViewModeChange}
            onCreateAppointment={onCreateAppointment}
            onSelectAppointment={onSelectAppointment}
          />
        )}

        {viewMode === 'week' && (
          <WeekView
            weekDays={weekDays}
            displayHours={displayHours}
            appointmentsByDate={appointmentsByDate}
            onCreateAppointment={onCreateAppointment}
            onSelectAppointment={onSelectAppointment}
          />
        )}

        {viewMode === 'day' && (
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
