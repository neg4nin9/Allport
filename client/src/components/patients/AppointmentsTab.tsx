import { CalendarDotsIcon as CalendarDots, ClockIcon as Clock, PlusIcon as Plus, CaretDownIcon as CaretDown, CaretUpIcon as CaretUp, PencilSimpleIcon as PencilSimple } from '@phosphor-icons/react';
import { useState } from 'react';
import type { PatientAppointment, AppointmentStatus } from '../../types/patient';
import { formatDate, formatTime } from '../../utils/dateFormat';
import EmptyState from '../EmptyState';
import AppointmentStatusBadge from '../calendar/AppointmentStatusBadge';
import { Skeleton } from '../ui/Loading';
import { usePresence } from '../../hooks/usePresence';
import DynamicCollapsible from '../ui/DynamicCollapsible';

interface TimelineItemProps {
  appt: PatientAppointment;
  isPast: boolean;
  onUpdateStatus?: (appointmentId: number, status: AppointmentStatus) => void | Promise<void>;
  onEditAppointment?: (appointment: PatientAppointment) => void;
}

function TimelineItem({ appt, isPast, onUpdateStatus, onEditAppointment }: TimelineItemProps) {
  const dateLabel = formatDate(appt.start_datetime, {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });

  return (
    <div className="relative flex gap-3">
      <div className="flex flex-col items-center">
        <div className={`mt-1 h-3 w-3 rounded-full border-2 flex-shrink-0 ${
          isPast
            ? 'border-line-emphasis bg-surface-muted'
            : 'border-brand-border bg-[#3F5E4D]'
        }`} />
        <div className="w-px flex-1 bg-surface-chip mt-1" />
      </div>

      <div className={`card-interactive mb-2 min-w-0 flex-1 rounded-lg border ${
        isPast
          ? 'border-line bg-surface hover:border-line-emphasis'
          : 'border-success-border bg-surface hover:border-success-border'
      }`}>
        <div className={`flex flex-wrap items-start justify-between gap-2 px-3 py-1.5 border-b rounded-t-lg ${
          isPast ? 'border-line-soft bg-surface-raised' : 'border-success-border bg-success-tint'
        }`}>
          <h4 className="min-w-0 break-words text-sm font-semibold text-ink leading-snug">
            {appt.title || 'Consulta'}
          </h4>
          <div className="flex shrink-0 items-center gap-1">
            <AppointmentStatusBadge
              status={appt.status}
              onChange={onUpdateStatus ? (nextStatus) => onUpdateStatus(appt.id, nextStatus) : undefined}
            />
            {onEditAppointment && (
              <button
                type="button"
                onClick={() => onEditAppointment(appt)}
                aria-label="Editar cita"
                title="Editar cita"
                className="flex min-h-10 min-w-10 items-center justify-center rounded text-ink-muted hover:text-brand-text hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <PencilSimple className="h-3.5 w-3.5" weight="regular" />
              </button>
            )}
          </div>
        </div>
        <div className="px-3 py-1.5 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
            <Clock className="h-3.5 w-3.5 text-ink-faint flex-shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums text-ink-soft">
              {formatTime(appt.start_datetime)}–{formatTime(appt.end_datetime)}
            </span>
            <span className="text-[#C9C2B8]">·</span>
            <span className="capitalize">{dateLabel}</span>
          </div>
          {appt.notes && (
            <p className="border-l-2 border-l-line-emphasis bg-surface-raised px-2 py-1.5 text-xs text-ink-soft leading-relaxed whitespace-pre-wrap">
              {appt.notes}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface AppointmentsTabProps {
  appointments: PatientAppointment[];
  loading: boolean;
  onNewAppointment: () => void;
  onUpdateStatus?: (appointmentId: number, status: AppointmentStatus) => void | Promise<void>;
  onEditAppointment?: (appointment: PatientAppointment) => void;
}

export function AppointmentsTab({
  appointments,
  loading,
  onNewAppointment,
  onUpdateStatus,
  onEditAppointment,
}: AppointmentsTabProps) {
  const [showPast, setShowPast] = useState(false);
  const pastPresence = usePresence(showPast, 260);
  const now = new Date();
  const upcoming: PatientAppointment[] = [];
  const past: PatientAppointment[] = [];

  for (const appointment of appointments) {
    const startTime = new Date(appointment.start_datetime);
    if (Number.isNaN(startTime.getTime())) continue;
    (startTime >= now ? upcoming : past).push(appointment);
  }

  upcoming.sort(
    (a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime(),
  );
  past.sort(
    (a, b) => new Date(b.start_datetime).getTime() - new Date(a.start_datetime).getTime(),
  );

  return (
    <div className="fade-enter space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-line-soft">
        <div className="stagger-list">
          <h3 className="text-base font-semibold text-ink leading-snug">
            Historial y Citas Programadas
          </h3>
        </div>
        <button
          type="button"
          onClick={onNewAppointment}
          className="primary-action self-start flex-shrink-0 sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Nueva cita
        </button>
      </div>

      {loading ? (
        <div className="space-y-3" role="status" aria-label="Cargando citas">
          {[1, 2].map((i) => (
            <div key={i} className="flex gap-4">
              <div className="flex flex-col items-center mt-1">
                <Skeleton className="h-3 w-3 rounded-full" />
                <Skeleton className="mt-1 w-px flex-1" />
              </div>
              <div className="flex-1 rounded-lg border border-line bg-surface mb-4">
                <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-line-soft bg-surface-raised rounded-t-lg gap-3">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-5 w-16" />
                </div>
                <div className="px-4 py-3"><Skeleton tone="muted" className="h-3 w-1/2" /></div>
              </div>
            </div>
          ))}
        </div>

      ) : appointments.length === 0 ? (
        <EmptyState
          icon={CalendarDots}
          title="Sin citas agendadas"
          description="Este paciente aún no tiene citas en el calendario. Programa la primera para comenzar su agenda."
        />

      ) : (
        <div>
          {upcoming.length === 0 && <p className="mb-4 text-sm text-ink-muted">No hay próximas citas.</p>}
          {upcoming.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-[10px] font-mono uppercase tracking-[0.16em] text-brand-text font-semibold">
                Próximas · {upcoming.length}
              </p>
              <div className="stagger-list">
                {upcoming.map((appt) => (
                  <TimelineItem
                    key={appt.id}
                    appt={appt}
                    isPast={false}
                    onUpdateStatus={onUpdateStatus}
                    onEditAppointment={onEditAppointment}
                  />
                ))}
              </div>
            </div>
          )}

          {past.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowPast((v) => !v)}
                aria-expanded={showPast}
                aria-controls="patient-past-appointments"
                className="mb-3 flex min-h-10 items-center gap-2 rounded text-[10px] font-mono uppercase tracking-[0.16em] text-ink-muted font-semibold hover:text-ink-soft transition-colors active:scale-[0.99] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <span className={`transition-transform duration-150 motion-reduce:transition-none ${showPast ? 'rotate-180' : ''}`}>
                  {showPast ? <CaretUp className="h-3.5 w-3.5" /> : <CaretDown className="h-3.5 w-3.5" />}
                </span>
                Anteriores · {past.length}
              </button>
              <div id="patient-past-appointments">
                <DynamicCollapsible open={showPast}>
                  <div>
                    {pastPresence.mounted && <div className="stagger-list">
                      {past.map((appt) => (
                        <TimelineItem
                          key={appt.id}
                          appt={appt}
                          isPast={true}
                          onUpdateStatus={onUpdateStatus}
                          onEditAppointment={onEditAppointment}
                        />
                      ))}
                    </div>}
                  </div>
                </DynamicCollapsible>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
