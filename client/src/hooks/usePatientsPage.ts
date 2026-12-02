import { useEffect, useState, useMemo } from 'react';
import { patientService } from '../services/patient.service';
import type { Patient } from '../types/patient';

export type SortBy = 'name_asc' | 'name_desc' | 'recent';
export type FilterMode = 'all' | 'with_phone' | 'with_history';

export function usePatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('name_asc');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [patientToEdit, setPatientToEdit] = useState<Patient | null>(null);

  const [patientToDelete, setPatientToDelete] = useState<Patient | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchPatients = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await patientService.getAll();
      setPatients(data);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los pacientes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPatients(); }, []);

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

  const handleDelete = async () => {
    if (!patientToDelete) return;
    setDeleting(true);
    try {
      await patientService.delete(patientToDelete.id);
      setPatients((prev) => prev.filter((p) => p.id !== patientToDelete.id));
      showToast('Paciente eliminado correctamente.');
      setPatientToDelete(null);
    } catch (err: any) {
      showToast(err?.message || 'No se pudo eliminar al paciente.');
    } finally {
      setDeleting(false);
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
        if (filterMode === 'with_phone') return Boolean(p.phone);
        if (filterMode === 'with_history') return Boolean(p.medical_history);
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name_asc') return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
        if (sortBy === 'name_desc') return `${b.last_name} ${b.first_name}`.localeCompare(`${a.last_name} ${a.first_name}`);
        if (sortBy === 'recent') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return 0;
      });
  }, [patients, searchQuery, sortBy, filterMode]);

  return {
    patients,
    filteredPatients,
    loading,
    error,
    fetchPatients,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    filterMode,
    setFilterMode,
    isModalOpen,
    setIsModalOpen,
    patientToEdit,
    handleOpenCreateModal,
    handleOpenEditModal,
    handlePatientSaved,
    patientToDelete,
    setPatientToDelete,
    deleting,
    handleDelete,
    toastMessage,
    setToastMessage,
  };
}
