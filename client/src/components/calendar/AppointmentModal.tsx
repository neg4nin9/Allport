import { useState, useEffect, useMemo, useRef, type FormEvent } from 'react';
import {
  X,
  Calendar,
  Clock,
  AlertCircle,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Palette,
  FileText,
  Search,
  MapPin,
  Video,
  ArrowRight,
} from 'lucide-react';
import { appointmentService } from '../../services/appointment.service';
import { patientService } from '../../services/patient.service';
import { useModalFocus } from '../../hooks/useModalFocus';
import type { Patient } from '../../types/patient';
import type { UserRole } from '../../types/auth';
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
  /** Citas ya cargadas en la agenda, usadas para anticipar solapamientos. */
  existingAppointments?: Appointment[];
  currentUserRole?: UserRole;
  currentUserId?: number;
}

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; dot: string }
> = {
  pending: {
    bg: 'bg-warning-tint',
    border: 'border-warning-border',
    text: 'text-warning-text',
    dot: 'bg-[#C9A84C]',
  },
  confirmed: {
    bg: 'bg-success-tint',
    border: 'border-success-border',
    text: 'text-brand-text',
    dot: 'bg-[#3F5E4D]',
  },
  completed: {
    bg: 'bg-surface-elevated',
    border: 'border-line-emphasis',
    text: 'text-ink-soft',
    dot: 'bg-ink-ghost',
  },
  cancelled: {
    bg: 'bg-danger-tint',
    border: 'border-danger-border',
    text: 'text-danger-text',
    dot: 'bg-[#8E3B33]',
  },
  no_show: {
    bg: 'bg-surface-raised',
    border: 'border-line-emphasis',
    text: 'text-ink-muted',
    dot: 'bg-line-emphasis',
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

/** Horario de atención conocido por la agenda. */
const OPEN_MINUTES = 8 * 60;
const CLOSE_MINUTES = 20 * 60;
const SLOT_STEP_MINUTES = 30;
const DEFAULT_DURATION_MINUTES = 60;
const DURATION_OPTIONS = [30, 45, 60, 90];
const ACTIVE_STATUSES: readonly AppointmentStatus[] = ['pending', 'confirmed', 'completed'];

type Modality = 'presencial' | 'online' | 'otra';

const MODALITY_OPTIONS: Array<{ value: Modality; label: string; icon: typeof MapPin }> = [
  { value: 'presencial', label: 'Presencial', icon: MapPin },
  { value: 'online', label: 'En línea', icon: Video },
  { value: 'otra', label: 'Otra', icon: FileText },
];

const MODALITY_LABELS: Record<Modality, string> = {
  presencial: 'Presencial',
  online: 'En línea',
  otra: 'Otra',
};

type FieldName = 'patientId' | 'title' | 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'notes';
type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_IDS: Record<FieldName, string> = {
  patientId: 'appointment-patient',
  title: 'appointment-title',
  startDate: 'appointment-start-date',
  startTime: 'appointment-start-time',
  endDate: 'appointment-end-date',
  endTime: 'appointment-end-time',
  notes: 'appointment-notes',
};

const FIELD_ORDER: FieldName[] = [
  'patientId',
  'title',
  'startDate',
  'startTime',
  'endDate',
  'endTime',
  'notes',
];

const SERVER_FIELD_ALIASES: Record<string, FieldName> = {
  patient_id: 'patientId',
  title: 'title',
  start_datetime: 'startTime',
  end_datetime: 'endTime',
  notes: 'notes',
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatDateToInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatTimeToInput(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function parseInitialDate(value?: string | null): Date {
  if (!value) return new Date();
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? new Date(value) : parsed;
}

function timeToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return NaN;
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  return `${pad2(Math.floor(minutes / 60) % 24)}:${pad2(minutes % 60)}`;
}

function toDateTimeMs(date: string, time: string): number {
  return new Date(`${date}T${time}:00`).getTime();
}

function addMinutesToDateTime(
  date: string,
  time: string,
  minutes: number,
): { date: string; time: string } {
  const value = new Date(`${date}T${time}:00`);
  if (Number.isNaN(value.getTime())) return { date, time };
  value.setMinutes(value.getMinutes() + minutes);
  return { date: formatDateToInput(value), time: formatTimeToInput(value) };
}

function clampToOpenHours(time: string): string {
  const minutes = timeToMinutes(time);
  if (Number.isNaN(minutes)) return '10:00';
  const min = OPEN_MINUTES;
  const max = CLOSE_MINUTES - DEFAULT_DURATION_MINUTES;
  return minutesToTime(Math.min(Math.max(minutes, min), max));
}

function nextAvailableClockTime(): string {
  const now = new Date();
  const minutes = Math.ceil((now.getHours() * 60 + now.getMinutes()) / SLOT_STEP_MINUTES) * SLOT_STEP_MINUTES;
  return minutesToTime(
    Math.min(Math.max(minutes, OPEN_MINUTES), CLOSE_MINUTES - DEFAULT_DURATION_MINUTES),
  );
}

function formatIsoTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function parseAppointmentNotes(raw: string | null): {
  modality: Modality | '';
  meetingLink: string;
  notes: string;
} {
  if (!raw) return { modality: '', meetingLink: '', notes: '' };

  const lines = raw.split(/\r?\n/);
  let modality: Modality | '' = '';
  let meetingLink = '';
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index += 1;
      continue;
    }
    if (/^modalidad:/i.test(line)) {
      const value = line.replace(/^modalidad:\s*/i, '').trim().toLowerCase();
      if (value.startsWith('presencial')) modality = 'presencial';
      else if (value.startsWith('en l') || value.startsWith('online')) modality = 'online';
      else if (value) modality = 'otra';
      index += 1;
      continue;
    }
    if (modality === 'online' && /^enlace:/i.test(line)) {
      meetingLink = line.replace(/^enlace:\s*/i, '').trim();
      index += 1;
      continue;
    }
    break;
  }

  while (index < lines.length && !lines[index].trim()) index += 1;

  return {
    modality,
    meetingLink,
    notes: lines.slice(index).join('\n').trim(),
  };
}

function composeAppointmentNotes(
  modality: Modality | '',
  meetingLink: string,
  notes: string,
): string | null {
  const parts: string[] = [];
  if (modality) parts.push(`Modalidad: ${MODALITY_LABELS[modality]}`);
  if (modality === 'online' && meetingLink.trim()) parts.push(`Enlace: ${meetingLink.trim()}`);

  const cleanNotes = notes.trim();
  if (parts.length === 0) return cleanNotes || null;
  return cleanNotes ? `${parts.join('\n')}\n\n${cleanNotes}` : parts.join('\n');
}

function mapServerDetails(details: unknown): FieldErrors {
  const mapped: FieldErrors = {};
  if (!Array.isArray(details)) return mapped;

  for (const issue of details) {
    if (!issue || typeof issue !== 'object') continue;
    const { path, message } = issue as { path?: unknown; message?: unknown };
    if (typeof path !== 'string' || typeof message !== 'string') continue;
    const field = SERVER_FIELD_ALIASES[path];
    if (field) mapped[field] = message;
  }

  return mapped;
}

function friendlyError(err: any): string {
  const message = typeof err?.message === 'string' ? err.message : '';
  if (!message || /^HTTP \d+/.test(message)) {
    return 'No se pudo guardar la cita. Revisa los datos y vuelve a intentarlo.';
  }
  return message;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-danger-text">
      <AlertCircle className="mt-0.5 h-3 w-3 flex-shrink-0" strokeWidth={2} />
      <span>{message}</span>
    </p>
  );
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
  existingAppointments = [],
  currentUserRole,
  currentUserId,
}: AppointmentModalProps) {
  const isEditing = Boolean(appointmentToEdit);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [debouncedPatientSearch, setDebouncedPatientSearch] = useState('');

  const [patientId, setPatientId] = useState<number | ''>('');
  const [title, setTitle] = useState('Sesión de Psicoterapia');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('11:00');
  const [status, setStatus] = useState<AppointmentStatus>('confirmed');
  const [typeColor, setTypeColor] = useState('#3B82F6');
  const [modality, setModality] = useState<Modality | ''>('');
  const [meetingLink, setMeetingLink] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const initialSnapshotRef = useRef<string | null>(null);
  const timeTouchedRef = useRef(false);
  const dialogRef = useModalFocus<HTMLDivElement>(isOpen, requestClose, FIELD_IDS.patientId);

  // Load patients list
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingPatients(true);

    patientService
      .getAll({ limit: 200 })
      .catch((err) => {
        console.warn(
          'patientService.getAll({ limit: 200 }) failed, retrying without limit:',
          String(err?.message ?? err).replace(/[\r\n\t\x00-\x1F\x7F[\]]/g, ' '),
        );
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
        console.error(
          'Error loading patients for calendar modal:',
          String(err?.message ?? err).replace(/[\r\n\t\x00-\x1F\x7F[\]]/g, ' '),
        );
        if (isMounted) setPatients([]);
      })
      .finally(() => {
        if (isMounted) setLoadingPatients(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Debounce del filtro de pacientes: evita recalcular en cada tecla.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedPatientSearch(patientSearch), 200);
    return () => window.clearTimeout(timer);
  }, [patientSearch]);

  function resolveTherapistId(patientIdValue: number | ''): number | null {
    if (isEditing && appointmentToEdit?.therapist_id != null) {
      return appointmentToEdit.therapist_id;
    }
    if (currentUserRole === 'therapist' && currentUserId != null) {
      return currentUserId;
    }
    // Para admin y asistentes el backend asigna la cita al responsable del
    // paciente (o al tutor, en el caso del asistente). Se usa ese terapeuta
    // para anticipar conflictos de forma fiable.
    if (patientIdValue !== '') {
      const patient = patients.find((item) => item.id === patientIdValue);
      if (patient?.therapist_id != null) return patient.therapist_id;
    }
    return null;
  }

  function findConflictFor(
    therapistId: number | null,
    startDateValue: string,
    startTimeValue: string,
    endDateValue: string,
    endTimeValue: string,
    excludeId?: number,
  ): Appointment | null {
    if (therapistId == null) return null;
    const start = toDateTimeMs(startDateValue, startTimeValue);
    const end = toDateTimeMs(endDateValue, endTimeValue);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;

    for (const appointment of existingAppointments) {
      if (appointment.therapist_id !== therapistId) continue;
      if (excludeId != null && appointment.id === excludeId) continue;
      if (!ACTIVE_STATUSES.includes(appointment.status)) continue;

      const otherStart = new Date(appointment.start_datetime).getTime();
      const otherEnd = new Date(appointment.end_datetime).getTime();
      if (Number.isNaN(otherStart) || Number.isNaN(otherEnd)) continue;
      if (otherStart < end && otherEnd > start) return appointment;
    }

    return null;
  }

  function findNextAvailableSlot(
    date: string,
    preferredTime: string,
    duration: number,
    therapistId: number | null,
    excludeId?: number,
  ): { startTime: string; endTime: string } | null {
    if (!date) return null;

    const today = formatDateToInput(new Date());
    let cursor = timeToMinutes(preferredTime);
    if (Number.isNaN(cursor)) cursor = OPEN_MINUTES;

    if (date === today) {
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      cursor = Math.max(cursor, Math.ceil(nowMinutes / SLOT_STEP_MINUTES) * SLOT_STEP_MINUTES);
    }
    cursor = Math.max(cursor, OPEN_MINUTES);

    for (let minutes = cursor; minutes + duration <= CLOSE_MINUTES; minutes += SLOT_STEP_MINUTES) {
      const candidateStart = minutesToTime(minutes);
      const candidateEnd = minutesToTime(minutes + duration);
      const conflict = findConflictFor(
        therapistId,
        date,
        candidateStart,
        date,
        candidateEnd,
        excludeId,
      );
      if (!conflict) return { startTime: candidateStart, endTime: candidateEnd };
    }

    return null;
  }

  // Sync form when opening / changing edit target
  useEffect(() => {
    if (!isOpen) {
      setShowDeleteConfirm(false);
      setOperationError(null);
      setErrors({});
      return;
    }

    setShowDeleteConfirm(false);
    setOperationError(null);
    setErrors({});
    setPatientSearch('');
    setDebouncedPatientSearch('');
    timeTouchedRef.current = false;

    if (appointmentToEdit) {
      const parsed = parseAppointmentNotes(appointmentToEdit.notes);
      const fallbackDate = initialDate ? formatDateToInput(parseInitialDate(initialDate)) : formatDateToInput(new Date());
      const start = new Date(appointmentToEdit.start_datetime);
      const end = new Date(appointmentToEdit.end_datetime);

      const nextStartDate = Number.isNaN(start.getTime()) ? fallbackDate : formatDateToInput(start);
      const nextStartTime = Number.isNaN(start.getTime()) ? '10:00' : formatTimeToInput(start);
      const nextEndDate = Number.isNaN(end.getTime()) ? nextStartDate : formatDateToInput(end);
      const nextEndTime = Number.isNaN(end.getTime()) ? '11:00' : formatTimeToInput(end);

      const snapshot = {
        patientId: appointmentToEdit.patient_id as number | '',
        title: appointmentToEdit.title || 'Sesión de Psicoterapia',
        startDate: nextStartDate,
        startTime: nextStartTime,
        endDate: nextEndDate,
        endTime: nextEndTime,
        status: appointmentToEdit.status || 'confirmed',
        typeColor: appointmentToEdit.type_color || '#3B82F6',
        modality: parsed.modality,
        meetingLink: parsed.meetingLink,
        notes: parsed.notes,
      };

      setPatientId(snapshot.patientId);
      setTitle(snapshot.title);
      setStartDate(snapshot.startDate);
      setStartTime(snapshot.startTime);
      setEndDate(snapshot.endDate);
      setEndTime(snapshot.endTime);
      setStatus(snapshot.status);
      setTypeColor(snapshot.typeColor);
      setModality(snapshot.modality);
      setMeetingLink(snapshot.meetingLink);
      setNotes(snapshot.notes);
      initialSnapshotRef.current = JSON.stringify(snapshot);
    } else {
      const baseDate = parseInitialDate(initialDate);
      let defaultDateStr = formatDateToInput(baseDate);
      const today = formatDateToInput(new Date());
      const preferred = clampToOpenHours(
        initialTime || (defaultDateStr === today ? nextAvailableClockTime() : '10:00'),
      );
      const resolvedTherapist = resolveTherapistId(initialPatientId || '');
      let slot = findNextAvailableSlot(
        defaultDateStr,
        preferred,
        DEFAULT_DURATION_MINUTES,
        resolvedTherapist,
      );

      // Si hoy ya no queda hueco en el horario de atención, proponer el
      // siguiente día en lugar de preseleccionar una hora pasada.
      if (!slot && defaultDateStr === today) {
        const nextDay = new Date(baseDate);
        nextDay.setDate(nextDay.getDate() + 1);
        const nextDayStr = formatDateToInput(nextDay);
        const nextDaySlot = findNextAvailableSlot(
          nextDayStr,
          '10:00',
          DEFAULT_DURATION_MINUTES,
          resolvedTherapist,
        );
        if (nextDaySlot) {
          defaultDateStr = nextDayStr;
          slot = nextDaySlot;
        }
      }

      if (!slot) {
        slot = {
          startTime: preferred,
          endTime: minutesToTime(timeToMinutes(preferred) + DEFAULT_DURATION_MINUTES),
        };
      }

      const snapshot = {
        patientId: (initialPatientId || '') as number | '',
        title: 'Sesión de Psicoterapia',
        startDate: defaultDateStr,
        startTime: slot.startTime,
        endDate: defaultDateStr,
        endTime: slot.endTime,
        status: 'confirmed' as AppointmentStatus,
        typeColor: '#3B82F6',
        modality: '' as Modality | '',
        meetingLink: '',
        notes: '',
      };

      setPatientId(snapshot.patientId);
      setTitle(snapshot.title);
      setStartDate(snapshot.startDate);
      setStartTime(snapshot.startTime);
      setEndDate(snapshot.endDate);
      setEndTime(snapshot.endTime);
      setStatus(snapshot.status);
      setTypeColor(snapshot.typeColor);
      setModality(snapshot.modality);
      setMeetingLink(snapshot.meetingLink);
      setNotes(snapshot.notes);
      initialSnapshotRef.current = JSON.stringify(snapshot);
    }
    // `patients` se carga de forma asíncrona; no debe reiniciar el formulario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, appointmentToEdit, initialDate, initialTime, initialPatientId]);

  const filteredPatients = useMemo(() => {
    const term = debouncedPatientSearch.trim().toLowerCase();
    if (!term) return patients;
    return patients.filter((patient) => {
      const fullName = `${patient.first_name} ${patient.last_name}`.toLowerCase();
      return fullName.includes(term) || (patient.phone ? patient.phone.includes(term) : false);
    });
  }, [patients, debouncedPatientSearch]);

  const selectedPatient = patients.find((patient) => patient.id === patientId) ?? null;

  const displayedPatients = useMemo(() => {
    if (selectedPatient && !filteredPatients.some((patient) => patient.id === selectedPatient.id)) {
      return [selectedPatient, ...filteredPatients];
    }
    return filteredPatients;
  }, [filteredPatients, selectedPatient]);

  const resolvedTherapistId = useMemo(
    () => resolveTherapistId(patientId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isEditing, appointmentToEdit?.therapist_id, currentUserRole, currentUserId, patientId, patients],
  );

  const durationMinutes = useMemo(() => {
    if (!startDate || !startTime || !endDate || !endTime) return null;
    const start = toDateTimeMs(startDate, startTime);
    const end = toDateTimeMs(endDate, endTime);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
    return Math.round((end - start) / 60000);
  }, [startDate, startTime, endDate, endTime]);

  const conflict = useMemo(() => {
    if (!startDate || !startTime || !endDate || !endTime) return null;
    if (!ACTIVE_STATUSES.includes(status)) return null;
    return findConflictFor(
      resolvedTherapistId,
      startDate,
      startTime,
      endDate,
      endTime,
      appointmentToEdit?.id,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedTherapistId, startDate, startTime, endDate, endTime, status, appointmentToEdit?.id]);

  const conflictMessage = conflict
    ? `El terapeuta ya tiene una cita de ${formatIsoTime(conflict.start_datetime)} a ${formatIsoTime(conflict.end_datetime)}.`
    : null;

  const nextAvailableSlot = useMemo(() => {
    if (!conflict || !startDate) return null;
    const preferredMinutes = timeToMinutes(startTime);
    if (Number.isNaN(preferredMinutes)) return null;
    return findNextAvailableSlot(
      startDate,
      minutesToTime(preferredMinutes + SLOT_STEP_MINUTES),
      durationMinutes ?? DEFAULT_DURATION_MINUTES,
      resolvedTherapistId,
      appointmentToEdit?.id,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflict, startDate, startTime, durationMinutes, resolvedTherapistId, appointmentToEdit?.id]);

  const snapshot = {
    patientId,
    title,
    startDate,
    startTime,
    endDate,
    endTime,
    status,
    typeColor,
    modality,
    meetingLink,
    notes,
  };
  const isDirty =
    initialSnapshotRef.current !== null &&
    JSON.stringify(snapshot) !== initialSnapshotRef.current;

  function requestClose() {
    if (saving || deleting) return;
    if (isDirty && !window.confirm('Tienes cambios sin guardar. ¿Cerrar de todas formas?')) {
      return;
    }
    onClose();
  }

  if (!isOpen) return null;

  const clearFieldError = (field: FieldName) => {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handlePatientChange = (value: string) => {
    const nextPatientId = Number(value) || '';
    setPatientId(nextPatientId);
    clearFieldError('patientId');

    // Si el horario aún no se ha tocado, elegir una hora libre para el
    // terapeuta que atenderá al paciente recién seleccionado.
    if (!ACTIVE_STATUSES.includes(status)) return;
    if (timeTouchedRef.current || !startDate || !startTime) return;
    const therapistId = resolveTherapistId(nextPatientId);
    const currentConflict = findConflictFor(
      therapistId,
      startDate,
      startTime,
      endDate || startDate,
      endTime,
      appointmentToEdit?.id,
    );
    if (!currentConflict) return;

    const slot = findNextAvailableSlot(
      startDate,
      startTime,
      durationMinutes ?? DEFAULT_DURATION_MINUTES,
      therapistId,
      appointmentToEdit?.id,
    );
    if (slot) {
      setEndDate(startDate);
      setStartTime(slot.startTime);
      setEndTime(slot.endTime);
    }
  };

  const handleStartTimeChange = (newStartTime: string) => {
    timeTouchedRef.current = true;
    setStartTime(newStartTime);
    clearFieldError('startTime');
    clearFieldError('endTime');
    if (!newStartTime) return;

    const baseDate = startDate || formatDateToInput(new Date());
    const minutes = durationMinutes ?? DEFAULT_DURATION_MINUTES;
    const nextEnd = addMinutesToDateTime(baseDate, newStartTime, minutes);
    setStartDate(baseDate);
    setEndDate(nextEnd.date);
    setEndTime(nextEnd.time);
  };

  const handleStartDateChange = (newStartDate: string) => {
    timeTouchedRef.current = true;
    setStartDate(newStartDate);
    clearFieldError('startDate');
    clearFieldError('endTime');
    if (!newStartDate || !startTime) return;

    const minutes = durationMinutes ?? DEFAULT_DURATION_MINUTES;
    const nextEnd = addMinutesToDateTime(newStartDate, startTime, minutes);
    setEndDate(nextEnd.date);
    setEndTime(nextEnd.time);
  };

  const applyDuration = (minutes: number) => {
    if (!startDate || !startTime) return;
    timeTouchedRef.current = true;
    const nextEnd = addMinutesToDateTime(startDate, startTime, minutes);
    setEndDate(nextEnd.date);
    setEndTime(nextEnd.time);
    clearFieldError('endDate');
    clearFieldError('endTime');
  };

  const applyNextAvailableSlot = () => {
    if (!nextAvailableSlot || !startDate) return;
    timeTouchedRef.current = true;
    setStartTime(nextAvailableSlot.startTime);
    setEndDate(startDate);
    setEndTime(nextAvailableSlot.endTime);
    clearFieldError('startTime');
    clearFieldError('endTime');
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};

    if (!patientId) next.patientId = 'Selecciona un paciente para agendar la cita.';
    if (!title.trim()) next.title = 'Escribe el motivo o título de la cita.';
    else if (title.trim().length > 200) next.title = 'El motivo no puede superar los 200 caracteres.';
    if (!startDate) next.startDate = 'Indica la fecha de inicio.';
    if (!startTime) next.startTime = 'Indica la hora de inicio.';
    if (!endDate) next.endDate = 'Indica la fecha de fin.';
    if (!endTime) next.endTime = 'Indica la hora de fin.';

    if (startDate && startTime && endDate && endTime) {
      const start = toDateTimeMs(startDate, startTime);
      const end = toDateTimeMs(endDate, endTime);
      if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
        next.endTime = 'La fecha y hora de fin deben ser posteriores al inicio.';
      }
    }

    if (notes.length > 5000) next.notes = 'Las notas no pueden superar los 5000 caracteres.';

    return next;
  };

  const focusFirstError = (fieldErrors: FieldErrors) => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (first) {
      const element = document.getElementById(FIELD_IDS[first]);
      element?.focus();
      element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const conflictMessageFromError = (err: any): string => {
    const details = Array.isArray(err?.details) ? err.details : [];
    let conflictAppointment: Appointment | null = null;

    for (const detail of details) {
      if (!detail || typeof detail !== 'object' || !('conflict_id' in detail)) continue;
      const conflictId = Number((detail as { conflict_id: unknown }).conflict_id);
      conflictAppointment =
        existingAppointments.find((appointment) => appointment.id === conflictId) ?? null;
      if (conflictAppointment) break;
    }

    if (!conflictAppointment) {
      conflictAppointment = findConflictFor(
        resolvedTherapistId,
        startDate,
        startTime,
        endDate,
        endTime,
        appointmentToEdit?.id,
      );
    }

    if (conflictAppointment) {
      return `El terapeuta ya tiene una cita de ${formatIsoTime(
        conflictAppointment.start_datetime,
      )} a ${formatIsoTime(conflictAppointment.end_datetime)}. Elige otra hora.`;
    }
    return 'Ese horario ya está ocupado para el terapeuta. Elige otra hora.';
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || deleting) return;

    setOperationError(null);

    const fieldErrors = validate();
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      focusFirstError(fieldErrors);
      return;
    }

    if (conflict) {
      const startInput = document.getElementById(FIELD_IDS.startTime);
      startInput?.focus();
      document
        .getElementById('appointment-time-conflict')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    setSaving(true);
    try {
      const startIso = new Date(`${startDate}T${startTime}:00`).toISOString();
      const endIso = new Date(`${endDate}T${endTime}:00`).toISOString();
      const composedNotes = composeAppointmentNotes(modality, meetingLink, notes);

      if (isEditing && appointmentToEdit) {
        const updateData: UpdateAppointmentInput = {
          patient_id: Number(patientId),
          title: title.trim(),
          start_datetime: startIso,
          end_datetime: endIso,
          status,
          type_color: typeColor,
          notes: composedNotes,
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
          notes: composedNotes,
        };

        const created = await appointmentService.create(createData);
        onSaved(created);
        onClose();
      }
    } catch (err: any) {
      if (err?.status === 409) {
        const message = conflictMessageFromError(err);
        setErrors((previous) => ({ ...previous, startTime: message }));
        window.setTimeout(() => {
          document.getElementById(FIELD_IDS.startTime)?.focus();
        }, 0);
      } else {
        const serverErrors = mapServerDetails(err?.details);
        if (Object.keys(serverErrors).length > 0) {
          setErrors(serverErrors);
          focusFirstError(serverErrors);
        } else {
          setOperationError(friendlyError(err));
        }
      }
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
      setOperationError(friendlyError(err));
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const labelClass =
    'mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted';
  const optionalClass = 'ml-1 normal-case tracking-normal text-[10px] font-normal text-ink-faint';
  const requiredMark = (
    <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">
      *
    </span>
  );
  const inputClass = (hasError: boolean, extra = '') =>
    `w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink placeholder-ink-faint transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-danger-border focus:border-danger-border focus:ring-danger-text/20'
        : 'border-line-strong hover:border-line-emphasis focus:border-brand-border focus:ring-brand-ring/20'
    } ${extra}`;
  const sectionRule = 'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel = 'font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted';
  const describedBy = (...ids: Array<string | false | undefined>) =>
    ids.filter(Boolean).join(' ') || undefined;

  return (
    <div className="fixed h-full inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      {/* Backdrop */}
      <div className="fixed inset-0" onClick={requestClose} aria-hidden="true" />

      {/* Modal Dialog */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-modal-title"
        className="relative z-10 flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line border-t-2 border-t-brand-border bg-surface"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-surface-raised px-6 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: typeColor }}
            >
              <Calendar className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 id="appointment-modal-title" className="font-serif text-lg font-semibold text-ink">
                {isEditing ? 'Modificar cita' : 'Agendar nueva cita'}
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isEditing
                  ? `Cita #${appointmentToEdit?.id}. Corrige el horario o los datos sin perder las notas.`
                  : 'Elige paciente, motivo y horario. La agenda evita dobles reservas.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-chip"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
            <p className="rounded-lg border border-line-soft bg-surface-raised/50 px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-muted">
              Los campos con <span className="font-semibold text-danger-bright-text">*</span> son
              obligatorios. Horario de atención: 8:00 a 20:00.
            </p>

            {operationError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-lg border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{operationError}</span>
              </div>
            )}

            {/* 01 · Paciente */}
            <section aria-labelledby="appointment-section-patient">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">01</span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 id="appointment-section-patient" className={sectionLabel}>Paciente</h4>
              </div>

              {loadingPatients ? (
                <div className="rounded-lg border border-line bg-surface-raised px-3 py-2 text-xs text-ink-muted">
                  Cargando pacientes…
                </div>
              ) : (
                <div className="space-y-2">
                  {patients.length > 8 && (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                      <input
                        type="text"
                        aria-label="Filtrar pacientes por nombre o teléfono"
                        placeholder="Filtrar por nombre o teléfono…"
                        value={patientSearch}
                        onChange={(event) => setPatientSearch(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.preventDefault();
                        }}
                        className="w-full rounded-lg border border-line-strong bg-surface py-1.5 pl-9 pr-9 text-xs text-ink placeholder-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                      />
                      {patientSearch && (
                        <button
                          type="button"
                          onClick={() => setPatientSearch('')}
                          aria-label="Limpiar filtro de pacientes"
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  <label htmlFor={FIELD_IDS.patientId} className={labelClass}>
                    Paciente {requiredMark}
                  </label>
                  <select
                    id={FIELD_IDS.patientId}
                    value={patientId}
                    onChange={(event) => handlePatientChange(event.target.value)}
                    aria-required="true"
                    aria-invalid={Boolean(errors.patientId)}
                    aria-describedby={describedBy(errors.patientId && 'appointment-patient-error')}
                    className={inputClass(Boolean(errors.patientId))}
                  >
                    <option value="">Seleccionar paciente…</option>
                    {displayedPatients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.first_name} {patient.last_name}
                        {patient.phone ? ` (${patient.phone})` : ''}
                      </option>
                    ))}
                  </select>
                  {debouncedPatientSearch.trim() && displayedPatients.length === 0 && (
                    <p className="text-[11px] text-ink-faint" aria-live="polite">
                      No hay pacientes que coincidan con “{debouncedPatientSearch.trim()}”.
                    </p>
                  )}
                  <FieldError id="appointment-patient-error" message={errors.patientId} />
                </div>
              )}
            </section>

            {/* 02 · Datos de la cita */}
            <section aria-labelledby="appointment-section-details">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">02</span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 id="appointment-section-details" className={sectionLabel}>Datos de la cita</h4>
              </div>

              <div>
                <label htmlFor={FIELD_IDS.title} className={`${labelClass} flex items-center gap-1.5`}>
                  <FileText className="h-3.5 w-3.5 text-brand-text" />
                  Motivo o título {requiredMark}
                </label>
                <input
                  id={FIELD_IDS.title}
                  type="text"
                  value={title}
                  maxLength={200}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearFieldError('title');
                  }}
                  aria-required="true"
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={describedBy(errors.title && 'appointment-title-error')}
                  placeholder="Ej. Sesión de seguimiento"
                  className={inputClass(Boolean(errors.title))}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TITLE_SUGGESTIONS.map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion}
                      onClick={() => {
                        setTitle(suggestion);
                        clearFieldError('title');
                      }}
                      className={`rounded border px-2.5 py-0.5 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                        title === suggestion
                          ? 'border-success-border bg-success-tint font-semibold text-brand-text'
                          : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
                      }`}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
                <FieldError id="appointment-title-error" message={errors.title} />
              </div>

              <div className="mt-4">
                <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Estado de la cita
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[]).map((appointmentStatus) => {
                    const config = APPOINTMENT_STATUS_CONFIG[appointmentStatus];
                    const clinical = CLINICAL_STATUS_STYLES[appointmentStatus];
                    const isSelected = status === appointmentStatus;
                    return (
                      <button
                        type="button"
                        key={appointmentStatus}
                        onClick={() => setStatus(appointmentStatus)}
                        aria-pressed={isSelected}
                        className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                          isSelected
                            ? `${clinical.bg} ${clinical.border} ${clinical.text} font-semibold ring-2 ring-brand-ring/25`
                            : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${clinical.dot}`} />
                        <span>{config.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4">
                <span className={`${labelClass} flex items-center gap-1.5`}>
                  <Palette className="h-3.5 w-3.5 text-brand-text" />
                  Color en la agenda
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {APPOINTMENT_COLOR_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset.hex}
                      onClick={() => setTypeColor(preset.hex)}
                      aria-label={`Usar color ${preset.name}`}
                      aria-pressed={typeColor.toLowerCase() === preset.hex.toLowerCase()}
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                        typeColor.toLowerCase() === preset.hex.toLowerCase()
                          ? 'scale-110 ring-2 ring-[#2C2824]/25'
                          : 'opacity-85 hover:scale-105 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                      title={preset.name}
                    >
                      {typeColor.toLowerCase() === preset.hex.toLowerCase() && (
                        <span className="h-1.5 w-1.5 rounded-full bg-surface" />
                      )}
                    </button>
                  ))}
                  <div className="ml-2 flex items-center gap-1.5 border-l border-line pl-3">
                    <input
                      type="color"
                      aria-label="Elegir un color personalizado"
                      value={typeColor}
                      onChange={(event) => setTypeColor(event.target.value)}
                      className="h-7 w-7 cursor-pointer rounded border border-line-strong bg-transparent p-0"
                      title="Elegir color personalizado"
                    />
                    <span className="font-mono text-[11px] tabular-nums text-ink-muted">{typeColor}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* 03 · Horario */}
            <section aria-labelledby="appointment-section-time">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">03</span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 id="appointment-section-time" className={sectionLabel}>Horario</h4>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-lg border border-line bg-surface-raised p-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Clock className="h-3.5 w-3.5 text-brand-text" />
                    Inicio
                  </p>
                  <div>
                    <label htmlFor={FIELD_IDS.startDate} className="mb-0.5 block text-[11px] text-ink-muted">
                      Fecha
                    </label>
                    <input
                      id={FIELD_IDS.startDate}
                      type="date"
                      value={startDate}
                      onChange={(event) => handleStartDateChange(event.target.value)}
                      aria-required="true"
                      aria-invalid={Boolean(errors.startDate)}
                      aria-describedby={describedBy(errors.startDate && 'appointment-start-date-error')}
                      className={inputClass(Boolean(errors.startDate), 'font-mono tabular-nums')}
                    />
                    <FieldError id="appointment-start-date-error" message={errors.startDate} />
                  </div>
                  <div>
                    <label htmlFor={FIELD_IDS.startTime} className="mb-0.5 block text-[11px] text-ink-muted">
                      Hora
                    </label>
                    <input
                      id={FIELD_IDS.startTime}
                      type="time"
                      value={startTime}
                      onChange={(event) => handleStartTimeChange(event.target.value)}
                      aria-required="true"
                      aria-invalid={Boolean(errors.startTime || conflict)}
                      aria-describedby={describedBy(
                        conflict ? 'appointment-time-conflict' : false,
                        errors.startTime && 'appointment-start-time-error',
                      )}
                      className={inputClass(Boolean(errors.startTime || conflict), 'font-mono tabular-nums')}
                    />
                    <FieldError id="appointment-start-time-error" message={errors.startTime} />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Clock className="h-3.5 w-3.5 text-ink-ghost" />
                    Fin
                  </p>
                  <div>
                    <label htmlFor={FIELD_IDS.endDate} className="mb-0.5 block text-[11px] text-ink-muted">
                      Fecha
                    </label>
                    <input
                      id={FIELD_IDS.endDate}
                      type="date"
                      value={endDate}
                      onChange={(event) => {
                        setEndDate(event.target.value);
                        clearFieldError('endDate');
                        clearFieldError('endTime');
                      }}
                      aria-required="true"
                      aria-invalid={Boolean(errors.endDate)}
                      aria-describedby={describedBy(errors.endDate && 'appointment-end-date-error')}
                      className={inputClass(Boolean(errors.endDate), 'font-mono tabular-nums')}
                    />
                    <FieldError id="appointment-end-date-error" message={errors.endDate} />
                  </div>
                  <div>
                    <label htmlFor={FIELD_IDS.endTime} className="mb-0.5 block text-[11px] text-ink-muted">
                      Hora
                    </label>
                    <input
                      id={FIELD_IDS.endTime}
                      type="time"
                      value={endTime}
                      onChange={(event) => {
                        setEndTime(event.target.value);
                        clearFieldError('endTime');
                      }}
                      aria-required="true"
                      aria-invalid={Boolean(errors.endTime)}
                      aria-describedby={describedBy(errors.endTime && 'appointment-end-time-error')}
                      className={inputClass(Boolean(errors.endTime), 'font-mono tabular-nums')}
                    />
                    <FieldError id="appointment-end-time-error" message={errors.endTime} />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-ink-muted">Duración:</span>
                {DURATION_OPTIONS.map((minutes) => (
                  <button
                    type="button"
                    key={minutes}
                    onClick={() => applyDuration(minutes)}
                    aria-pressed={durationMinutes === minutes}
                    className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                      durationMinutes === minutes
                        ? 'border-success-border bg-success-tint text-brand-text'
                        : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
                    }`}
                  >
                    {minutes} min
                  </button>
                ))}
                {durationMinutes != null && !DURATION_OPTIONS.includes(durationMinutes) && (
                  <span className="font-mono text-[11px] tabular-nums text-ink-soft">
                    {durationMinutes} min
                  </span>
                )}
              </div>

              {conflict && (
                <div
                  id="appointment-time-conflict"
                  role="alert"
                  className="mt-3 rounded-lg border border-warning-border bg-warning-tint px-3.5 py-3 text-xs leading-relaxed text-warning-text"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <div className="min-w-0 space-y-1.5">
                      <p className="font-semibold">{conflictMessage} Elige otra hora.</p>
                      <p className="text-[11px] text-ink-soft">
                        El cambio no se guardará hasta que corrijas el horario.
                      </p>
                      {nextAvailableSlot && (
                        <button
                          type="button"
                          onClick={applyNextAvailableSlot}
                          className="inline-flex items-center gap-1.5 rounded-md border border-warning-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-warning-text transition-colors hover:bg-warning-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                        >
                          Usar {nextAvailableSlot.startTime}–{nextAvailableSlot.endTime}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 04 · Modalidad y notas */}
            <section aria-labelledby="appointment-section-notes">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">04</span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 id="appointment-section-notes" className={sectionLabel}>
                  Modalidad y notas
                </h4>
              </div>

              <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Modalidad <span className={optionalClass}>Opcional</span>
              </span>
              <div className="grid grid-cols-3 gap-2">
                {MODALITY_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = modality === option.value;
                  return (
                    <button
                      type="button"
                      key={option.value}
                      onClick={() => {
                        setModality(isSelected ? '' : option.value);
                        if (option.value !== 'online') setMeetingLink('');
                      }}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                        isSelected
                          ? 'border-success-border bg-success-tint font-semibold text-brand-text'
                          : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {modality === 'online' && (
                <div className="mt-3">
                  <label htmlFor="appointment-meeting-link" className={labelClass}>
                    Enlace de la sesión <span className={optionalClass}>Opcional</span>
                  </label>
                  <input
                    id="appointment-meeting-link"
                    type="url"
                    value={meetingLink}
                    onChange={(event) => setMeetingLink(event.target.value)}
                    placeholder="https://meet.ejemplo.com/sala"
                    className={inputClass(false, 'font-mono text-xs')}
                  />
                  <p className="mt-1 text-[11px] text-ink-faint">
                    Se guarda junto con las notas de la cita.
                  </p>
                </div>
              )}

              <div className="mt-4">
                <label htmlFor={FIELD_IDS.notes} className={labelClass}>
                  Notas u observaciones <span className={optionalClass}>Opcional</span>
                </label>
                <textarea
                  id={FIELD_IDS.notes}
                  rows={3}
                  value={notes}
                  maxLength={5000}
                  onChange={(event) => {
                    setNotes(event.target.value);
                    clearFieldError('notes');
                  }}
                  aria-invalid={Boolean(errors.notes)}
                  aria-describedby={describedBy(errors.notes && 'appointment-notes-error')}
                  placeholder="Recordatorios para la sesión, preparación previa, observaciones…"
                  className={inputClass(Boolean(errors.notes), 'resize-none leading-relaxed')}
                />
                <FieldError id="appointment-notes-error" message={errors.notes} />
              </div>
            </section>

            {/* Delete Confirmation Alert if triggered */}
            {showDeleteConfirm && (
              <div
                role="alertdialog"
                aria-labelledby="appointment-delete-title"
                aria-describedby="appointment-delete-description"
                className="rounded-lg border border-danger-border bg-danger-tint p-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-danger-text" />
                  <div className="flex-1">
                    <h4 id="appointment-delete-title" className="font-serif text-sm font-semibold text-danger-text">
                      ¿Eliminar esta cita?
                    </h4>
                    <p id="appointment-delete-description" className="mt-1 text-xs leading-relaxed text-danger-deep-text">
                      Se eliminará permanentemente «{appointmentToEdit?.title}» del{' '}
                      {appointmentToEdit
                        ? new Date(appointmentToEdit.start_datetime).toLocaleDateString('es-MX', {
                            day: 'numeric',
                            month: 'long',
                          })
                        : ''}
                      . No podrá recuperarse.
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        disabled={deleting}
                        className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDelete}
                        className="rounded-lg bg-[#8E3B33] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
                      >
                        {deleting ? 'Eliminando…' : 'Eliminar cita'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="order-2 sm:order-1">
              {isEditing && !showDeleteConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-danger-text transition-colors hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 active:bg-danger-tint-strong"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Eliminar cita</span>
                </button>
              ) : (
                <p className="text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                  {isEditing && !isDirty ? 'No hay cambios sin guardar' : 'Los cambios se guardan al confirmar'}
                </p>
              )}
            </div>

            <div className="order-1 flex items-center justify-end gap-2 sm:order-2">
              <button
                type="button"
                onClick={requestClose}
                disabled={saving || deleting}
                className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || deleting || (isEditing && !isDirty)}
                aria-busy={saving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-raised active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    <span>Guardando…</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{isEditing ? 'Guardar cambios' : 'Agendar cita'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
