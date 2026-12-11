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
} from 'lucide-react';
import { appointmentService } from '../../services/appointment.service';
import { patientService } from '../../services/patient.service';
import type { Patient } from '../../types/patient';
import type {
  Appointment,
  AppointmentStatus,
  CreateAppointmentInput,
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
  appointmentToEdit?: Appointment | null;
  initialDate?: string | null;
  initialTime?: string | null;
  initialPatientId?: number | null;
}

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

export default function AppointmentModal({
  isOpen,
  onClose,
  onSaved,
  onDeleted,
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

    setShowDeleteConfirm(false);
    setError(null);
  }, [isOpen, appointmentToEdit, initialDate, initialTime, initialPatientId]);

  if (!isOpen) return null;

  // Handle start time change - auto bump end time by 50-60 mins
  const handleStartTimeChange = (newStartTime: string) => {
    setStartTime(newStartTime);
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
    if (!endDate || endDate < newStartDate) {
      setEndDate(newStartDate);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!patientId) {
      setError('Por favor selecciona un paciente');
      return;
    }

    if (!title.trim()) {
      setError('El título o motivo de la cita es obligatorio');
      return;
    }

    if (!startDate || !startTime || !endDate || !endTime) {
      setError('Debes especificar fecha y hora de inicio y fin');
      return;
    }

    const startIso = new Date(`${startDate}T${startTime}:00`).toISOString();
    const endIso = new Date(`${endDate}T${endTime}:00`).toISOString();

    if (new Date(endIso).getTime() < new Date(startIso).getTime()) {
      setError('La fecha y hora de fin debe ser posterior a la de inicio');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && appointmentToEdit) {
        const updateData: UpdateAppointmentInput = {
          patient_id: Number(patientId),
          title: title.trim(),
          start_datetime: startIso,
          end_datetime: endIso,
          status,
          type_color: typeColor,
          notes: notes.trim() || null,
        };

        const updated = await appointmentService.update(appointmentToEdit.id, updateData);
        onSaved(updated);
        onClose();
      } else {
        const createData: CreateAppointmentInput = {
          patient_id: Number(patientId),
          title: title.trim(),
          start_datetime: startIso,
          end_datetime: endIso,
          status,
          type_color: typeColor,
          notes: notes.trim() || null,
        };

        const created = await appointmentService.create(createData);
        onSaved(created);
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Error al guardar la cita');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!appointmentToEdit) return;
    setDeleting(true);
    try {
      await appointmentService.delete(appointmentToEdit.id);
      if (onDeleted) {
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
                    <span className="font-mono tabular-nums">ID #{appointmentToEdit?.id}</span> — Actualiza los detalles de la sesión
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
            <div role="alert" className="flex items-center gap-2 rounded-lg bg-danger-tint p-3 text-sm text-danger-text border border-danger-border">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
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
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-0.5">Hora</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>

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
                  <h4 className="font-serif text-sm font-semibold text-danger-text">¿Eliminar esta cita?</h4>
                  <p className="text-xs text-danger-deep-text mt-1">
                    Esta acción quitará la cita permanentemente de la agenda. No podrá recuperarse.
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="px-3 py-1.5 rounded-lg bg-[#8E3B33] text-white text-xs font-semibold hover:bg-[#7A312A] active:bg-[#692923] transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    >
                      {deleting ? 'Eliminando...' : 'Sí, eliminar cita'}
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
