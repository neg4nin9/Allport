import { useCallback, useEffect, useState } from 'react';
import {
  X, Users, Share2, ArrowRightLeft, AlertCircle, ShieldCheck,
  Loader2, UserMinus, UserCheck,
} from 'lucide-react';
import { patientService } from '../../services/patient.service';
import type { Patient, PatientSharingInfo } from '../../types/patient';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  onPatientUpdated: (patient: Patient) => void;
  onNotify: (message: string) => void;
}

type BusyAction = 'share' | 'transfer' | 'revoke' | null;

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

function therapistLabel(name: string | null, id: number | null): string {
  if (name && name.trim() !== '') return name;
  if (id) return `Terapeuta #${id}`;
  return 'Sin titular asignado';
}

export default function PatientSharingModal({
  isOpen,
  onClose,
  patient,
  onPatientUpdated,
  onNotify,
}: Props) {
  const [info, setInfo] = useState<PatientSharingInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [shareTherapistId, setShareTherapistId] = useState('');
  const [transferTherapistId, setTransferTherapistId] = useState('');
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [pendingRevokeId, setPendingRevokeId] = useState<number | null>(null);
  const [busy, setBusy] = useState<BusyAction>(null);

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
    setConfirmingTransfer(false);
    setPendingRevokeId(null);
    loadSharingInfo();
  }, [isOpen, loadSharingInfo]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;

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
      const result = await patientService.transfer(patient.id, therapistId);
      onPatientUpdated(result.patient);
      onNotify(result.message || 'Paciente transferido correctamente.');
      setTransferTherapistId('');
      setConfirmingTransfer(false);
      await loadSharingInfo();
    } catch (err) {
      setActionError(readableError(err, 'No se pudo transferir el paciente.'));
    } finally {
      setBusy(null);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-[#7A7269]';
  const fieldClass =
    'w-full appearance-none rounded-md border border-[#DDD5C7] bg-[#FDFCFA] px-3 py-2.5 text-sm text-[#2C2824] transition-colors hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20 disabled:cursor-not-allowed disabled:bg-[#F2EEE6] disabled:text-[#A39B91]';
  const sectionRule = 'mb-3 flex items-center gap-2 border-b border-[#EDE9E0] pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#7A7269]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]"
      onClick={() => { if (!busy) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-sharing-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E1D8] px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
              <Users className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A39B91]">
                Expediente clínico
              </p>
              <h3
                id="patient-sharing-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-[#2C2824]"
              >
                Acceso y Titularidad
              </h3>
              <p className="mt-1 truncate text-[13px] leading-relaxed text-[#7A7269]">
                {patient.first_name} {patient.last_name}
                <span className="ml-2 font-mono text-[11px] tabular-nums text-[#A39B91]">
                  #{patient.id}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-[#8A8278] transition-colors hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E6E1D8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3.5 py-3 text-[13px] leading-snug text-[#8E3B33]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
              <span>{actionError}</span>
            </div>
          )}

          {loadingInfo ? (
            <div className="flex flex-col items-center gap-3 py-10" role="status" aria-live="polite">
              <Loader2 className="h-6 w-6 animate-spin text-[#3F5E4D]" strokeWidth={1.75} />
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#8A8278]">
                Cargando accesos del expediente...
              </p>
            </div>
          ) : infoError ? (
            <div
              role="alert"
              className="rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-4 py-5 text-center"
            >
              <p className="text-sm text-[#8E3B33]">{infoError}</p>
              <button
                type="button"
                onClick={loadSharingInfo}
                className="mt-3 inline-flex items-center gap-2 rounded-md border border-[#3F5E4D]/40 bg-[#FDFCFA] px-3 py-1.5 text-xs font-medium text-[#2E4739] transition-colors hover:bg-[#EFF4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <>
              {/* 01 · Titular actual */}
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    01
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                  <h4 className={sectionLabel}>Titular actual</h4>
                </div>
                <div className="flex items-center gap-3 rounded-md border border-[#E6E1D8] bg-[#F7F4EE] px-3.5 py-3">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#FDFCFA] text-[#3F5E4D]">
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2C2824]">
                      {therapistLabel(currentTherapistName, currentTherapistId)}
                    </p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                      {currentTherapistId ? `Terapeuta responsable · ID ${currentTherapistId}` : 'Expediente sin titular'}
                    </p>
                  </div>
                </div>
              </section>

              {/* 02 · Compartir acceso */}
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    02
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                  <h4 className={sectionLabel}>Compartir acceso</h4>
                </div>
                <label htmlFor="share-therapist" className={labelClass}>
                  Terapeuta con acceso de co-atención
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    id="share-therapist"
                    value={shareTherapistId}
                    onChange={(e) => { setShareTherapistId(e.target.value); setActionError(null); }}
                    disabled={busy !== null || availableForShare.length === 0}
                    className={fieldClass}
                  >
                    <option value="">Seleccionar terapeuta…</option>
                    {availableForShare.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleShare}
                    disabled={busy !== null || !shareTherapistId}
                    className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-[#C9C2B8] disabled:bg-[#D8D3C9] disabled:text-[#8A8278]"
                  >
                    {busy === 'share' ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <Share2 className="h-4 w-4" strokeWidth={1.75} />
                    )}
                    Compartir
                  </button>
                </div>
                {availableForShare.length === 0 && (
                  <p className="mt-2 text-xs italic text-[#8A8278]">
                    No hay otros terapeutas disponibles para compartir este expediente.
                  </p>
                )}
              </section>

              {/* 03 · Accesos compartidos */}
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    03
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                  <h4 className={sectionLabel}>Accesos compartidos</h4>
                  <span className="ml-auto rounded border border-[#E6E1D8] bg-[#F2EEE6] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#5C554E]">
                    {shares.length}
                  </span>
                </div>

                {shares.length === 0 ? (
                  <div className="rounded-md border border-dashed border-[#D5CEC2] bg-[#FCFAF6] px-4 py-5 text-center">
                    <UserCheck className="mx-auto h-5 w-5 text-[#A39B91]" strokeWidth={1.75} />
                    <p className="mt-2 text-sm text-[#7A7269]">
                      Este expediente todavía no se comparte con otros terapeutas.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {shares.map((share) => (
                      <li
                        key={share.id}
                        className="flex items-center justify-between gap-3 rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#EFF4F0] text-[#3F5E4D]">
                            <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#2C2824]">
                              {therapistLabel(share.therapist_name, share.therapist_id)}
                            </p>
                            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A8278]">
                              Compartido el {new Date(share.created_at).toLocaleDateString('es-MX')}
                            </p>
                          </div>
                        </div>

                        {pendingRevokeId === share.id ? (
                          <div className="flex flex-shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRevoke(share.therapist_id)}
                              disabled={busy !== null}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#8E3B33] bg-[#8E3B33] px-2.5 py-1.5 text-xs font-medium text-[#FDFCFA] transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#692923] disabled:cursor-not-allowed disabled:border-[#C9C2B8] disabled:bg-[#D8D3C9] disabled:text-[#8A8278]"
                            >
                              {busy === 'revoke' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                              ) : (
                                <UserMinus className="h-3.5 w-3.5" strokeWidth={1.75} />
                              )}
                              Revocar
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingRevokeId(null)}
                              disabled={busy !== null}
                              className="rounded-md border border-[#DDD5C7] bg-[#FDFCFA] px-2.5 py-1.5 text-xs font-medium text-[#5C554E] transition-colors hover:bg-[#F2EEE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setPendingRevokeId(share.id); setActionError(null); }}
                            disabled={busy !== null}
                            title={`Revocar acceso a ${therapistLabel(share.therapist_name, share.therapist_id)}`}
                            aria-label={`Revocar acceso a ${therapistLabel(share.therapist_name, share.therapist_id)}`}
                            className="flex-shrink-0 rounded-md p-1.5 text-[#8A8278] transition-colors hover:bg-[#F9ECEA] hover:text-[#8E3B33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#F4E1DE] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <UserMinus className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* 04 · Transferir titularidad */}
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    04
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#8E3B33]/60" />
                  <h4 className={sectionLabel}>Transferir titularidad</h4>
                </div>

                <div className="mb-3 flex items-start gap-2.5 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3.5 py-2.5 text-[12px] leading-snug text-[#8E3B33]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" strokeWidth={1.75} />
                  <span>
                    La titularidad pasará al terapeuta seleccionado y quedará registrada en la
                    auditoría del expediente.
                  </span>
                </div>

                <label htmlFor="transfer-therapist" className={labelClass}>
                  Nuevo terapeuta titular
                </label>
                <select
                  id="transfer-therapist"
                  value={transferTherapistId}
                  onChange={(e) => {
                    setTransferTherapistId(e.target.value);
                    setConfirmingTransfer(false);
                    setActionError(null);
                  }}
                  disabled={busy !== null || (info?.therapists.length ?? 0) === 0}
                  className={fieldClass}
                >
                  <option value="">Seleccionar terapeuta…</option>
                  {(info?.therapists ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>

                {confirmingTransfer ? (
                  <div className="mt-3 rounded-md border border-[#8E3B33]/30 bg-[#FDFCFA] px-3.5 py-3">
                    <p className="text-[13px] leading-snug text-[#5C554E]">
                      ¿Confirmas la transferencia de este expediente? El acceso compartido redundante
                      será retirado automáticamente.
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTransfer}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-2 rounded-md border border-[#8E3B33] bg-[#8E3B33] px-3.5 py-2 text-xs font-medium text-[#FDFCFA] transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#692923] disabled:cursor-not-allowed disabled:border-[#C9C2B8] disabled:bg-[#D8D3C9] disabled:text-[#8A8278]"
                      >
                        {busy === 'transfer' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                        ) : (
                          <ArrowRightLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                        Confirmar transferencia
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingTransfer(false)}
                        disabled={busy !== null}
                        className="rounded-md border border-[#DDD5C7] bg-[#FDFCFA] px-3.5 py-2 text-xs font-medium text-[#5C554E] transition-colors hover:bg-[#F2EEE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!transferTherapistId) {
                        setActionError('Selecciona el terapeuta que será el nuevo titular del expediente.');
                        return;
                      }
                      setActionError(null);
                      setConfirmingTransfer(true);
                    }}
                    disabled={busy !== null || !transferTherapistId}
                    className="mt-3 inline-flex items-center gap-2 rounded-md border border-[#DDD5C7] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#8E3B33] transition-colors hover:border-[#8E3B33]/40 hover:bg-[#F9ECEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#F4E1DE] disabled:cursor-not-allowed disabled:border-[#E6E1D8] disabled:text-[#A39B91] disabled:hover:bg-[#FDFCFA]"
                  >
                    <ArrowRightLeft className="h-4 w-4" strokeWidth={1.75} />
                    Transferir paciente
                  </button>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#EDE9E0] bg-[#F7F4EE] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            className="rounded-md border border-[#DDD5C7] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#5C554E] transition-colors hover:border-[#C9C0B1] hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E6E1D8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
