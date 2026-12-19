import { useEffect, useState, type FormEvent } from 'react';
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
  clearAppointmentDraft,
  loadAppointmentDraft,
  saveAppointmentDraft,
  type AppointmentDraftRecurrence,
  type AppointmentDraftSeriesEndMode,
} from './appointmentDraft';
export type RecurrenceOption = AppointmentDraftRecurrence;
type SeriesEndMode = AppointmentDraftSeriesEndMode;

export interface AppointmentModalProps {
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


export function useAppointmentModal({
  isOpen, onClose, onSaved, onDeleted, onSeriesChanged, appointmentToEdit,
  initialDate, initialTime, initialPatientId,
}: AppointmentModalProps) {
  const isEditing = Boolean(appointmentToEdit);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientsLoadError, setPatientsLoadError] = useState(false);
  const [patientsLoadAttempt, setPatientsLoadAttempt] = useState(0);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientListOpen, setPatientListOpen] = useState(false);

  const [patientId, setPatientId] = useState<number | ''>('');
  const [title, setTitle] = useState('Sesión de Psicoterapia');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>(60);
  const [status, setStatus] = useState<AppointmentStatus>('pending');
  const [typeColor, setTypeColor] = useState('#3B82F6');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [recurrence, setRecurrence] = useState<RecurrenceOption>('none');
  const [endMode, setEndMode] = useState<SeriesEndMode>('max_occurrences');
  const [untilDate, setUntilDate] = useState('');
  const [maxOccurrences, setMaxOccurrences] = useState<number>(8);
  const [seriesConflicts, setSeriesConflicts] = useState<SeriesConflict[]>([]);

  const [showEditScopeModal, setShowEditScopeModal] = useState(false);
  const [editScope, setEditScope] = useState<AppointmentScope>('single');
  const [deleteScope, setDeleteScope] = useState<AppointmentScope>('single');

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingPatients(true);
    setPatientsLoadError(false);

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
        if (isMounted) {
          setPatients([]);
          setPatientsLoadError(true);
        }
      })
      .finally(() => {
        if (isMounted) setLoadingPatients(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, patientsLoadAttempt]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isEditing) clearAppointmentDraft();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isEditing, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setShowDeleteConfirm(false);
      setShowEditScopeModal(false);
      setSeriesConflicts([]);
      setError(null);
      return;
    }

    const draft = appointmentToEdit ? null : loadAppointmentDraft();

    if (appointmentToEdit) {
      setPatientId(appointmentToEdit.patient_id);
      setPatientSearch('');
      setTitle(appointmentToEdit.title || 'Sesión de Psicoterapia');
      setStatus(appointmentToEdit.status || 'pending');
      setTypeColor(appointmentToEdit.type_color || '#3B82F6');
      setNotes(appointmentToEdit.notes || '');

      const start = new Date(appointmentToEdit.start_datetime);
      const end = new Date(appointmentToEdit.end_datetime);

      if (!isNaN(start.getTime())) {
        setStartDate(formatDateToInput(start));
        setStartTime(formatTimeToInput(start));
      }
      if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
        const diffMinutes = Math.round((end.getTime() - start.getTime()) / 60_000);
        setDurationMinutes(diffMinutes > 0 ? diffMinutes : 60);
      } else {
        setDurationMinutes(60);
      }
    } else if (draft) {
      setPatientId(draft.patientId);
      setPatientSearch(draft.patientSearch);
      setTitle(draft.title);
      setStartDate(draft.startDate);
      setStartTime(draft.startTime);
      setDurationMinutes(draft.durationMinutes);
      setStatus(draft.status);
      setTypeColor(draft.typeColor);
      setNotes(draft.notes);
    } else {
      const defaultDateStr = initialDate || formatDateToInput(new Date());

      setPatientId(initialPatientId || '');
      setPatientSearch('');
      setTitle('Sesión de Psicoterapia');
      setStartDate(defaultDateStr);
      setStartTime(initialTime || '10:00');
      setDurationMinutes(60);

      setStatus('pending');
      setTypeColor('#3B82F6');
      setNotes('');
    }

    setRecurrence(draft ? draft.recurrence : 'none');
    setEndMode(draft ? draft.endMode : 'max_occurrences');
    setUntilDate(draft ? draft.untilDate : '');
    setMaxOccurrences(draft ? draft.maxOccurrences : 8);
    setSeriesConflicts([]);
    setShowEditScopeModal(false);
    setEditScope('single');
    setDeleteScope('single');
    setPatientListOpen(false);
    setShowDeleteConfirm(false);
    setError(null);
  }, [isOpen, appointmentToEdit, initialDate, initialTime, initialPatientId]);

  useEffect(() => {
    if (!isOpen || isEditing) return;
    saveAppointmentDraft({
      patientId, patientSearch, title, startDate, startTime, durationMinutes,
      status, typeColor, notes, recurrence, endMode, untilDate, maxOccurrences,
    });
  }, [
    isOpen, isEditing, patientId, patientSearch, title, startDate, startTime,
    durationMinutes, status, typeColor, notes, recurrence, endMode, untilDate, maxOccurrences,
  ]);

  const handleStartTimeChange = (newStartTime: string) => {
    setStartTime(newStartTime);
    setSeriesConflicts([]);
  };

  const handleStartDateChange = (newStartDate: string) => {
    setStartDate(newStartDate);
    setSeriesConflicts([]);
    if (untilDate && untilDate < newStartDate) {
      setUntilDate(newStartDate);
    }
  };

  const handleDurationChange = (value: string) => {
    setSeriesConflicts([]);
    if (value === '') {
      setDurationMinutes('');
      return;
    }
    const parsed = parseInt(value, 10);
    if (!Number.isNaN(parsed)) {
      setDurationMinutes(parsed);
    }
  };

  const handlePatientSearchChange = (value: string) => {
    setPatientSearch(value);
    setPatientId('');
    if (value.trim()) setPatientListOpen(true);
  };

  const handleSelectPatient = (id: number) => {
    setPatientId(id);
    setPatientSearch('');
    setPatientListOpen(false);
  };

  const togglePatientList = () => setPatientListOpen((open) => !open);

  const handleClose = () => {
    if (!isEditing) clearAppointmentDraft();
    onClose();
  };

  const handleRecurrenceChange = (value: RecurrenceOption) => {
    setRecurrence(value);
    setSeriesConflicts([]);
  };

  const handleEndModeChange = (mode: SeriesEndMode) => {
    setEndMode(mode);
    setSeriesConflicts([]);
  };

  const handleUntilDateChange = (value: string) => {
    setUntilDate(value);
    setSeriesConflicts([]);
  };

  const handleMaxOccurrencesChange = (value: string) => {
    const parsed = parseInt(value, 10);
    setMaxOccurrences(Number.isNaN(parsed) ? 1 : parsed);
    setSeriesConflicts([]);
  };

  const validateBaseFields = (): { startIso: string; endIso: string; durationMinutes: number } | null => {
    if (!patientId) {
      setError('Por favor selecciona un paciente válido.');
      return null;
    }

    if (!title.trim()) {
      setError('El título o motivo de la cita es obligatorio');
      return null;
    }

    if (!startDate || !startTime) {
      setError('Debes especificar fecha y hora de inicio');
      return null;
    }

    const parsedDuration = typeof durationMinutes === 'number' ? durationMinutes : Number.NaN;
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 720) {
      setError('La duración debe estar entre 1 y 720 minutos');
      return null;
    }

    const startObj = new Date(`${startDate}T${startTime}:00`);
    if (Number.isNaN(startObj.getTime())) {
      setError('La fecha u hora de inicio no es válida');
      return null;
    }

    const startIso = startObj.toISOString();
    const endIso = new Date(startObj.getTime() + parsedDuration * 60_000).toISOString();

    return { startIso, endIso, durationMinutes: parsedDuration };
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
      clearAppointmentDraft();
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
      clearAppointmentDraft();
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

  const selectedPatient = (Array.isArray(patients) ? patients : []).find((p) => p.id === patientId);
  const selectedPatientName = selectedPatient
    ? `${selectedPatient.first_name} ${selectedPatient.last_name}`
    : '';
  const patientTerm = patientSearch.trim().toLowerCase();
  const showPatientResults = patientListOpen;
  const filteredPatients = (Array.isArray(patients) ? patients : [])
    .filter((p) => p.status !== 'archived')
    .filter((p) => {
      if (!patientTerm) return true;
      const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
      return fullName.includes(patientTerm) || (p.phone && p.phone.includes(patientTerm));
    });

  const numericDuration =
    typeof durationMinutes === 'number' && !Number.isNaN(durationMinutes) ? durationMinutes : 0;

  const calculatedEndTimeLabel = (() => {
    if (!startDate || !startTime || numericDuration < 1) return null;
    const startObj = new Date(`${startDate}T${startTime}:00`);
    if (Number.isNaN(startObj.getTime())) return null;
    const endObj = new Date(startObj.getTime() + numericDuration * 60_000);
    const endTimeStr = formatTimeToInput(endObj);
    const endDateStr = formatDateToInput(endObj);
    return endDateStr !== startDate ? `${endTimeStr} (+1d)` : endTimeStr;
  })();

  const submitReason =
    loadingPatients ? 'Espera a que se carguen los pacientes.' :
    patientsLoadError ? 'Vuelve a cargar los pacientes para continuar.' :
    !patientId ? 'Selecciona un paciente de los resultados.' :
    !title.trim() ? 'Completa el título de la cita.' :
    !startDate || !startTime || Number.isNaN(new Date(`${startDate}T${startTime}:00`).getTime()) ? 'Selecciona una fecha y hora válidas.' :
    !Number.isInteger(numericDuration) || numericDuration < 1 || numericDuration > 720 ? 'La duración debe estar entre 1 y 720 minutos.' :
    !isEditing && recurrence !== 'none' && numericDuration < 5 ? 'Las citas recurrentes deben durar al menos 5 minutos.' :
    !isEditing && recurrence !== 'none' && endMode === 'until_date' && (!untilDate || untilDate < startDate) ? 'Selecciona una fecha límite igual o posterior al inicio.' :
    !isEditing && recurrence !== 'none' && endMode === 'max_occurrences' && (!Number.isInteger(maxOccurrences) || maxOccurrences < 1 || maxOccurrences > 52) ? 'Indica entre 1 y 52 sesiones.' : '';

  return {
    patient: {
      patients, loadingPatients, patientsLoadError, retryPatients: () => setPatientsLoadAttempt((n) => n + 1), patientSearch, filteredPatients, showPatientResults, selectedPatientName,
      handlePatientSearchChange, handleSelectPatient, togglePatientList,
    },
    form: {
      isEditing,
      title, setTitle, startDate, startTime, durationMinutes, calculatedEndTimeLabel,
      status, typeColor, setTypeColor, notes, setNotes,
      handleStartTimeChange, handleStartDateChange, handleDurationChange,
      handleQuickStatusChange,
    },
    recurrence: {
      recurrence, endMode, untilDate, maxOccurrences, seriesConflicts,
      handleRecurrenceChange, handleEndModeChange, handleUntilDateChange, handleMaxOccurrencesChange,
      formatConflictLabel,
    },
    scopes: {
      showEditScopeModal, setShowEditScopeModal, editScope, setEditScope, deleteScope, setDeleteScope,
      executeUpdate,
    },
    actions: {
      saving, deleting, error, submitReason, setError, clearError: () => setError(null), showDeleteConfirm, setShowDeleteConfirm,
      submitCreateSeries, handleSubmit, handleDelete, handleClose,
    },
  };
}
