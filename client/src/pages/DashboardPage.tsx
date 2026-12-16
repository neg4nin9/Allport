import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  UserPlus,
  CalendarPlus,
  BellPlus,
  Loader2,
  AlertCircle,
  X,
  ArrowRight,
  ClockAlert,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  dashboardService,
  type TodayAppointment,
} from '../services/dashboard.service';
import ReminderModal from '../components/reminders/ReminderModal';
import { notifyRemindersChanged } from '../hooks/useReminders';
import { usePageMeta } from '../hooks/usePageMeta';
import WorkloadPanel from '../components/dashboard/WorkloadPanel';
import { formatDate, formatTime } from '../utils/dateFormat';
import EmptyState from '../components/EmptyState';
import { appointmentService } from '../services/appointment.service';
import type { Appointment, AppointmentStatus } from '../types/appointment';
import AppointmentStatusBadge from '../components/calendar/AppointmentStatusBadge';

function QuickLink({
  to,
  label,
  description,
  icon: Icon,
}: {
  to: string;
  label: string;
  description: string;
  icon: React.ElementType;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3.5 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-brand-border/50 hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-raised text-brand-text transition-colors group-hover:border-brand-border/30 group-hover:bg-success-tint">
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink group-hover:text-brand-deep-text">
          {label}
        </p>
        <p className="truncate text-xs text-ink-muted">{description}</p>
      </div>
    </Link>
  );
}

