import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDotsIcon as CalendarDots, UserPlusIcon as UserPlus, CalendarPlusIcon as CalendarPlus, BellSimpleIcon as BellSimple, WarningCircleIcon as WarningCircle, ArrowRightIcon as ArrowRight, ClockCountdownIcon as ClockCountdown } from '@phosphor-icons/react';
import { useAuth } from '../contexts/AuthContext';
import {
  dashboardService,
  type TodayAppointment,
} from '../services/dashboard.service';
import NotificationModal from '../components/notifications/NotificationModal';
import { notifyNotificationsChanged } from '../hooks/useNotifications';
import { usePageMeta } from '../hooks/usePageMeta';
import { LoadingStatus } from '../components/ui/Loading';
import WorkloadPanel from '../components/dashboard/WorkloadPanel';
import { formatDate, formatTime } from '../utils/dateFormat';
import EmptyState from '../components/EmptyState';
import { appointmentService } from '../services/appointment.service';
import type { Appointment, AppointmentStatus } from '../types/appointment';
import AppointmentStatusBadge from '../components/calendar/AppointmentStatusBadge';
import Toast from '../components/ui/Toast';
import { usePresence } from '../hooks/usePresence';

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
      className="group -mx-3 flex items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors duration-150 hover:border-line-soft hover:bg-surface-raised focus-visible:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40 active:bg-surface-muted"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-text transition-colors duration-150 group-hover:bg-brand-text/10 group-hover:text-brand-deep-text">
        <Icon className="h-4 w-4" weight="regular" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink transition-colors duration-150 group-hover:text-brand-deep-text">
          {label}
        </p>
        <p className="truncate text-xs text-ink-muted">{description}</p>
      </div>
      <ArrowRight
        className="h-4 w-4 shrink-0 text-ink-ghost transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-brand-text group-focus-visible:translate-x-0.5 group-focus-visible:text-brand-text"
        weight="regular"
      />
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
      className="group -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors duration-150 hover:border-line-soft hover:bg-surface-raised focus-visible:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40 active:bg-surface-muted"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-text transition-colors duration-150 group-hover:bg-brand-text/10 group-hover:text-brand-deep-text">
        <Icon className="h-4 w-4" weight="regular" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink transition-colors duration-150 group-hover:text-brand-deep-text">
          {label}
        </p>
        <p className="truncate text-xs text-ink-muted">{description}</p>
      </div>
      <ArrowRight
        className="h-4 w-4 shrink-0 text-ink-ghost transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-brand-text group-focus-visible:translate-x-0.5 group-focus-visible:text-brand-text"
        weight="regular"
      />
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
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showOverduePending, setShowOverduePending] = useState(false);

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
      <LoadingStatus
        label="Cargando tu agenda…"
        spinnerSize="lg"
        className="fade-enter h-[60vh]"
      />
    );
  }

  if (error) {
    return (
      <div className="error-enter flex h-[60vh] flex-col items-center justify-center gap-3 rounded-lg border border-danger-border bg-surface p-6">
        <WarningCircle className="h-9 w-9 text-danger-text" weight="regular" />
        <p className="text-sm text-ink-soft">{error}</p>
      </div>
    );
  }

  return (
    <div className="md:space-y-6 space-y-3">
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
              icon={CalendarDots}
              title="Hoy no tienes citas programadas"
              description="La agenda está libre. Revisa el calendario o programa la próxima cita."
              className="m-5 min-h-56 border-0 bg-transparent sm:m-6"
              action={
                <Link
                  to="/calendario"
                  className="primary-action"
                >
                  Programar cita
                  <ArrowRight className="h-4 w-4" weight="regular" />
                </Link>
              }
            />
          ) : (
            <ul className="stagger-list divide-y divide-line-soft">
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
                    <div className="pointer-events-none relative flex items-center gap-2.5 px-4 py-2.5 sm:gap-3 sm:px-5 sm:py-3">
                      <div
                        className="h-6 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: appt.type_color || '#3F5E4D' }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {appt.patient_name}
                        </p>
                        <p className="hidden truncate text-xs text-ink-muted sm:block">
                          {appt.title}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <span className="whitespace-nowrap font-mono text-xs font-medium text-ink-soft tabular-nums">
                          {startTime} – {endTime}
                        </span>
                        <AppointmentStatusBadge
                          status={appt.status as AppointmentStatus}
                          onChange={(nextStatus) => handleStatusChange(appt.id, nextStatus)}
                          className="pointer-events-auto z-10"
                        />
                        <ArrowRight className="hidden h-4 w-4 text-ink-ghost sm:block" weight="regular" />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-3.5">
          <h2 className="section-title">Accesos rápidos</h2>
          <div className="space-y-1">
            <QuickLink
              to="/pacientes"
              label="Nuevo paciente"
              description="Crear expediente"
              icon={UserPlus}
            />
            <QuickLink
              to="/calendario"
              label="Agendar cita"
              description="Abrir agenda"
              icon={CalendarPlus}
            />
            <QuickAction
              label="Nueva notificación"
              description="Para ti o alguien del equipo"
              icon={BellSimple}
              onClick={() => setIsNotificationModalOpen(true)}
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
                  <ClockCountdown className="h-3.5 w-3.5" weight="regular" />
                  <span className="tabular-nums">{overduePendingAppts.length}</span>
                </button>
              </div>
            </div>
            <div className="relative">
              {[upcomingPendingAppts, overduePendingAppts].map((appointments, index) => {
                const active = showOverduePending === (index === 1);
                return (
                  <PendingAppointments
                    key={index}
                    appointments={appointments}
                    active={active}
                    overdue={index === 1}
                  />
                );
              })}
            </div>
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

      <NotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        onSaved={(message) => {
          setToastMessage(message);
          notifyNotificationsChanged();
        }}
        defaultRecipientId={user?.id ?? null}
      />

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  );
}

function PendingAppointments({
  appointments,
  active,
  overdue,
}: {
  appointments: Appointment[];
  active: boolean;
  overdue: boolean;
}) {
  const { mounted, exiting } = usePresence(active);

  if (!mounted) return null;

  return (
    <div
      aria-hidden={!active}
      className={`transition-opacity duration-150 motion-reduce:transition-none ${
        exiting ? 'pointer-events-none absolute inset-x-0 top-0 opacity-0' : ''
      }`}
    >
      {appointments.length === 0 ? (
        <p className="px-4 py-4 text-xs text-ink-muted">
          {overdue
            ? 'No hay citas pendientes con la hora ya pasada.'
            : 'No hay citas pendientes de confirmación.'}
        </p>
      ) : (
        <ul className="stagger-list divide-y divide-line-soft">
          {appointments.map((appt) => {
            const contact = appt.patient_phone || appt.patient_email;
            return (
              <li key={appt.id}>
                <Link
                  to={`/pacientes/${appt.patient_id}?tab=citas`}
                  tabIndex={active ? undefined : -1}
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
    </div>
  );
}
