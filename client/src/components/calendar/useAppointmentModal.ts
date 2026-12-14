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
export type RecurrenceOption = 'none' | SeriesFrequency;
type SeriesEndMode = 'max_occurrences' | 'until_date';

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
    setPatientSearch('');
    setShowDeleteConfirm(false);
    setError(null);
  }, [isOpen, appointmentToEdit, initialDate, initialTime, initialPatientId]);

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

  const selectedPatient = (Array.isArray(patients) ? patients : []).find((p) => p.id === patientId);
  const selectedPatientName = selectedPatient
    ? `${selectedPatient.first_name} ${selectedPatient.last_name}`
    : '';
  const showPatientResults = Boolean(patientSearch.trim());
  const filteredPatients = (Array.isArray(patients) ? patients : []).filter((p) => {
    if (!patientSearch.trim()) return false;
    const term = patientSearch.toLowerCase();
    const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
    return fullName.includes(term) || (p.phone && p.phone.includes(term));
  });

  return {
    isEditing,
    patients, loadingPatients, patientSearch, setPatientSearch, patientId, setPatientId,
    title, setTitle, startDate, setStartDate, startTime, setStartTime, endDate, setEndDate,
    endTime, setEndTime, status, setStatus, typeColor, setTypeColor, notes, setNotes,
    saving, deleting, error, showDeleteConfirm, setShowDeleteConfirm,
    recurrence, setRecurrence, endMode, setEndMode, untilDate, setUntilDate,
    maxOccurrences, setMaxOccurrences, seriesConflicts,
    showEditScopeModal, setShowEditScopeModal, editScope, setEditScope, deleteScope, setDeleteScope,
    handleStartTimeChange, handleStartDateChange, submitCreateSeries, executeUpdate, handleSubmit, handleDelete,
    handleQuickStatusChange, filteredPatients, showPatientResults, selectedPatientName,
    formatConflictLabel, setSeriesConflicts,
  };
}
