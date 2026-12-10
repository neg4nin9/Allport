import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  CalendarCheck,
  RefreshCw,
  Users,
} from 'lucide-react';
import { appointmentService } from '../../services/appointment.service';
import { userService } from '../../services/user.service';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { CalendarView, type CalendarViewMode } from '../../components/calendar';
import AppointmentModal from '../../components/calendar/AppointmentModal';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useAuth } from '../../contexts/AuthContext';

const THERAPIST_COLORS = [
  '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B',
  '#EC4899', '#06B6D4', '#6366F1', '#EF4444',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export default function CalendarPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [searchParams] = useSearchParams();
  usePageMeta(
    'Calendario y agenda',
    'Organiza consultas, visualiza estados clínicos por colores y administra horarios de terapia.'
  );
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const d = searchParams.get('date');
    return d ? new Date(d + 'T12:00:00') : new Date();
  });
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() => {
    const v = searchParams.get('view');
    return (v === 'day' || v === 'week' || v === 'month') ? v : 'month';
  });
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [therapistFilter, setTherapistFilter] = useState<number | 'all'>('all');
  const [therapists, setTherapists] = useState<Array<{ id: number; full_name: string }>>([]);

  useEffect(() => {
    if (!isAdmin) return;
    userService.getAll()
      .then((users) => setTherapists(users.filter((u) => u.role === 'therapist')))
      .catch(() => {});
  }, [isAdmin]);

  const therapistColorMap = useMemo(() => {
    const map: Record<number, string> = {};
    therapists.forEach((t, i) => { map[t.id] = THERAPIST_COLORS[i % THERAPIST_COLORS.length]; });
    return map;
  }, [therapists]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [initialSlotDate, setInitialSlotDate] = useState<string | null>(null);
  const [initialSlotTime, setInitialSlotTime] = useState<string | null>(null);

  // Scroll to appointment from dashboard link
  useEffect(() => {
    const apptId = searchParams.get('appt');
    if (!apptId) return;
    const tryScroll = (attempts = 0) => {
      const el = document.getElementById(`appt-${apptId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-brand-ring', 'ring-offset-2');
        setTimeout(() => el.classList.remove('ring-2', 'ring-brand-ring', 'ring-offset-2'), 2500);
      } else if (attempts < 10) {
        setTimeout(() => tryScroll(attempts + 1), 300);
      }
    };
    setTimeout(() => tryScroll(), 400);
  }, [searchParams]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Calculate date range for current view
  const fetchRange = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    if (viewMode === 'month') {
      // Fetch entire month plus padding days
      const start = new Date(year, month - 1, 20);
      const end = new Date(year, month + 2, 10);
      return {
        startDate: formatDateStr(start),
        endDate: formatDateStr(end),
      };
    } else if (viewMode === 'week') {
      const d = new Date(currentDate);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      const start = new Date(d.setDate(diff));
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      return {
        startDate: formatDateStr(start),
        endDate: formatDateStr(end),
      };
    } else {
      // Day view
      return {
        startDate: formatDateStr(currentDate),
        endDate: formatDateStr(currentDate),
      };
    }
  }, [currentDate, viewMode]);

  const appointmentsForView = useMemo(() => {
    let list = appointments;
    if (isAdmin && Object.keys(therapistColorMap).length > 0) {
      list = list.map((a) => ({ ...a, type_color: therapistColorMap[a.therapist_id] ?? a.type_color }));
    }
    if (isAdmin && therapistFilter !== 'all') {
      list = list.filter((a) => a.therapist_id === therapistFilter);
    }
    return list;
  }, [appointments, isAdmin, therapistColorMap, therapistFilter]);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await appointmentService.getAll({
        startDate: fetchRange.startDate,
        endDate: fetchRange.endDate,
        limit: 500,
      });
      setAppointments(data);
    } catch (err: any) {
      console.error('Error fetching calendar appointments:', err);
      setError('No se pudieron cargar las citas. Por favor intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }, [fetchRange]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  // Handlers for modal interactions
  const handleOpenCreateModal = (dateStr?: string, timeStr?: string) => {
    setSelectedAppointment(null);
    setInitialSlotDate(dateStr || formatDateStr(currentDate));
    setInitialSlotTime(timeStr || '10:00');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setInitialSlotDate(null);
    setInitialSlotTime(null);
    setIsModalOpen(true);
  };

  const handleAppointmentSaved = (saved: Appointment) => {
    setAppointments((prev) => {
      const index = prev.findIndex((a) => a.id === saved.id);
      if (index >= 0) {
        const next = [...prev];
        next[index] = saved;
        return next;
      }
      return [saved, ...prev];
    });
    showToast(
      selectedAppointment ? 'Cita actualizada correctamente' : 'Nueva cita agendada exitosamente'
    );
    loadAppointments();
  };

  const handleAppointmentDeleted = (deletedId: number) => {
    setAppointments((prev) => prev.filter((a) => a.id !== deletedId));
    showToast('Cita eliminada de la agenda');
  };

  const handleQuickStatusUpdate = async (id: number, status: AppointmentStatus) => {
    try {
      const updated = await appointmentService.updateStatus(id, status);
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: updated.status } : a)));
      showToast(`Estado actualizado a: ${status}`);
    } catch (err: any) {
      setError(err?.message || 'Error al actualizar el estado de la cita');
    }
  };

  // Stats computation
  const todayKey = formatDateStr(new Date());
  const todayCount = appointments.filter((a) => formatDateStr(new Date(a.start_datetime)) === todayKey).length;
  const confirmedCount = appointments.filter((a) => a.status === 'confirmed').length;
  const pendingCount = appointments.filter((a) => a.status === 'pending').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-lg bg-[#2C2824] text-[#FDFCFA] border border-brand-border/40 px-4 py-3 text-sm animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="h-4 w-4 text-[#C9D9CB] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Calendario y Agenda
            </h1>
            <span className="rounded border border-success-border bg-success-tint px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] font-semibold text-brand-text">
              En Vivo
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            Organiza consultas, visualiza estados clínicos por colores y administra horarios de terapia.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isAdmin && therapists.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="therapist-filter" className="text-sm text-ink-muted">Terapeuta:</label>
              <select
                id="therapist-filter"
                value={therapistFilter === 'all' ? 'all' : String(therapistFilter)}
                onChange={(e) => setTherapistFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-ring/30"
              >
                <option value="all">Todos</option>
                {therapists.map((t) => (
                  <option key={t.id} value={t.id}>{t.full_name}</option>
                ))}
              </select>
              {therapistFilter !== 'all' && (
                <span
                  className="inline-block h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: therapistColorMap[therapistFilter as number] }}
                />
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => loadAppointments()}
            disabled={loading}
            title="Refrescar agenda"
            className="flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-surface-raised hover:border-line-emphasis active:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreateModal()}
            className="flex items-center gap-2 rounded-lg bg-[#3F5E4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva Cita</span>
          </button>
        </div>
      </div>

      {/* Stats Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-line bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Citas para Hoy</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-ink">{todayCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted border border-line text-brand-text">
            <CalendarCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-lg border border-success-border bg-success-tint p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-text">Confirmadas</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-brand-deep-text">{confirmedCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface border border-success-border text-brand-text">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-lg border border-warning-border bg-warning-tint p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-warning-text">Pendientes</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-warning-text">{pendingCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface border border-warning-border text-warning-text">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-lg border border-line-emphasis bg-surface-elevated p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">Completadas</p>
            <p className="mt-1 text-2xl font-mono tabular-nums font-bold text-ink">{completedCount}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface border border-line-emphasis text-ink-soft">
            <Users className="h-5 w-5" />
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg bg-danger-tint p-4 text-sm text-danger-text border border-danger-border">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Interactive Calendar View */}
      <CalendarView
        appointments={appointmentsForView}
        currentDate={currentDate}
        onDateChange={setCurrentDate}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onSelectAppointment={handleOpenEditModal}
        onCreateAppointment={handleOpenCreateModal}
        onUpdateStatus={handleQuickStatusUpdate}
        loading={loading}
      />

      {/* Interactive Appointment Modal */}
      <AppointmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={handleAppointmentSaved}
        onDeleted={handleAppointmentDeleted}
        appointmentToEdit={selectedAppointment}
        initialDate={initialSlotDate}
        initialTime={initialSlotTime}
        existingAppointments={appointments}
        currentUserRole={user?.role}
        currentUserId={user?.id}
      />
    </div>
  );
}
