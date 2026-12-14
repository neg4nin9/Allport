import { useState, useEffect, type FormEvent } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  AlertCircle,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Palette,
  FileText,
  Repeat,
} from 'lucide-react';
import { ApiError } from '../../services/api';
import { appointmentService } from '../../services/appointment.service';
import { patientService } from '../../services/patient.service';
import type { Patient } from '../../types/patient';
import type {
  Appointment,
  AppointmentScope,
  AppointmentStatus,
  CreateAppointmentInput,
  CreateSeriesInput,
  SeriesConflict,
  SeriesFrequency,
  UpdateAppointmentInput,
} from '../../types/appointment';
import {
  APPOINTMENT_STATUS_CONFIG,
  APPOINTMENT_COLOR_PRESETS,
} from '../../types/appointment';

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (appointment: Appointment) => void;
  onDeleted?: (appointmentId: number) => void;
  onSeriesChanged?: () => void;
  appointmentToEdit?: Appointment | null;
  initialDate?: string | null;
  initialTime?: string | null;
  initialPatientId?: number | null;
}

type RecurrenceOption = 'none' | SeriesFrequency;
type SeriesEndMode = 'max_occurrences' | 'until_date';

const RECURRENCE_OPTIONS: Array<{ value: RecurrenceOption; label: string }> = [
  { value: 'none', label: 'No se repite' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

const EDIT_SCOPE_OPTIONS: Array<{ value: AppointmentScope; label: string; description: string }> = [
  {
    value: 'single',
    label: 'Solo esta cita',
    description: 'Aplica los cambios únicamente a esta sesión (se marcará como excepción).',
  },
  {
    value: 'following',
    label: 'Esta y las siguientes',
    description: 'Actualiza esta sesión y reprograma las ocurrencias futuras pendientes o confirmadas.',
  },
  {
    value: 'series',
    label: 'Toda la serie',
    description: 'Actualiza título, color y notas en toda la serie (conserva completadas y excepciones).',
  },
];

const DELETE_SCOPE_OPTIONS: Array<{ value: AppointmentScope; label: string; description: string }> = [
  {
    value: 'single',
    label: 'Solo esta cita',
    description: 'Elimina únicamente esta sesión.',
  },
  {
    value: 'following',
    label: 'Esta y las siguientes',
    description: 'Elimina esta sesión y las ocurrencias futuras no completadas.',
  },
  {
    value: 'series',
    label: 'Toda la serie',
    description: 'Elimina todas las citas no completadas de esta serie.',
  },
];

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; accent: string }
> = {
  pending: {
    bg: 'bg-warning-tint',
    border: 'border-warning-border',
    text: 'text-warning-text',
    accent: 'border-l-[#C9A84C]',
  },
  confirmed: {
    bg: 'bg-success-tint',
    border: 'border-success-border',
    text: 'text-brand-text',
    accent: 'border-l-[#3F5E4D]',
  },
  completed: {
    bg: 'bg-surface-elevated',
    border: 'border-line-emphasis',
    text: 'text-ink-soft',
    accent: 'border-l-ink-ghost',
  },
  cancelled: {
    bg: 'bg-danger-tint',
    border: 'border-danger-border',
    text: 'text-danger-text',
    accent: 'border-l-[#8E3B33]',
  },
  no_show: {
    bg: 'bg-surface-raised',
    border: 'border-line-emphasis',
    text: 'text-ink-muted',
    accent: 'border-l-line-emphasis',
  },
};

const TITLE_SUGGESTIONS = [
  'Entrevista inicial',
  'Evaluación psicológica',
  'Sesión de seguimiento',
  'Sesión de orientación',
  'Sesión de contención',
  'Sesión de cierre',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatDateToInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatTimeToInput(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatConflictLabel(conflict: SeriesConflict): string {
  const [y, m, d] = conflict.date.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  const dateLabel = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString('es-MX', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : conflict.date;
  const start = new Date(conflict.start_datetime);
  const end = new Date(conflict.end_datetime);
  const timeRange =
    !isNaN(start.getTime()) && !isNaN(end.getTime())
      ? `${formatTimeToInput(start)}–${formatTimeToInput(end)}`
      : '';
  return timeRange ? `${dateLabel} · ${timeRange}` : dateLabel;
}

export default function AppointmentModal({
  isOpen,
  onClose,
  onSaved,
  onDeleted,
  onSeriesChanged,
  appointmentToEdit,
  initialDate,
  initialTime,
  initialPatientId,
}: AppointmentModalProps) {
  const isEditing = Boolean(appointmentToEdit);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');

  const [patientId, setPatientId] = useState<number | ''>('');
  const [title, setTitle] = useState('Sesión de Psicoterapia');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('11:00');
  const [status, setStatus] = useState<AppointmentStatus>('confirmed');
  const [typeColor, setTypeColor] = useState('#3B82F6');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Recurrence state (creation)
  const [recurrence, setRecurrence] = useState<RecurrenceOption>('none');
  const [endMode, setEndMode] = useState<SeriesEndMode>('max_occurrences');
  const [untilDate, setUntilDate] = useState('');
  const [maxOccurrences, setMaxOccurrences] = useState<number>(8);
  const [seriesConflicts, setSeriesConflicts] = useState<SeriesConflict[]>([]);

  // Scope confirmation state (edit / delete of series occurrence)
  const [showEditScopeModal, setShowEditScopeModal] = useState(false);
  const [editScope, setEditScope] = useState<AppointmentScope>('single');
  const [deleteScope, setDeleteScope] = useState<AppointmentScope>('single');

  // Load patients list
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingPatients(true);

    patientService
      .getAll({ limit: 200 })
      .catch((err) => {
        console.warn('patientService.getAll({ limit: 200 }) failed, retrying without limit:', String(err?.message ?? err).replace(/[\r\n\t\x00-\x1F\x7F[\]]/g, ' '));
        return patientService.getAll();
      })
      .then((data: Patient[] | { data?: Patient[] }) => {
        if (!isMounted) return;
        const patientList = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : [];
        setPatients(patientList);
      })
      .catch((err) => {
        console.error('Error loading patients for calendar modal:', String(err?.message ?? err).replace(/[\r\n\t\x00-\x1F\x7F[\]]/g, ' '));
        if (isMounted) setPatients([]);
      })
      .finally(() => {
        if (isMounted) setLoadingPatients(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Sync form when opening / changing edit target
  useEffect(() => {
    if (!isOpen) {
      setShowDeleteConfirm(false);
      setShowEditScopeModal(false);
      setSeriesConflicts([]);
      setError(null);
      return;
    }

    if (appointmentToEdit) {
      setPatientId(appointmentToEdit.patient_id);
      setTitle(appointmentToEdit.title || 'Sesión de Psicoterapia');
      setStatus(appointmentToEdit.status || 'confirmed');
      setTypeColor(appointmentToEdit.type_color || '#3B82F6');
      setNotes(appointmentToEdit.notes || '');

      const start = new Date(appointmentToEdit.start_datetime);
      const end = new Date(appointmentToEdit.end_datetime);

      if (!isNaN(start.getTime())) {
        setStartDate(formatDateToInput(start));
        setStartTime(formatTimeToInput(start));
      }
      if (!isNaN(end.getTime())) {
        setEndDate(formatDateToInput(end));
        setEndTime(formatTimeToInput(end));
      }
    } else {
      // New appointment setup
      const baseDate = initialDate ? new Date(initialDate) : new Date();
      const defaultDateStr = formatDateToInput(baseDate);

      setPatientId(initialPatientId || '');
      setTitle('Sesión de Psicoterapia');
      setStartDate(defaultDateStr);
      setEndDate(defaultDateStr);

      if (initialTime) {
        setStartTime(initialTime);
        const [h, m] = initialTime.split(':').map(Number);
        const endHour = (h + 1) % 24;
        setEndTime(`${pad2(endHour)}:${pad2(m || 0)}`);
      } else {
        setStartTime('10:00');
        setEndTime('11:00');
      }

      setStatus('confirmed');
      setTypeColor('#3B82F6');
      setNotes('');
    }

    setRecurrence('none');
    setEndMode('max_occurrences');
    setUntilDate('');
    setMaxOccurrences(8);
    setSeriesConflicts([]);
    setShowEditScopeModal(false);
    setEditScope('single');
    setDeleteScope('single');
    setShowDeleteConfirm(false);
    setError(null);
  }, [isOpen, appointmentToEdit, initialDate, initialTime, initialPatientId]);

  if (!isOpen) return null;

  // Handle start time change - auto bump end time by 50-60 mins
  const handleStartTimeChange = (newStartTime: string) => {
    setStartTime(newStartTime);
    setSeriesConflicts([]);
    if (newStartTime && (!endTime || startDate === endDate)) {
      const [h, m] = newStartTime.split(':').map(Number);
      if (!isNaN(h)) {
        const nextH = (h + 1) % 24;
        setEndTime(`${pad2(nextH)}:${pad2(m || 0)}`);
      }
    }
  };

  const handleStartDateChange = (newStartDate: string) => {
    setStartDate(newStartDate);
    setSeriesConflicts([]);
    if (!endDate || endDate < newStartDate) {
      setEndDate(newStartDate);
    }
    if (untilDate && untilDate < newStartDate) {
      setUntilDate(newStartDate);
    }
  };

  const validateBaseFields = (): { startIso: string; endIso: string; durationMinutes: number } | null => {
    if (!patientId) {
      setError('Por favor selecciona un paciente');
      return null;
    }

    if (!title.trim()) {
      setError('El título o motivo de la cita es obligatorio');
      return null;
    }

    if (!startDate || !startTime || !endDate || !endTime) {
      setError('Debes especificar fecha y hora de inicio y fin');
      return null;
    }

    const startIso = new Date(`${startDate}T${startTime}:00`).toISOString();
    const endIso = new Date(`${endDate}T${endTime}:00`).toISOString();
    const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();

    if (diffMs <= 0) {
      setError('La fecha y hora de fin debe ser posterior a la de inicio');
      return null;
    }

    const durationMinutes = Math.round(diffMs / 60_000);
    return { startIso, endIso, durationMinutes };
  };

  const submitCreateSeries = async (skipConflicts: boolean) => {
    setError(null);
    const validated = validateBaseFields();
    if (!validated) return;

    const { durationMinutes } = validated;
    if (durationMinutes < 5 || durationMinutes > 720) {
      setError('La duración de una cita recurrente debe estar entre 5 minutos y 12 horas');
      return;
    }

    if (endMode === 'until_date') {
      if (!untilDate) {
        setError('Debes seleccionar la fecha límite de la serie');
        return;
      }
      if (untilDate < startDate) {
        setError('La fecha límite debe ser igual o posterior a la fecha de inicio');
        return;
      }
    } else {
      if (!Number.isInteger(maxOccurrences) || maxOccurrences < 1 || maxOccurrences > 52) {
        setError('El número de sesiones debe estar entre 1 y 52');
        return;
      }
    }

    const seriesData: CreateSeriesInput = {
      patient_id: Number(patientId),
      title: title.trim(),
      type_color: typeColor,
      frequency: recurrence as SeriesFrequency,
      interval_count: 1,
      starts_on: startDate,
      local_start_time: startTime,
      duration_minutes: durationMinutes,
      status,
      notes: notes.trim() || null,
      skip_conflicts: skipConflicts,
      ...(endMode === 'until_date'
        ? { until_date: untilDate }
        : { max_occurrences: maxOccurrences }),
    };

    setSaving(true);
    try {
      const result = await appointmentService.createSeries(seriesData);
      setSeriesConflicts([]);
      if (onSeriesChanged) {
        onSeriesChanged();
      } else if (result.appointments[0]) {
        onSaved(result.appointments[0]);
      }
      onClose();
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        const conflicts = (err.details as { conflicts?: SeriesConflict[] } | undefined)?.conflicts;
        setSeriesConflicts(Array.isArray(conflicts) ? conflicts : []);
      }
      setError(err?.message || 'Error al programar la serie de citas');
    } finally {
      setSaving(false);
    }
  };

  const executeUpdate = async (scope?: AppointmentScope) => {
    if (!appointmentToEdit) return;
    setError(null);
    const validated = validateBaseFields();
    if (!validated) return;

    const updateData: UpdateAppointmentInput = {
      patient_id: Number(patientId),
      title: title.trim(),
      start_datetime: validated.startIso,
      end_datetime: validated.endIso,
      status,
      type_color: typeColor,
      notes: notes.trim() || null,
    };

    setSaving(true);
    try {
      const updated = await appointmentService.update(appointmentToEdit.id, updateData, scope);
      setShowEditScopeModal(false);
      setSeriesConflicts([]);
      if ((scope === 'following' || scope === 'series') && onSeriesChanged) {
        onSeriesChanged();
      } else {
        onSaved(updated);
      }
      onClose();
    } catch (err: any) {
      setShowEditScopeModal(false);
      if (err instanceof ApiError && err.status === 409) {
        const conflicts = (err.details as { conflicts?: SeriesConflict[] } | undefined)?.conflicts;
        setSeriesConflicts(Array.isArray(conflicts) ? conflicts : []);
      }
      setError(err?.message || 'Error al guardar la cita');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSeriesConflicts([]);

    const validated = validateBaseFields();
    if (!validated) return;

    if (isEditing && appointmentToEdit) {
      if (appointmentToEdit.series_id) {
        setShowDeleteConfirm(false);
        setShowEditScopeModal(true);
        return;
      }
      await executeUpdate();
      return;
    }

    if (recurrence !== 'none') {
      await submitCreateSeries(false);
      return;
    }

    setSaving(true);
    try {
      const createData: CreateAppointmentInput = {
        patient_id: Number(patientId),
        title: title.trim(),
        start_datetime: validated.startIso,
        end_datetime: validated.endIso,
        status,
        type_color: typeColor,
        notes: notes.trim() || null,
      };

      const created = await appointmentService.create(createData);
      onSaved(created);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al guardar la cita');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!appointmentToEdit) return;
    const scope = appointmentToEdit.series_id ? deleteScope : undefined;
    setDeleting(true);
    try {
      await appointmentService.delete(appointmentToEdit.id, scope);
      if ((scope === 'following' || scope === 'series') && onSeriesChanged) {
        onSeriesChanged();
      } else if (onDeleted) {
        onDeleted(appointmentToEdit.id);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al eliminar la cita');
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleQuickStatusChange = async (newStatus: AppointmentStatus) => {
    setStatus(newStatus);
    if (isEditing && appointmentToEdit) {
      try {
        const updated = await appointmentService.updateStatus(appointmentToEdit.id, newStatus);
        onSaved(updated);
      } catch (err: any) {
        setError(err?.message || 'Error al actualizar estado');
      }
    }
  };

  const filteredPatients = (Array.isArray(patients) ? patients : []).filter((p) => {
    if (!patientSearch.trim()) return true;
    const term = patientSearch.toLowerCase();
    const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
    return fullName.includes(term) || (p.phone && p.phone.includes(term));
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#2C2824]/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-modal-title"
        className="relative w-full max-w-2xl rounded-lg bg-surface border border-line border-t-2 border-t-brand-border overflow-hidden flex flex-col max-h-[90vh] z-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line-soft px-6 py-4 bg-surface-raised">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: typeColor }}
            >
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h3 id="appointment-modal-title" className="font-serif text-lg font-semibold text-ink">
                {isEditing ? 'Modificar Cita' : 'Agendar Nueva Cita'}
              </h3>
              <p className="text-xs text-ink-muted">
                {isEditing ? (
                  <>
                    <span className="font-mono tabular-nums">ID #{appointmentToEdit?.id}</span>
                    {appointmentToEdit?.series_id ? (
                      <>
                        {' · '}
                        <span className="inline-flex items-center gap-1 font-medium text-brand-text">
                          <Repeat className="h-3 w-3" />
                          Serie #{appointmentToEdit.series_id}
                        </span>
                      </>
                    ) : null}
                    {' — Actualiza los detalles de la sesión'}
                  </>
                ) : (
                  'Programa una cita en la agenda de tu consultorio'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-2 text-ink-muted hover:bg-surface-hover hover:text-ink active:bg-surface-chip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div role="alert" className="rounded-lg bg-danger-tint p-3 text-sm text-danger-text border border-danger-border space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>

              {seriesConflicts.length > 0 && (
                <div className="border-t border-danger-border/60 pt-2.5 space-y-2">
                  <p className="text-xs font-semibold text-danger-deep-text">
                    Fechas en conflicto ({seriesConflicts.length}):
                  </p>
                  <ul className="max-h-32 overflow-y-auto space-y-1 text-xs font-mono tabular-nums text-danger-deep-text pl-1">
                    {seriesConflicts.map((c) => (
                      <li key={`${c.occurrence_index}-${c.date}`} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-danger-text flex-shrink-0" />
                        <span>{formatConflictLabel(c)}</span>
                      </li>
                    ))}
                  </ul>
                  {!isEditing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitCreateSeries(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F5E4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                    >
                      Omitir fechas en conflicto y programar el resto
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Patient Selector */}
          <div>
            <label className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              <span className="flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-brand-text" />
                Paciente <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums font-normal text-ink-faint lowercase">
                {patients.length} pacientes registrados
              </span>
            </label>

            {loadingPatients ? (
              <div className="py-2 text-xs text-ink-faint">Cargando pacientes...</div>
            ) : (
              <div className="space-y-2">
                {patients.length > 8 && (
                  <input
                    type="text"
                    placeholder="Filtrar por nombre o teléfono..."
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                )}
                <select
                  value={patientId}
                  onChange={(e) => setPatientId(Number(e.target.value) || '')}
                  required
                  className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                >
                  <option value="">-- Seleccionar Paciente --</option>
                  {filteredPatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name} {p.phone ? `(${p.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Title & Suggestions */}
          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              <FileText className="h-3.5 w-3.5 text-brand-text" />
              Motivo o Título de la Cita <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Sesión de Psicoterapia, Evaluación Inicial..."
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
            />
            {/* Quick chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TITLE_SUGGESTIONS.map((sug) => (
                <button
                  type="button"
                  key={sug}
                  onClick={() => setTitle(sug)}
                  className={`text-[11px] px-2.5 py-0.5 rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                    title === sug
                      ? 'bg-success-tint border-success-border text-brand-text font-semibold'
                      : 'bg-surface border-line text-ink-muted hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
                  }`}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Date & Time Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-line bg-surface-raised p-4">
            {/* Start */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-brand-text" />
                Inicio de la Cita
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-ink-muted mb-0.5">Fecha</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => handleStartDateChange(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-0.5">Hora</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* End */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-ink-ghost" />
                Fin de la Cita
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-ink-muted mb-0.5">Fecha</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setSeriesConflicts([]);
                    }}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-0.5">Hora</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      setSeriesConflicts([]);
                    }}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recurrence Selector (creation only) */}
          {!isEditing && (
            <div className="rounded-lg border border-line bg-surface-raised p-4 space-y-3">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                <Repeat className="h-3.5 w-3.5 text-brand-text" />
                Recurrencia
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RECURRENCE_OPTIONS.map((opt) => {
                  const isSelected = recurrence === opt.value;
                  return (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => {
                        setRecurrence(opt.value);
                        setSeriesConflicts([]);
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                        isSelected
                          ? 'bg-success-tint border-success-border text-brand-text font-semibold ring-2 ring-brand-ring/25'
                          : 'bg-surface border-line text-ink-muted hover:bg-surface-hover hover:border-line-emphasis hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {recurrence !== 'none' && (
                <div className="pt-2 border-t border-line-soft space-y-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    Finalización de la serie
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-center gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                        endMode === 'max_occurrences'
                          ? 'bg-surface border-brand-border ring-1 ring-brand-ring/20'
                          : 'bg-surface border-line hover:border-line-emphasis'
                      }`}
                    >
                      <input
                        type="radio"
                        name="series-end-mode"
                        checked={endMode === 'max_occurrences'}
                        onChange={() => {
                          setEndMode('max_occurrences');
                          setSeriesConflicts([]);
                        }}
                        className="accent-[#3F5E4D]"
                      />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink">N sesiones</span>
                        <input
                          type="number"
                          min={1}
                          max={52}
                          disabled={endMode !== 'max_occurrences'}
                          value={maxOccurrences}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setMaxOccurrences(Number.isNaN(val) ? 1 : val);
                            setSeriesConflicts([]);
                          }}
                          className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                        />
                      </div>
                    </label>

                    <label
                      className={`flex items-center gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                        endMode === 'until_date'
                          ? 'bg-surface border-brand-border ring-1 ring-brand-ring/20'
                          : 'bg-surface border-line hover:border-line-emphasis'
                      }`}
                    >
                      <input
                        type="radio"
                        name="series-end-mode"
                        checked={endMode === 'until_date'}
                        onChange={() => {
                          setEndMode('until_date');
                          setSeriesConflicts([]);
                        }}
                        className="accent-[#3F5E4D]"
                      />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink whitespace-nowrap">Hasta fecha</span>
                        <input
                          type="date"
                          min={startDate || undefined}
                          disabled={endMode !== 'until_date'}
                          value={untilDate}
                          onChange={(e) => {
                            setUntilDate(e.target.value);
                            setSeriesConflicts([]);
                          }}
                          className="w-36 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                        />
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Status Selection with Color Badges */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-2">
              Estado de la Cita
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[]).map((st) => {
                const conf = APPOINTMENT_STATUS_CONFIG[st];
                const clinical = CLINICAL_STATUS_STYLES[st];
                const isSelected = status === st;
                return (
                  <button
                    type="button"
                    key={st}
                    onClick={() => handleQuickStatusChange(st)}
                    className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-l-[3px] ${clinical.accent} transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                      isSelected
                        ? `${clinical.bg} ${clinical.border} ${clinical.text} ring-2 ring-brand-ring/25 font-semibold`
                        : 'bg-surface border-line text-ink-muted hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
                    }`}
                  >
                    <span>{conf.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Type Color Preset Palette */}
          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              <Palette className="h-3.5 w-3.5 text-brand-text" />
              Etiqueta de Color Personalizada
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {APPOINTMENT_COLOR_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.hex}
                  onClick={() => setTypeColor(preset.hex)}
                  className={`h-7 w-7 rounded-full transition-transform flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                    typeColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'scale-110 ring-2 ring-[#2C2824]/25'
                      : 'hover:scale-105 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.name}
                >
                  {typeColor.toLowerCase() === preset.hex.toLowerCase() && (
                    <span className="h-1.5 w-1.5 rounded-full bg-surface" />
                  )}
                </button>
              ))}
              <div className="flex items-center gap-1.5 ml-2 border-l border-line pl-3">
                <input
                  type="color"
                  value={typeColor}
                  onChange={(e) => setTypeColor(e.target.value)}
                  className="h-7 w-7 rounded border border-line-strong cursor-pointer p-0 bg-transparent"
                  title="Elegir color personalizado"
                />
                <span className="text-[11px] text-ink-muted font-mono tabular-nums">{typeColor}</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              Notas u Observaciones (Opcional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas clínicas previas, recordatorio para la sesión, modalidad (presencial / online)..."
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-faint leading-relaxed hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 resize-none transition-colors"
            />
          </div>

          {/* Delete Confirmation Alert if triggered */}
          {showDeleteConfirm && (
            <div className="rounded-lg border border-danger-border bg-danger-tint p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-danger-text flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-serif text-sm font-semibold text-danger-text">
                    {appointmentToEdit?.series_id ? '¿Eliminar cita recurrente?' : '¿Eliminar esta cita?'}
                  </h4>
                  <p className="text-xs text-danger-deep-text mt-1">
                    {appointmentToEdit?.series_id
                      ? 'Esta cita forma parte de una serie. Elige el alcance de la eliminación (las citas completadas se conservan).'
                      : 'Esta acción quitará la cita permanentemente de la agenda. No podrá recuperarse.'}
                  </p>

                  {appointmentToEdit?.series_id && (
                    <div className="mt-3 space-y-1.5">
                      {DELETE_SCOPE_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                            deleteScope === opt.value
                              ? 'bg-surface border-danger-border ring-1 ring-danger-text/30'
                              : 'bg-surface/80 border-danger-border/50 hover:bg-surface'
                          }`}
                        >
                          <input
                            type="radio"
                            name="delete-series-scope"
                            value={opt.value}
                            checked={deleteScope === opt.value}
                            onChange={() => setDeleteScope(opt.value)}
                            className="mt-0.5 accent-[#8E3B33]"
                          />
                          <div>
                            <div className="text-xs font-semibold text-ink">{opt.label}</div>
                            <div className="text-[11px] text-ink-muted">{opt.description}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="px-3 py-1.5 rounded-lg bg-[#8E3B33] text-white text-xs font-semibold hover:bg-[#7A312A] active:bg-[#692923] transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    >
                      {deleting ? 'Eliminando...' : 'Confirmar eliminación'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="px-3 py-1.5 rounded-lg bg-surface border border-danger-border text-danger-text text-xs font-medium hover:bg-danger-tint-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Scope Selector Modal Step for Editing Recurring Appointments */}
        {showEditScopeModal && appointmentToEdit?.series_id && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2C2824]/50 backdrop-blur-[1px] p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-scope-title"
              className="w-full max-w-md rounded-lg border border-line bg-surface p-5 shadow-lg space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success-tint border border-success-border text-brand-text shrink-0">
                  <Repeat className="h-4 w-4" />
                </div>
                <div>
                  <h4 id="edit-scope-title" className="font-serif text-base font-semibold text-ink">
                    Editar cita recurrente
                  </h4>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Esta cita pertenece a una serie. ¿A qué citas deseas aplicar estos cambios?
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {EDIT_SCOPE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                      editScope === opt.value
                        ? 'bg-success-tint/60 border-brand-border ring-1 ring-brand-ring/25'
                        : 'bg-surface-raised border-line hover:border-line-emphasis'
                    }`}
                  >
                    <input
                      type="radio"
                      name="edit-series-scope"
                      value={opt.value}
                      checked={editScope === opt.value}
                      onChange={() => setEditScope(opt.value)}
                      className="mt-0.5 accent-[#3F5E4D]"
                    />
                    <div>
                      <div className="text-xs font-semibold text-ink">{opt.label}</div>
                      <div className="text-[11px] text-ink-muted mt-0.5">{opt.description}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-soft">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowEditScopeModal(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-line-strong bg-surface text-ink-soft text-xs font-medium hover:bg-surface-hover hover:text-ink transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => executeUpdate(editScope)}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#3F5E4D] text-white text-xs font-semibold hover:bg-[#35503F] active:bg-[#2E4739] transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed"
                >
                  {saving ? 'Guardando...' : 'Aplicar cambios'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line-soft px-6 py-4 bg-surface-raised">
          <div>
            {isEditing && !showDeleteConfirm && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center gap-1.5 text-xs font-medium text-danger-text hover:bg-danger-tint active:bg-danger-tint-strong px-2.5 py-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Eliminar cita</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || deleting}
              className="px-4 py-2 rounded-lg border border-line-strong bg-surface text-ink-soft text-sm font-medium hover:bg-surface-hover hover:text-ink active:bg-surface-chip transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || deleting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#3F5E4D] text-white text-sm font-medium hover:bg-[#35503F] active:bg-[#2E4739] transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-raised"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isEditing ? 'Guardar Cambios' : 'Agendar Cita'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
