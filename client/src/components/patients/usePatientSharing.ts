import { useCallback, useEffect, useState } from 'react';
import { patientService } from '../../services/patient.service';
import type { Patient, PatientSharingInfo } from '../../types/patient';

type BusyAction = 'share' | 'transfer' | 'revoke' | null;
type SharingTab = 'share' | 'transfer';

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

interface PatientSharingOptions {
  isOpen: boolean;
  patient: Patient;
  onPatientUpdated: (patient: Patient) => void;
  onNotify: (message: string) => void;
}

export function usePatientSharing({ isOpen, patient, onPatientUpdated, onNotify }: PatientSharingOptions) {
  const [info, setInfo] = useState<PatientSharingInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [shareTherapistId, setShareTherapistId] = useState('');
  const [transferTherapistId, setTransferTherapistId] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [pendingRevokeId, setPendingRevokeId] = useState<number | null>(null);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [activeTab, setActiveTab] = useState<SharingTab>('share');

  const loadSharingInfo = useCallback(async () => {
    setLoadingInfo(true);
    setInfoError(null);
    try {
      const res = await patientService.getSharingInfo(patient.id);
      setInfo(res);
    } catch (err) {
      setInfoError(
        readableError(err, 'No se pudo cargar la información de acceso del paciente.')
      );
    } finally {
      setLoadingInfo(false);
    }
  }, [patient.id]);

  useEffect(() => {
    if (!isOpen) return;
    setActionError(null);
    setShareTherapistId('');
    setTransferTherapistId('');
    setHandoverNotes('');
    setConfirmingTransfer(false);
    setPendingRevokeId(null);
    setActiveTab('share');
    loadSharingInfo();
  }, [isOpen, loadSharingInfo]);

  const currentTherapistId = info ? info.therapist_id : (patient.therapist_id ?? null);
  const currentTherapistName = info ? info.therapist_name : null;
  const shares = info?.shares ?? [];

  const availableForShare = (info?.therapists ?? []).filter(
    (t) => !shares.some((s) => s.therapist_id === t.id) && t.id !== currentTherapistId
  );

  const handleShare = async () => {
    const therapistId = Number(shareTherapistId);
    if (!Number.isSafeInteger(therapistId) || therapistId <= 0) {
      setActionError('Selecciona un terapeuta para compartir el expediente.');
      return;
    }
    setBusy('share');
    setActionError(null);
    try {
      const result = await patientService.share(patient.id, therapistId);
      onNotify(result.message || 'Paciente compartido correctamente.');
      setShareTherapistId('');
      await loadSharingInfo();
    } catch (err) {
      setActionError(readableError(err, 'No se pudo compartir el paciente.'));
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async (therapistId: number) => {
    setBusy('revoke');
    setActionError(null);
    try {
      const result = await patientService.revokeShare(patient.id, therapistId);
      onNotify(result.message || 'Acceso compartido revocado correctamente.');
      setPendingRevokeId(null);
      await loadSharingInfo();
    } catch (err) {
      setActionError(readableError(err, 'No se pudo revocar el acceso compartido.'));
    } finally {
      setBusy(null);
    }
  };

  const handleTransfer = async () => {
    const therapistId = Number(transferTherapistId);
    if (!Number.isSafeInteger(therapistId) || therapistId <= 0) {
      setActionError('Selecciona el terapeuta que será el nuevo titular del expediente.');
      return;
    }
    setBusy('transfer');
    setActionError(null);
    try {
      const result = await patientService.transfer(patient.id, therapistId, handoverNotes);
      onPatientUpdated(result.patient);
      onNotify(result.message || 'Paciente transferido correctamente.');
      setTransferTherapistId('');
      setHandoverNotes('');
      setConfirmingTransfer(false);
      await loadSharingInfo();
    } catch (err) {
      setActionError(readableError(err, 'No se pudo transferir el paciente.'));
    } finally {
      setBusy(null);
    }
  };

  return {
    info, loadingInfo, infoError, actionError, setActionError,
    shareTherapistId, setShareTherapistId, transferTherapistId, setTransferTherapistId,
    handoverNotes, setHandoverNotes, confirmingTransfer, setConfirmingTransfer,
    pendingRevokeId, setPendingRevokeId, busy, activeTab, setActiveTab,
    loadSharingInfo, currentTherapistId, currentTherapistName, shares, availableForShare,
    handleShare, handleRevoke, handleTransfer,
  };
}
