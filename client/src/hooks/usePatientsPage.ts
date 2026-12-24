import { useEffect, useState, useMemo } from 'react';
import { patientService } from '../services/patient.service';
import type { Patient } from '../types/patient';
import { useAuth } from '../contexts/AuthContext';

export type SortBy = 'last_consultation' | 'nearest_appointment' | 'name_asc' | 'name_desc' | 'recent';
export type PatientView = 'active' | 'archived';

const sortOptions: SortBy[] = ['last_consultation', 'nearest_appointment', 'recent', 'name_asc', 'name_desc'];

function readPatientSort(key: string): SortBy {
  try {
    const stored = localStorage.getItem(key);
    return sortOptions.includes(stored as SortBy) ? stored as SortBy : 'last_consultation';
  } catch {
    return 'last_consultation';
  }
}

export function usePatientsPage() {
  const { user } = useAuth();
  const sortStorageKey = `patients:sort:${user?.id ?? 'guest'}`;
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<PatientView>('active');

  const [searchQuery, setSearchQuery] = useState('');
  const [sortPreference, setSortPreference] = useState(() => ({
    key: sortStorageKey,
    value: readPatientSort(sortStorageKey),
  }));
  const sortBy = sortPreference.key === sortStorageKey ? sortPreference.value : readPatientSort(sortStorageKey);
  const setSortBy = (value: SortBy) => {
    setSortPreference({ key: sortStorageKey, value });
    try {
      localStorage.setItem(sortStorageKey, value);
    } catch {
      // La ordenación sigue disponible durante esta visita.
    }
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [patientToEdit, setPatientToEdit] = useState<Patient | null>(null);

  const [patientToArchive, setPatientToArchive] = useState<Patient | null>(null);
  const [archiving, setArchiving] = useState(false);

  const [patientToPurge, setPatientToPurge] = useState<Patient | null>(null);
  const [purging, setPurging] = useState(false);

  const [restoringId, setRestoringId] = useState<number | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchPatients = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await patientService.getAll({ status: viewMode });
      setPatients(data);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los pacientes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPatients(); }, [viewMode]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const handleOpenCreateModal = () => { setPatientToEdit(null); setIsModalOpen(true); };
  const handleOpenEditModal = (patient: Patient) => { setPatientToEdit(patient); setIsModalOpen(true); };

  const handlePatientSaved = (saved: Patient) => {
    if (patientToEdit) {
      setPatients((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      showToast(`Expediente de ${saved.first_name} ${saved.last_name} actualizado con éxito.`);
    } else {
      setPatients((prev) => [saved, ...prev]);
      showToast(`Paciente ${saved.first_name} ${saved.last_name} registrado con éxito.`);
    }
  };

  const handleArchive = async () => {
    if (!patientToArchive) return;
    setArchiving(true);
    try {
      await patientService.archive(patientToArchive.id);
      setPatients((prev) => prev.filter((p) => p.id !== patientToArchive.id));
      showToast(`Paciente ${patientToArchive.first_name} ${patientToArchive.last_name} archivado. Puedes restaurarlo desde la papelera.`);
      setPatientToArchive(null);
    } catch (err: any) {
      showToast(err?.message || 'No se pudo archivar al paciente.');
    } finally {
      setArchiving(false);
    }
  };

  const handleRestore = async (patient: Patient) => {
    setRestoringId(patient.id);
    try {
      const { patient: restored } = await patientService.restore(patient.id);
      setPatients((prev) => prev.filter((p) => p.id !== restored.id));
      showToast(`Paciente ${restored.first_name} ${restored.last_name} restaurado con éxito.`);
    } catch (err: any) {
      showToast(err?.message || 'No se pudo restaurar al paciente.');
    } finally {
      setRestoringId(null);
    }
  };

  const handlePurge = async () => {
    if (!patientToPurge) return;
    setPurging(true);
    try {
      await patientService.purge(patientToPurge.id);
      setPatients((prev) => prev.filter((p) => p.id !== patientToPurge.id));
      showToast('Paciente eliminado definitivamente.');
      setPatientToPurge(null);
    } catch (err: any) {
      showToast(err?.message || 'No se pudo eliminar definitivamente al paciente.');
    } finally {
      setPurging(false);
    }
  };

  const normalizedSearchQuery = searchQuery.toLowerCase().trim();

  const filteredPatients = useMemo(() => {
    return patients
      .filter((p) => {
        const matchesSearch =
          !normalizedSearchQuery ||
          `${p.first_name} ${p.last_name}`.toLowerCase().includes(normalizedSearchQuery);
        return matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'last_consultation') {
          const aDate = a.last_session_date ? new Date(a.last_session_date).getTime() : 0;
          const bDate = b.last_session_date ? new Date(b.last_session_date).getTime() : 0;
          return bDate - aDate || `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
        }
        if (sortBy === 'nearest_appointment') {
          const aDate = a.next_appointment_date ? new Date(a.next_appointment_date).getTime() : Number.POSITIVE_INFINITY;
          const bDate = b.next_appointment_date ? new Date(b.next_appointment_date).getTime() : Number.POSITIVE_INFINITY;
          return aDate - bDate || `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
        }
        if (sortBy === 'name_asc') return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
        if (sortBy === 'name_desc') return `${b.last_name} ${b.first_name}`.localeCompare(`${a.last_name} ${a.first_name}`);
        if (sortBy === 'recent') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return 0;
      });
  }, [patients, normalizedSearchQuery, sortBy]);

  return {
    patients,
    filteredPatients,
    loading,
    error,
    fetchPatients,
    viewMode,
    setViewMode,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    isModalOpen,
    setIsModalOpen,
    patientToEdit,
    handleOpenCreateModal,
    handleOpenEditModal,
    handlePatientSaved,
    patientToArchive,
    setPatientToArchive,
    archiving,
    handleArchive,
    patientToPurge,
    setPatientToPurge,
    purging,
    handlePurge,
    restoringId,
    handleRestore,
    toastMessage,
    setToastMessage,
  };
}
