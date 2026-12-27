import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { patientService } from '../services/patient.service';
import { sessionService } from '../services/session.service';
import { appointmentService } from '../services/appointment.service';
import type {
  Patient,
  PatientAppointment,
  PatientFile,
  QuickNote,
} from '../types/patient';
import type { SessionItem } from '../types/session';
import type { Appointment, AppointmentStatus } from '../types/appointment';

export type TabType = 'expediente' | 'citas' | 'archivos' | 'notas' | 'objetivos' | 'historial';
type DataTab = 'expediente' | 'citas' | 'archivos' | 'notas';

export function usePatientDetail(patientId: number) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loadingPatient, setLoadingPatient] = useState(true);
  const [patientError, setPatientError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabType>('expediente');

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [sessionToEdit, setSessionToEdit] = useState<SessionItem | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<SessionItem | null>(null);
  const [deletingSession, setDeletingSession] = useState(false);

  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [appointmentToEdit, setAppointmentToEdit] = useState<Appointment | null>(null);

  const [files, setFiles] = useState<PatientFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [quickNotes, setQuickNotes] = useState<QuickNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<DataTab, string>>>({});
  const [retryVersion, setRetryVersion] = useState(0);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const loadedTabs = useRef(new Set<TabType>());
  const tabRequests = useRef(new Map<string, Promise<unknown>>());
  const [patientResponseId, setPatientResponseId] = useState<number | null>(null);
  const patientIdRef = useRef(patientId);
  const mountedRef = useRef(false);
  patientIdRef.current = patientId;

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    let current = true;
    if (isNaN(patientId) || patientId <= 0) {
      setPatientError('ID de paciente no válido.');
      setPatientResponseId(patientId);
      setLoadingPatient(false);
      return;
    }
    setLoadingPatient(true);
    setPatientError(null);
    patientService
      .getById(patientId)
      .then((result) => {
        if (!current) return;
        setPatient(result);
        setPatientResponseId(patientId);
      })
      .catch((err: unknown) => {
        if (!current) return;
        setPatientError(err instanceof Error ? err.message : 'Error al cargar los datos del paciente.');
        setPatientResponseId(patientId);
      })
      .finally(() => { if (current) setLoadingPatient(false); });
    return () => { current = false; };
  }, [patientId]);

  function requestTabData<T>(requestPatientId: number, tab: TabType, load: () => Promise<T>): Promise<T> {
    const key = `${requestPatientId}:${tab}`;
    const pending = tabRequests.current.get(key) as Promise<T> | undefined;
    if (pending) return pending;

    const request = load();
    tabRequests.current.set(key, request);
    void request.then(
      () => { if (tabRequests.current.get(key) === request) tabRequests.current.delete(key); },
      () => { if (tabRequests.current.get(key) === request) tabRequests.current.delete(key); },
    );
    return request;
  }

  useEffect(() => {
    if (!patientId || isNaN(patientId) || patientId <= 0) return;

    const loadOnce = <T,>(
      tab: DataTab,
      load: () => Promise<T>,
      setLoading: (loading: boolean) => void,
      apply: (data: T) => void,
    ) => {
      if (loadedTabs.current.has(tab)) return;
      setLoading(true);
      setSectionErrors((previous) => ({ ...previous, [tab]: undefined }));
      requestTabData(patientId, tab, load)
        .then((data) => {
          if (!mountedRef.current || patientIdRef.current !== patientId) return;
          apply(data);
          loadedTabs.current.add(tab);
        })
        .catch(() => {
          if (mountedRef.current && patientIdRef.current === patientId) {
            setSectionErrors((previous) => ({
              ...previous,
              [tab]: 'No se pudo cargar esta sección. Inténtalo de nuevo.',
            }));
          }
        })
        .finally(() => {
          if (mountedRef.current && patientIdRef.current === patientId) setLoading(false);
        });
    };

    loadOnce(
      'expediente',
      () => patientService.getSessions(patientId),
      setLoadingSessions,
      (res) => setSessions(res.data),
    );
    loadOnce('citas', () => patientService.getAppointments(patientId), setLoadingAppointments, setAppointments);
    loadOnce('archivos', () => patientService.getFiles(patientId), setLoadingFiles, setFiles);
    loadOnce('notas', () => patientService.getQuickNotes(patientId), setLoadingNotes, setQuickNotes);

  }, [patientId, retryVersion]);

  useLayoutEffect(() => {
    loadedTabs.current.clear();
    setPatient(null);
    setPatientError(null);
    setLoadingPatient(true);
    setSessions([]);
    setAppointments([]);
    setFiles([]);
    setQuickNotes([]);
    setSectionErrors({});
    setLoadingSessions(false);
    setLoadingAppointments(false);
    setLoadingFiles(false);
    setLoadingNotes(false);
    setActiveTab('expediente');
  }, [patientId]);

  const handleFileUploaded = (file: PatientFile) => setFiles((prev) => [file, ...prev]);
  const handleFileDeleted = (fileId: number) => setFiles((prev) => prev.filter((f) => f.id !== fileId));

  const handleNoteCreated = (note: QuickNote) => setQuickNotes((prev) => [note, ...prev]);
  const handleNoteUpdated = (note: QuickNote) =>
    setQuickNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)));
  const handleNoteDeleted = (noteId: number) =>
    setQuickNotes((prev) => prev.filter((n) => n.id !== noteId));

  const handleOpenNewSession = () => {
    setSessionToEdit(null);
    setIsSessionModalOpen(true);
  };

  const handleEditSession = (session: SessionItem) => {
    setSessionToEdit(session);
    setIsSessionModalOpen(true);
  };

  const handleSessionSaved = (saved: SessionItem) => {
    setSessions((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
    });
    showToast(
      sessionToEdit
        ? 'Sesión clínica actualizada exitosamente.'
        : 'Nueva sesión clínica registrada exitosamente.'
    );
  };

  const handleOpenNewAppointment = () => {
    setAppointmentToEdit(null);
    setIsAppointmentModalOpen(true);
  };

  const handleEditAppointment = (appointment: PatientAppointment) => {
    setAppointmentToEdit(appointment);
    setIsAppointmentModalOpen(true);
  };

  const handleCloseAppointmentModal = () => {
    setIsAppointmentModalOpen(false);
    setAppointmentToEdit(null);
  };

  const handleAppointmentSaved = (saved: Appointment) => {
    const wasEditing = Boolean(appointmentToEdit);
    const appt: PatientAppointment = {
      id: saved.id,
      patient_id: saved.patient_id,
      therapist_id: saved.therapist_id,
      title: saved.title,
      start_datetime: saved.start_datetime,
      end_datetime: saved.end_datetime,
      status: saved.status,
      type_color: saved.type_color,
      notes: saved.notes,
      series_id: saved.series_id ?? null,
      occurrence_index: saved.occurrence_index ?? null,
      is_exception: saved.is_exception ?? 0,
      created_at: saved.created_at,
    };
    setAppointments((prev) => {
      const exists = prev.some((a) => a.id === appt.id);
      return exists ? prev.map((a) => (a.id === appt.id ? appt : a)) : [appt, ...prev];
    });
    showToast(wasEditing ? 'Cita actualizada correctamente.' : 'Cita agendada exitosamente.');
  };

  const handleAppointmentDeleted = (appointmentId: number) => {
    setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
    showToast('Cita eliminada de la agenda.');
  };

  const handleAppointmentStatusChange = async (appointmentId: number, status: AppointmentStatus) => {
    try {
      const updated = await appointmentService.updateStatus(appointmentId, status);
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? { ...a, status: updated.status } : a))
      );
      showToast('Estado de la cita actualizado.');
    } catch (err: unknown) {
      showToast(err instanceof Error && err.message ? err.message : 'No se pudo actualizar el estado de la cita.');
    }
  };

  const handleSeriesChanged = () => {
    setIsAppointmentModalOpen(false);
    setAppointmentToEdit(null);
    const requestedPatientId = patientId;
    patientService.getAppointments(requestedPatientId).then((result) => {
      if (patientIdRef.current === requestedPatientId) setAppointments(result);
    }).catch((err: unknown) => console.error('Error fetching appointments:', err));
    showToast('Serie de citas programada exitosamente.');
  };

  const handleDeleteSession = async () => {
    if (!sessionToDelete) return;
    setDeletingSession(true);
    try {
      await sessionService.delete(sessionToDelete.id);
      setSessions((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
      showToast('Sesión clínica eliminada.');
      setSessionToDelete(null);
    } catch (err: unknown) {
      showToast(err instanceof Error && err.message ? err.message : 'Error al eliminar la sesión clínica.');
    } finally {
      setDeletingSession(false);
    }
  };

  const hasCurrentPatient = Object.is(patientResponseId, patientId);
  const setCurrentPatient = (updated: Patient) => {
    if (updated.id !== patientId) return;
    setPatient(updated);
    setPatientResponseId(patientId);
  };

  return {
    patient: hasCurrentPatient ? patient : null,
    setPatient: setCurrentPatient,
    loadingPatient: !hasCurrentPatient || loadingPatient,
    patientError: hasCurrentPatient ? patientError : null,
    activeTab, setActiveTab,
    sectionErrors,
    retrySections: () => setRetryVersion((version) => version + 1),
    sessions, loadingSessions: loadingSessions || (!loadedTabs.current.has('expediente') && !sectionErrors.expediente),
    isSessionModalOpen, setIsSessionModalOpen,
    sessionToEdit, setSessionToEdit,
    sessionToDelete, setSessionToDelete,
    deletingSession,
    handleOpenNewSession, handleEditSession, handleSessionSaved, handleDeleteSession,
    appointments, loadingAppointments: loadingAppointments || (!loadedTabs.current.has('citas') && !sectionErrors.citas),
    isAppointmentModalOpen, setIsAppointmentModalOpen, appointmentToEdit,
    handleOpenNewAppointment, handleEditAppointment, handleCloseAppointmentModal,
    handleAppointmentSaved, handleAppointmentDeleted, handleAppointmentStatusChange,
    handleSeriesChanged,
    files, loadingFiles: loadingFiles || (!loadedTabs.current.has('archivos') && !sectionErrors.archivos), handleFileUploaded, handleFileDeleted,
    quickNotes, loadingNotes: loadingNotes || (!loadedTabs.current.has('notas') && !sectionErrors.notas), handleNoteCreated, handleNoteUpdated, handleNoteDeleted,
    isEditModalOpen, setIsEditModalOpen,
    toastMessage, setToastMessage, showToast,
  };
}