function QuickAction({
  label,
  description,
  icon: Icon,
  onClick,
}: {
  label: string;
  description: string;
  icon: React.ElementType;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3.5 rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-brand-border/50 hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-raised text-brand-text transition-colors group-hover:border-brand-border/30 group-hover:bg-success-tint">
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink group-hover:text-brand-deep-text">{label}</p>
        <p className="truncate text-xs text-ink-muted">{description}</p>
      </div>
    </button>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  usePageMeta(
    'Dashboard',
    'Resumen de la actividad clínica del día, citas próximas y accesos rápidos de Allport.'
  );
  const [todayAppts, setTodayAppts] = useState<TodayAppointment[]>([]);
  const [pendingAppts, setPendingAppts] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showOverduePending, setShowOverduePending] = useState(false);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboard() {
      try {
        const [apptsData, pendingData] = await Promise.all([
          dashboardService.getTodayAppointments(),
          appointmentService.getAll({ status: 'pending', limit: 100 }),
        ]);
        if (!cancelled) {
          setTodayAppts(apptsData.appointments);
          setPendingAppts(pendingData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar el dashboard');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchDashboard();
    return () => { cancelled = true; };
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const sortedTodayAppts = [...todayAppts].sort(
    (a, b) =>
      new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime()
  );

  const now = Date.now();
  const sortedPendingAppts = [...pendingAppts].sort(
    (a, b) =>
      new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime() ||
      a.id - b.id
  );
  const overduePendingAppts = sortedPendingAppts.filter(
    (appt) => new Date(appt.start_datetime).getTime() < now
  );
  const upcomingPendingAppts = sortedPendingAppts
    .filter((appt) => new Date(appt.start_datetime).getTime() >= now)
    .slice(0, 5);
  const visiblePendingAppts = showOverduePending ? overduePendingAppts : upcomingPendingAppts;

  const handleStatusChange = async (appointmentId: number, status: AppointmentStatus) => {
    try {
      const updated = await appointmentService.updateStatus(appointmentId, status);
      setTodayAppts((prev) =>
        prev.map((appt) => (appt.id === appointmentId ? { ...appt, status: updated.status } : appt))
      );
      setPendingAppts((prev) => {
        const without = prev.filter((appt) => appt.id !== appointmentId);
        if (updated.status !== 'pending') return without;
        return [...without, updated].sort(
          (a, b) =>
            new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime() ||
            a.id - b.id
        );
      });
      setToastMessage('Estado de la cita actualizado.');
    } catch (err: any) {
      setToastMessage(err?.message || 'No se pudo actualizar el estado de la cita.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-text" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 rounded-lg border border-danger-border bg-surface p-6">
        <AlertCircle className="h-9 w-9 text-danger-text" strokeWidth={1.75} />
        <p className="text-sm text-ink-soft">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="border-b border-line pb-5">
        <h1 className="page-title">
          {greeting}, {user?.full_name?.split(' ')[0]}
        </h1>
        <p className="mt-1 text-sm text-ink-muted sm:visible hidden">
          Resumen de tu actividad clínica de hoy,{' '}
          {formatDate(new Date(), {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
          .
        </p>
</div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border border-line bg-surface">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-baseline gap-2">
              <h2 className="section-title">
                Citas de hoy
              </h2>
              {todayAppts.length > 0 && (
                <span className="text-sm tabular-nums text-ink-muted">
                  {todayAppts.length}
                </span>
              )}
            </div>
            <Link
              to="/calendario"
              className="shrink-0 rounded text-sm font-medium text-brand-text transition-colors hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              Ver calendario
            </Link>
          </div>

          {todayAppts.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Hoy no tienes citas programadas"
              description="La agenda está libre. Revisa el calendario o programa la próxima cita."
              className="m-5 min-h-56 border-0 bg-transparent sm:m-6"
              action={
                <Link
                  to="/calendario"
                  className="primary-action"
                >
                  Programar cita
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-line-soft">
              {sortedTodayAppts.map((appt) => {
                const startTime = formatTime(appt.start_datetime);
                const endTime = formatTime(appt.end_datetime);

                return (
                  <li
                    key={appt.id}
                    className="relative transition-colors hover:z-20 hover:bg-surface-raised focus-within:z-20 focus-within:bg-surface-raised"
                  >
                    <Link
                      to={`/pacientes/${appt.patient_id}`}
                      aria-label={`Abrir expediente de ${appt.patient_name}`}
                      className="absolute inset-0 z-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                    />
                    <div className="pointer-events-none relative flex flex-col items-start justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
                      <div className="flex w-full min-w-0 flex-1 items-center gap-3.5 sm:w-auto">
                        <div
                          className="h-8 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: appt.type_color || '#3F5E4D' }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {appt.patient_name}
                          </p>
                          <p className="truncate text-xs text-ink-muted">{appt.title}</p>
                        </div>
                      </div>
                      <div className="flex w-full shrink-0 items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4">
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {startTime} – {endTime}
                        </span>
                        <AppointmentStatusBadge
                          status={appt.status as AppointmentStatus}
                          onChange={(nextStatus) => handleStatusChange(appt.id, nextStatus)}
                          className="pointer-events-auto z-10"
                        />
                        <ArrowRight className="hidden h-4 w-4 text-ink-ghost sm:block" strokeWidth={1.75} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-3.5">
          <h2 className="section-title">
            Accesos Rápidos
          </h2>
          <div className="space-y-3">
            <QuickLink
              to="/pacientes"
              label="Nuevo paciente"
              description="Registrar un nuevo paciente"
              icon={UserPlus}
            />
            <QuickLink
              to="/calendario"
              label="Agendar Cita"
              description="Programar nueva cita"
              icon={CalendarPlus}
            />
            <QuickAction
              label="Nueva Notificación"
              description="Aviso para ti o para el equipo"
              icon={BellPlus}
              onClick={() => setIsReminderModalOpen(true)}
            />
          </div>

          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="border-b border-line px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-ink">
                  {showOverduePending
                    ? 'Citas pasadas sin confirmar'
                    : 'Próximas citas por confirmar'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowOverduePending((prev) => !prev)}
                  aria-pressed={showOverduePending}
                  aria-label={
                    showOverduePending
                      ? 'Ver próximas citas pendientes'
                      : 'Ver citas pendientes atrasadas'
                  }
                  title={
                    showOverduePending
                      ? 'Ver próximas citas pendientes'
                      : 'Ver citas pendientes atrasadas'
                  }
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                    showOverduePending
                      ? 'border-warning-border bg-warning-tint text-warning-deep-text'
                      : 'border-line text-ink-muted hover:border-line-strong hover:bg-surface-raised hover:text-ink'
                  }`}
                >
                  <ClockAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span className="tabular-nums">{overduePendingAppts.length}</span>
                </button>
              </div>
            </div>
            {visiblePendingAppts.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-muted">
                {showOverduePending
                  ? 'No hay citas pendientes con la hora ya pasada.'
                  : 'No hay citas pendientes de confirmación.'}
              </p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {visiblePendingAppts.map((appt) => {
                  const contact = appt.patient_phone || appt.patient_email;
                  return (
                    <li key={appt.id}>
                      <Link
                        to={`/pacientes/${appt.patient_id}?tab=citas`}
                        className="flex min-w-0 items-center gap-2 px-4 py-2.5 transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                          {appt.patient_first_name} {appt.patient_last_name}
                        </span>
                        {contact && (
                          <span className="max-w-[42%] shrink-0 truncate text-xs text-ink-muted" title={contact}>
                            {contact}
                          </span>
                        )}
                        <span className="shrink-0 text-xs tabular-nums text-ink-soft">
                          {formatDate(appt.start_datetime, { day: 'numeric', month: 'short' })} · {formatTime(appt.start_datetime)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {user?.role === 'admin' && (
        <div className="rounded-lg border border-line bg-surface">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="section-title">Carga de trabajo del equipo</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Actividad del mes actual y pacientes que requieren seguimiento.
            </p>
          </div>
          <div className="px-6 py-4">
            <WorkloadPanel />
          </div>
        </div>
      )}

      <ReminderModal
        isOpen={isReminderModalOpen}
        onClose={() => setIsReminderModalOpen(false)}
        onSaved={(message) => {
          setToastMessage(message);
          notifyRemindersChanged();
        }}
        defaultRecipientId={user?.id ?? null}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg sm:inset-x-auto sm:bottom-6 sm:right-6"
        >
          <span className="text-sm">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Cerrar notificación"
            className="rounded p-0.5 text-[#C9C2B8] transition-colors hover:bg-[#3A352F] hover:text-[#F7F4EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB59C]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
