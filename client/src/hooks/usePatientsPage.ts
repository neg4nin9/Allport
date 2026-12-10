import { useEffect, useState, useMemo } from 'react';
import { patientService } from '../services/patient.service';
import type { Patient } from '../types/patient';

export type SortBy = 'name_asc' | 'name_desc' | 'recent';
export type FilterMode = 'all' | 'with_phone' | 'with_history';
export type PatientView = 'active' | 'archived';

const FILTERS_STORAGE_KEY = 'allport.patients.filters';

interface StoredFilters {
  viewMode: PatientView;
  searchQuery: string;
  sortBy: SortBy;
  filterMode: FilterMode;
}

const DEFAULT_FILTERS: StoredFilters = {
  viewMode: 'active',
  searchQuery: '',
  sortBy: 'name_asc',
  filterMode: 'all',
};

/** Recupera búsqueda y filtros al volver desde el detalle de un paciente. */
function readStoredFilters(): StoredFilters {
  if (typeof window === 'undefined') return DEFAULT_FILTERS;
  try {
    const raw = window.sessionStorage.getItem(FILTERS_STORAGE_KEY);
    if (!raw) return DEFAULT_FILTERS;
    const parsed = JSON.parse(raw) as Partial<StoredFilters>;
    return {
      viewMode: parsed.viewMode === 'archived' ? 'archived' : 'active',
      searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      sortBy:
        parsed.sortBy === 'name_desc' || parsed.sortBy === 'recent'
          ? parsed.sortBy
          : 'name_asc',
      filterMode:
        parsed.filterMode === 'with_phone' || parsed.filterMode === 'with_history'
          ? parsed.filterMode
          : 'all',
    };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export function usePatientsPage() {
  const [storedFilters] = useState<StoredFilters>(readStoredFilters);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<PatientView>(storedFilters.viewMode);

  const [searchQuery, setSearchQuery] = useState(storedFilters.searchQuery);
  const [sortBy, setSortBy] = useState<SortBy>(storedFilters.sortBy);
  const [filterMode, setFilterMode] = useState<FilterMode>(storedFilters.filterMode);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        FILTERS_STORAGE_KEY,
        JSON.stringify({ viewMode, searchQuery, sortBy, filterMode }),
      );
    } catch {
      // Si el almacenamiento no está disponible, se mantiene solo en memoria.
    }
  }, [viewMode, searchQuery, sortBy, filterMode]);

  const clearFilters = () => {
    setSearchQuery('');
    setFilterMode('all');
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
    setTimeout(() => setToastMessage(null), 4000);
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
      showToast(`Expediente de ${patientToPurge.first_name} ${patientToPurge.last_name} eliminado definitivamente.`);
      setPatientToPurge(null);
    } catch (err: any) {
      showToast(err?.message || 'No se pudo eliminar definitivamente al paciente.');
    } finally {
      setPurging(false);
    }
  };

  const filteredPatients = useMemo(() => {
    return patients
      .filter((p) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !query ||
          `${p.first_name} ${p.last_name}`.toLowerCase().includes(query) ||
          (p.phone && p.phone.toLowerCase().includes(query)) ||
          (p.email && p.email.toLowerCase().includes(query));
        if (!matchesSearch) return false;
        // Los filtros clínicos del directorio no se aplican a la papelera.
        if (viewMode === 'active' && filterMode === 'with_phone') return Boolean(p.phone);
        if (viewMode === 'active' && filterMode === 'with_history') return Boolean(p.medical_history);
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name_asc') return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
        if (sortBy === 'name_desc') return `${b.last_name} ${b.first_name}`.localeCompare(`${a.last_name} ${a.first_name}`);
        if (sortBy === 'recent') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return 0;
      });
  }, [patients, searchQuery, sortBy, filterMode, viewMode]);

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
    filterMode,
    setFilterMode,
    clearFilters,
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
