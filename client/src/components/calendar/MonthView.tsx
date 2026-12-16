import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { WEEK_DAYS, formatDateKey, formatTime } from './calendarUtils';
import { formatDate } from '../../utils/dateFormat';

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

interface MonthCell {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  key: string;
}

interface MonthViewProps {
  currentDate: Date;
  monthCells: MonthCell[];
  appointmentsByDate: Record<string, Appointment[]>;
  onDateChange: (date: Date) => void;
  onCreateAppointment: (dateStr: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
}

export default function MonthView({
  currentDate,
  monthCells,
  appointmentsByDate,
  onDateChange,
  onCreateAppointment,
  onSelectAppointment,
}: MonthViewProps) {
  const [overflowDate, setOverflowDate] = useState<string | null>(null);
  const overflowAppointments = overflowDate ? appointmentsByDate[overflowDate] || [] : [];

  useEffect(() => {
    if (!overflowDate) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOverflowDate(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [overflowDate]);

  const selectedKey = formatDateKey(currentDate);
  const selectedAppointments = appointmentsByDate[selectedKey] || [];

  return (
    <>
      <div className="md:hidden bg-surface">
        <div className="grid grid-cols-7 border-b border-line bg-surface-raised text-center">
          {WEEK_DAYS.map((day) => <div key={day} className="py-2 text-[10px] font-semibold uppercase text-ink-muted">{day.slice(0, 2)}</div>)}
        </div>
        <div className="grid grid-cols-7 grid-rows-6 border-b border-line">
          {monthCells.map((cell) => {
            const count = (appointmentsByDate[cell.key] || []).length;
            return <button key={cell.key} type="button" onClick={() => onDateChange(cell.date)} aria-label={`${formatDate(cell.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${count} citas`} className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 border-r border-b border-line py-1 ${cell.isCurrentMonth ? 'bg-surface' : 'bg-surface-muted/50 text-ink-faint'} ${cell.isToday ? 'bg-success-tint/50' : ''}`}>
              <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${cell.isToday ? 'bg-[#3F5E4D] text-white' : ''}`}>{cell.date.getDate()}</span>
              <span className={`text-[10px] leading-none font-semibold tabular-nums ${count ? 'text-brand-text' : 'text-transparent'}`}>{count || '0'}</span>
            </button>;
          })}
        </div>
        <div className="flex items-center justify-between px-3 py-2 border-b border-line bg-surface-raised">
          <p className="text-xs font-semibold text-ink capitalize">{formatDate(currentDate, { weekday: 'short', day: 'numeric', month: 'short' })} · {selectedAppointments.length} citas</p>
          <button type="button" onClick={() => onCreateAppointment(selectedKey)} className="text-xs font-semibold text-brand-text">Agendar</button>
        </div>
        <div className="divide-y divide-line">
          {selectedAppointments.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-ink">No hay citas para este día</p>
              <button
                type="button"
                onClick={() => onCreateAppointment(selectedKey)}
                className="primary-action mt-3"
              >
                Agendar cita
              </button>
            </div>
          ) : selectedAppointments.map((appt) => {
            const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
            return (
              <button
                type="button"
                key={appt.id}
                onClick={() => onSelectAppointment(appt)}
                className="w-full px-4 py-3 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30"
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

      <div className="hidden md:block w-full overflow-x-auto bg-surface">
        <div className="min-w-[640px] md:min-w-0">
        <div className="grid grid-cols-7 border-b border-line bg-surface-raised text-center">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted border-r border-line last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 grid-rows-6 divide-x divide-y divide-line border-b border-line">
          {monthCells.map((cell) => {
            const dayAppointments = appointmentsByDate[cell.key] || [];
            return (
              <div
                key={cell.key}
                onClick={() => onDateChange(cell.date)}
                className={`min-h-[108px] p-1.5 flex flex-col justify-between transition-colors group cursor-pointer ${
                  cell.isCurrentMonth
                    ? cell.isToday
                      ? 'bg-success-tint/35 hover:bg-success-tint/60'
                      : 'bg-surface hover:bg-surface-raised'
                    : 'bg-surface-muted/60 text-ink-faint hover:bg-surface-muted/80'
                }`}
              >
                <div className="flex items-center justify-between pointer-events-none">
                  <span
                    className={`text-xs font-mono tabular-nums inline-flex items-center justify-center h-6 w-6 rounded transition-colors ${
                      cell.isToday
                        ? 'bg-[#3F5E4D] text-white font-bold'
                        : cell.isCurrentMonth
                        ? 'text-ink font-medium'
                        : 'text-ink-faint'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {cell.isCurrentMonth && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onCreateAppointment(cell.key); }}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-events-auto h-5 w-5 rounded text-ink-ghost hover:bg-success-tint hover:text-brand-text active:bg-success-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 flex items-center justify-center transition-all"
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
                        className={`px-1.5 py-0.5 rounded text-[11px] leading-tight font-medium border truncate transition-colors hover:border-line-emphasis cursor-pointer ${statusStyle.bg} ${statusStyle.border}`}
                        title={`${timeStr} - ${appt.title} (${appt.patient_first_name || 'Paciente'} ${appt.patient_last_name || ''}) [${statusConfig.label}]`}
                      >
                        <span className={`font-mono tabular-nums font-semibold mr-1 ${statusStyle.text}`}>{timeStr}</span>
                        <span className="text-ink truncate">
                          {patientName ? `${patientName}: ` : ''}{appt.title}
                        </span>
                      </div>
                    );
                  })}
                  {dayAppointments.length > 3 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setOverflowDate(cell.key); }}
                      className="text-[10px] font-mono tabular-nums font-semibold text-brand-text hover:text-brand-deep-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 rounded block w-full text-left pl-1"
                      aria-haspopup="dialog"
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

      {overflowDate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOverflowDate(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="overflow-calendar-title"
            className="max-h-[80vh] w-full overflow-hidden rounded-t-xl border border-line bg-surface shadow-xl sm:max-w-lg sm:rounded-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Agenda completa</p>
                <h3 id="overflow-calendar-title" className="mt-0.5 text-base font-semibold text-ink">
                  {formatDate(new Date(overflowDate + 'T12:00:00'), { weekday: 'long', day: 'numeric', month: 'long' })}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOverflowDate(null)}
                aria-label="Cerrar agenda"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-soft hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {overflowAppointments.map((appt) => {
                const statusConfig = APPOINTMENT_STATUS_CONFIG[appt.status] || APPOINTMENT_STATUS_CONFIG.confirmed;
                return (
                  <button
                    type="button"
                    key={appt.id}
                    onClick={() => { setOverflowDate(null); onSelectAppointment(appt); }}
                    className="w-full px-4 py-3 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30"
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
        </div>
      )}
    </>
  );
}
