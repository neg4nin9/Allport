import { useEffect, useState } from 'react';
import { patientService } from '../services/patient.service';
import { sessionService } from '../services/session.service';
import type {
  Patient,
  PatientAppointment,
  PatientFile,
  QuickNote,
} from '../types/patient';
import type { SessionItem } from '../types/session';
import type { Appointment } from '../types/appointment';

export type TabType = 'expediente' | 'citas' | 'archivos' | 'notas' | 'objetivos' | 'historial';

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

  const [files, setFiles] = useState<PatientFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [quickNotes, setQuickNotes] = useState<QuickNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);

  const [isMarginDrawerOpen, setIsMarginDrawerOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch patient
  useEffect(() => {
    if (isNaN(patientId) || patientId <= 0) {
      setPatientError('ID de paciente no válido.');
      setLoadingPatient(false);
      return;
    }
    setLoadingPatient(true);
    setPatientError(null);
    patientService
      .getById(patientId)
      .then(setPatient)
      .catch((err: any) => setPatientError(err?.message || 'Error al cargar los datos del paciente.'))
      .finally(() => setLoadingPatient(false));
  }, [patientId]);

  // Fetch tab content
  useEffect(() => {
    if (!patientId || isNaN(patientId)) return;
    if (activeTab === 'expediente') {
      setLoadingSessions(true);
      patientService
        .getSessions(patientId)
        .then((res) => setSessions(res.data || []))
        .catch((err) => console.error('Error fetching sessions:', String(err?.message ?? err).replace(/[\r\n\t\x00-\x1F\x7F[\]]/g, ' ')))
        .finally(() => setLoadingSessions(false));
    } else if (activeTab === 'citas') {
      loadAppointments();
    } else if (activeTab === 'archivos') {
      loadFiles();
    } else if (activeTab === 'notas') {
      loadQuickNotes();
    }
  }, [patientId, activeTab]);

  const loadAppointments = async () => {
    if (!patientId || isNaN(patientId)) return;
    setLoadingAppointments(true);
    try {
      const res: any = await patientService.getAppointments(patientId);
      setAppointments(res?.data ?? res ?? []);
    } catch (err: any) {
      console.error('Error fetching appointments:', String(err?.message ?? err).replace(/[\r\n\t\x00-\x1F\x7F[\]]/g, ' '));
    } finally {
      setLoadingAppointments(false);
    }
  };

  const loadFiles = async () => {
    if (!patientId || isNaN(patientId)) return;
    setLoadingFiles(true);
    try {
      const res: any = await patientService.getFiles(patientId);
      setFiles(res?.data ?? res ?? []);
    } catch (err) {
      console.error('Error fetching files:', err);
    } finally {
      setLoadingFiles(false);
    }
  };

  const loadQuickNotes = async () => {
    if (!patientId || isNaN(patientId)) return;
    setLoadingNotes(true);
    try {
      const res: any = await patientService.getQuickNotes(patientId);
      setQuickNotes(res?.data ?? res ?? []);
    } catch (err) {
      console.error('Error fetching quick notes:', err);
    } finally {
      setLoadingNotes(false);
    }
  };

  // Preload notes & files for tab counts and margin drawer
  useEffect(() => {
    if (patientId && !isNaN(patientId)) {
      loadFiles();
      loadQuickNotes();
    }
  }, [patientId]);

  // File handlers
  const handleFileUploaded = (file: PatientFile) => setFiles((prev) => [file, ...prev]);
  const handleFileDeleted = (fileId: number) => setFiles((prev) => prev.filter((f) => f.id !== fileId));

  // Note handlers
  const handleNoteCreated = (note: QuickNote) => setQuickNotes((prev) => [note, ...prev]);
  const handleNoteUpdated = (note: QuickNote) =>
    setQuickNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)));
  const handleNoteDeleted = (noteId: number) =>
    setQuickNotes((prev) => prev.filter((n) => n.id !== noteId));

  // Session handlers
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

  const handleAppointmentSaved = (saved: Appointment) => {
    setIsAppointmentModalOpen(false);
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
      created_at: saved.created_at,
    };
    setAppointments((prev) => {
      const exists = prev.some((a) => a.id === appt.id);
      return exists ? prev.map((a) => (a.id === appt.id ? appt : a)) : [appt, ...prev];
    });
    showToast('Cita agendada exitosamente.');
  };

  const handleSeriesChanged = () => {
    setIsAppointmentModalOpen(false);
    loadAppointments();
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
    } catch (err: any) {
      showToast(err?.message || 'Error al eliminar la sesión clínica.');
    } finally {
      setDeletingSession(false);
    }
  };

  return {
    // Patient
    patient, setPatient, loadingPatient, patientError,
    // Tabs
    activeTab, setActiveTab,
    // Sessions
    sessions, loadingSessions,
    isSessionModalOpen, setIsSessionModalOpen,
    sessionToEdit, setSessionToEdit,
    sessionToDelete, setSessionToDelete,
    deletingSession,
    handleOpenNewSession, handleEditSession, handleSessionSaved, handleDeleteSession,
    // Appointments
    appointments, loadingAppointments,
    isAppointmentModalOpen, setIsAppointmentModalOpen,
    handleAppointmentSaved, handleSeriesChanged,
    // Files
    files, loadingFiles, handleFileUploaded, handleFileDeleted,
    // Notes
    quickNotes, loadingNotes, handleNoteCreated, handleNoteUpdated, handleNoteDeleted,
    // UI
    isMarginDrawerOpen, setIsMarginDrawerOpen,
    isEditModalOpen, setIsEditModalOpen,
    toastMessage, setToastMessage, showToast,
  };
}
