import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { patientService } from '../../services/patient.service';
import type { Patient } from '../../types/patient';

export function useAppointmentPatientSearch(
  isOpen: boolean,
  patientId: number | '',
  setPatientId: Dispatch<SetStateAction<number | ''>>,
) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientsLoadError, setPatientsLoadError] = useState(false);
  const [patientsLoadAttempt, setPatientsLoadAttempt] = useState(0);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientListOpen, setPatientListOpen] = useState(false);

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

  return {
    patients, loadingPatients, patientsLoadError, setPatientsLoadAttempt,
    patientSearch, setPatientSearch, setPatientListOpen, filteredPatients, showPatientResults,
    selectedPatientName, handlePatientSearchChange, handleSelectPatient, togglePatientList,
  };
}
