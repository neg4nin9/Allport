import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  UserPlus,
  CalendarPlus,
  BellPlus,
  Loader2,
  AlertCircle,
  X,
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

/* ------------------------------------------------------------------ */
/*  Quick Link Card                                                    */
/* ------------------------------------------------------------------ */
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
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-raised text-brand-text transition-colors group-hover:border-brand-border/30 group-hover:bg-success-tint">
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

/* ------------------------------------------------------------------ */
/*  Quick Action Card (button)                                         */
/* ------------------------------------------------------------------ */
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
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-raised text-brand-text transition-colors group-hover:border-brand-border/30 group-hover:bg-success-tint">
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink group-hover:text-brand-deep-text">{label}</p>
        <p className="truncate text-xs text-ink-muted">{description}</p>
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Status Badge                                                       */
/* ------------------------------------------------------------------ */
function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    confirmed: 'border-success-border bg-success-tint text-brand-deeper-text',
    pending: 'border-warning-border bg-warning-tint text-warning-accent-text',
    cancelled: 'border-danger-border bg-danger-tint text-danger-text',
    completed: 'border-info-border bg-info-tint text-info-text',
  };

  const labels: Record<string, string> = {
    confirmed: 'Confirmada',
    pending: 'Pendiente',
    cancelled: 'Cancelada',
    completed: 'Completada',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
        styles[status] || 'border-line bg-surface-muted text-ink-soft'
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Dashboard Page                                                     */
/* ------------------------------------------------------------------ */
export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  usePageMeta(
    'Dashboard',
    'Resumen de la actividad clínica del día, citas próximas y accesos rápidos de Allport.'
  );
  const [todayAppts, setTodayAppts] = useState<TodayAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboard() {
      try {
        const apptsData = await dashboardService.getTodayAppointments();
        if (!cancelled) {
          setTodayAppts(apptsData.appointments);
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

  /* Greeting based on time of day */
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';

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
      {/* Header */}
      <div className="border-b border-line pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {greeting}, {user?.full_name?.split(' ')[0]}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Resumen de tu actividad clínica de hoy,{' '}
          {new Date().toLocaleDateString('es-MX', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
          .
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's appointments */}
        <div className="lg:col-span-2 rounded-lg border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="text-base font-semibold tracking-tight text-ink">
              Citas de Hoy
            </h2>
            <Link
              to="/calendario"
              className="rounded text-sm font-medium text-brand-text transition-colors hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              Ver calendario →
            </Link>
          </div>

          {todayAppts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-ink-ghost">
              <CalendarDays className="mb-2 h-9 w-9" strokeWidth={1.5} />
              <p className="text-sm">No hay citas programadas para hoy.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line-soft">
              {todayAppts.map((appt) => {
                const startTime = new Date(appt.start_datetime).toLocaleTimeString('es-MX', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const endTime = new Date(appt.end_datetime).toLocaleTimeString('es-MX', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <li
                    key={appt.id}
                    onClick={() => {
                      const d = new Date(appt.start_datetime);
                      const pad = (n: number) => n < 10 ? `0${n}` : `${n}`;
                      const dateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
                      navigate(`/calendario?view=day&date=${dateStr}&appt=${appt.id}`);
                    }}
                    className="flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-surface-raised cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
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
                    <div className="flex shrink-0 items-center gap-4">
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {startTime} – {endTime}
                      </span>
                      <StatusBadge status={appt.status} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Quick links */}
        <div className="space-y-3.5">
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Accesos Rápidos
          </h2>
          <div className="space-y-3">
            <QuickLink
              to="/pacientes"
              label="Nuevo Paciente"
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
        </div>
      </div>

      {user?.role === 'admin' && (
        <div className="rounded-lg border border-line bg-surface">
          <div className="border-b border-line px-6 py-4">
            <h2 className="text-base font-semibold tracking-tight text-ink">Carga de trabajo del equipo</h2>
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
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg"
        >
          <div className="h-1.5 w-1.5 rounded-full bg-[#8FB59C]" />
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
