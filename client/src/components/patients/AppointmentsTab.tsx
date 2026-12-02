import { CalendarDays, Clock, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { PatientAppointment, AppointmentStatus } from '../../types/patient';

const STATUS_CONFIG: Record<
  AppointmentStatus,
  { label: string; bg: string; border: string; text: string; dot: string }
> = {
  pending:   { label: 'Pendiente',  bg: 'bg-amber-50',   border: 'border-amber-300',   text: 'text-amber-800',   dot: 'bg-amber-500' },
  confirmed: { label: 'Confirmada', bg: 'bg-emerald-50',  border: 'border-emerald-300', text: 'text-emerald-800', dot: 'bg-emerald-500' },
  completed: { label: 'Completada', bg: 'bg-indigo-50',   border: 'border-indigo-300',  text: 'text-indigo-800',  dot: 'bg-indigo-500' },
  cancelled: { label: 'Cancelada',  bg: 'bg-rose-50',     border: 'border-rose-300',    text: 'text-rose-800',    dot: 'bg-rose-500' },
  no_show:   { label: 'No Asistió', bg: 'bg-purple-50',   border: 'border-purple-300',  text: 'text-purple-800',  dot: 'bg-purple-500' },
};

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const c = STATUS_CONFIG[status] ?? STATUS_CONFIG.completed;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold tracking-[0.04em] ${c.bg} ${c.border} ${c.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${c.dot}`} aria-hidden="true" />
      {c.label}
    </span>
  );
}

function TimelineItem({ appt, isPast }: { appt: PatientAppointment; isPast: boolean }) {
  const fmt = (dt: string) =>
    new Date(dt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateLabel = new Date(appt.start_datetime).toLocaleDateString('es-MX', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });

  return (
    <div className="relative flex gap-4">
      {/* Nodo de línea de tiempo */}
      <div className="flex flex-col items-center">
        <div className={`mt-1 h-3 w-3 rounded-full border-2 flex-shrink-0 ${
          isPast
            ? 'border-[#C9C2B8] bg-[#F2EEE6]'
            : 'border-[#3F5E4D] bg-[#3F5E4D]'
        }`} />
        <div className="w-px flex-1 bg-[#E6E1D8] mt-1" />
      </div>

      {/* Tarjeta */}
      <div className={`mb-4 flex-1 rounded-lg border transition-colors ${
        isPast
          ? 'border-[#E6E1D8] bg-[#FDFCFA] opacity-75 hover:opacity-100 hover:border-[#D5CEC2]'
          : 'border-[#C9D9CB] bg-[#FDFCFA] hover:border-[#A8C4AE]'
      }`}>
        <div className={`flex items-start justify-between gap-3 px-4 pt-3 pb-2.5 border-b rounded-t-lg ${
          isPast ? 'border-[#EDE9E0] bg-[#F7F4EE]' : 'border-[#C9D9CB] bg-[#EFF4F0]'
        }`}>
          <h4 className="text-sm font-semibold text-[#2C2824] leading-snug">
            {appt.title || 'Consulta'}
          </h4>
          <StatusBadge status={appt.status} />
        </div>
        <div className="px-4 py-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[#7A7269]">
            <Clock className="h-3.5 w-3.5 text-[#A39B91] flex-shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums text-[#5C554E]">
              {fmt(appt.start_datetime)}–{fmt(appt.end_datetime)}
            </span>
            <span className="text-[#C9C2B8]">·</span>
            <span className="capitalize">{dateLabel}</span>
          </div>
          {appt.notes && (
            <p className="border-l-2 border-l-[#C9C2B8] bg-[#F7F4EE] px-3 py-2 text-xs text-[#5C554E] leading-relaxed whitespace-pre-wrap">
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
}

export function AppointmentsTab({ appointments, loading, onNewAppointment }: AppointmentsTabProps) {
  const [showPast, setShowPast] = useState(false);
  const now = new Date();

  const upcoming = appointments.filter((a) => new Date(a.start_datetime) >= now)
    .sort((a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime());
  const past = appointments.filter((a) => new Date(a.start_datetime) < now)
    .sort((a, b) => new Date(b.start_datetime).getTime() - new Date(a.start_datetime).getTime());

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-[#EDE9E0]">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A39B91] mb-0.5">
            Agenda del paciente
          </p>
          <h3 className="text-base font-semibold text-[#2C2824] leading-snug">
            Historial y Citas Programadas
          </h3>
          <p className="mt-1 text-xs text-[#7A7269] leading-relaxed">
            Listado de citas anteriores y próximas agendadas con este paciente.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewAppointment}
          className="inline-flex items-center gap-2 self-start sm:self-auto flex-shrink-0 rounded bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D] focus-visible:ring-offset-2 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Nueva Cita
        </button>
      </div>

      {/* Skeleton */}
      {loading ? (
        <div className="space-y-3" role="status" aria-label="Cargando citas">
          {[1, 2].map((i) => (
            <div key={i} className="flex gap-4 animate-pulse">
              <div className="flex flex-col items-center mt-1">
                <div className="h-3 w-3 rounded-full bg-[#EDE9E0]" />
                <div className="w-px flex-1 bg-[#EDE9E0] mt-1" />
              </div>
              <div className="flex-1 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] mb-4">
                <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-[#EDE9E0] bg-[#F7F4EE] rounded-t-lg gap-3">
                  <div className="h-3.5 w-2/5 rounded bg-[#EDE9E0]" />
                  <div className="h-5 w-16 rounded bg-[#EDE9E0]" />
                </div>
                <div className="px-4 py-3"><div className="h-3 w-1/2 rounded bg-[#F2EEE6]" /></div>
              </div>
            </div>
          ))}
        </div>

      /* Vacío */
      ) : appointments.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D5CEC2] bg-[#FDFCFA] p-10 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F2EEE6] border border-[#E6E1D8]">
            <CalendarDays className="h-5 w-5 text-[#A39B91]" aria-hidden="true" />
          </div>
          <h4 className="text-sm font-semibold text-[#2C2824]">Sin citas agendadas</h4>
          <p className="mt-1.5 text-xs text-[#7A7269] max-w-xs mx-auto leading-relaxed">
            Este paciente no tiene citas registradas en el calendario.
          </p>
          <button
            type="button"
            onClick={onNewAppointment}
            className="mt-4 inline-flex items-center gap-1.5 rounded border border-[#C9D9CB] bg-[#EFF4F0] px-3 py-1.5 text-xs font-medium text-[#3F5E4D] hover:bg-[#DDE8DF] hover:border-[#A8C4AE] active:bg-[#D0E2D3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Agendar primera cita
          </button>
        </div>

      /* Línea de tiempo */
      ) : (
        <div>
          {/* Próximas */}
          {upcoming.length > 0 && (
            <div className="mb-6">
              <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.16em] text-[#3F5E4D] font-semibold">
                Próximas · {upcoming.length}
              </p>
              <div>
                {upcoming.map((appt) => (
                  <TimelineItem key={appt.id} appt={appt} isPast={false} />
                ))}
              </div>
            </div>
          )}

          {/* Pasadas (colapsables) */}
          {past.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowPast((v) => !v)}
                className="mb-3 flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[#7A7269] font-semibold hover:text-[#5C554E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 rounded"
              >
                {showPast ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                Anteriores · {past.length}
              </button>
              {showPast && (
                <div>
                  {past.map((appt) => (
                    <TimelineItem key={appt.id} appt={appt} isPast={true} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
