import { useCallback, useEffect, useState } from 'react';
import {
  X, Users, Share2, ArrowRightLeft, AlertCircle, ShieldCheck,
  Loader2, UserMinus, UserCheck,
} from 'lucide-react';
import { patientService } from '../../services/patient.service';
import type { Patient, PatientSharingInfo } from '../../types/patient';
import { useModalFocus } from '../../hooks/useModalFocus';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  onPatientUpdated: (patient: Patient) => void;
  onNotify: (message: string) => void;
  onAccessChanged?: () => void;
}

type BusyAction = 'share' | 'transfer' | 'revoke' | null;
type SharingTab = 'share' | 'transfer';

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
  onAccessChanged,
}: Props) {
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

  const requestClose = () => {
    if (busy) return;
    const hasPendingChanges = Boolean(
      shareTherapistId || transferTherapistId || handoverNotes ||
      confirmingTransfer || pendingRevokeId
    );
    if (hasPendingChanges && !window.confirm('Hay una selección o confirmación pendiente. ¿Cerrar de todas formas?')) {
      return;
    }
    onClose();
  };

  const dialogRef = useModalFocus<HTMLDivElement>(isOpen, requestClose);

  if (!isOpen) return null;

  const currentTherapistId = info ? info.therapist_id : (patient.therapist_id ?? null);
  const currentTherapistName = info ? info.therapist_name : null;
  const shares = info?.shares ?? [];

  const availableForShare = (info?.therapists ?? []).filter(
    (t) => !shares.some((s) => s.therapist_id === t.id) && t.id !== currentTherapistId
  );
  const availableForTransfer = (info?.therapists ?? []).filter(
    (t) => t.id !== currentTherapistId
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
      setInfo((current) =>
        current
          ? { ...current, shares: [...current.shares.filter((share) => share.therapist_id !== therapistId), result.share] }
          : current
      );
      onAccessChanged?.();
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
      setInfo((current) =>
        current
          ? { ...current, shares: current.shares.filter((share) => share.therapist_id !== therapistId) }
          : current
      );
      onAccessChanged?.();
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
      onAccessChanged?.();
    } catch (err) {
      setActionError(readableError(err, 'No se pudo transferir el paciente.'));
    } finally {
      setBusy(null);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'w-full appearance-none rounded-md border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-faint';
  const sectionRule = 'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]"
      onClick={requestClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-sharing-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <Users className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                Expediente clínico
              </p>
              <h3
                id="patient-sharing-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                Acceso y Titularidad
              </h3>
              <p className="mt-1 truncate text-[13px] leading-relaxed text-ink-muted">
                {patient.first_name} {patient.last_name}
                <span className="ml-2 font-mono text-[11px] tabular-nums text-ink-faint">
                  #{patient.id}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={Boolean(busy)}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 border-b border-line px-6">
          <div role="tablist" aria-label="Acceso y titularidad" className="flex gap-1">
            {([
              { id: 'share', label: 'Compartir', icon: Share2 },
              { id: 'transfer', label: 'Transferir', icon: ArrowRightLeft },
            ] as const).map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`patient-sharing-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`patient-sharing-panel-${tab.id}`}
                  disabled={Boolean(busy)}
                  onClick={() => { setActiveTab(tab.id); setActionError(null); }}
                  className={`group -mb-px flex items-center gap-2 border-b-2 px-3 py-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/30 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isActive
                      ? 'border-brand-border text-brand-deep-text'
                      : 'border-transparent text-ink-muted hover:border-line-emphasis hover:text-ink active:bg-surface-muted'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive ? 'text-brand-text' : 'text-ink-faint group-hover:text-ink-muted'
                    }`}
                    strokeWidth={1.75}
                  />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
              <span>{actionError}</span>
            </div>
          )}

          {loadingInfo ? (
            <div className="flex flex-col items-center gap-3 py-10" role="status" aria-live="polite">
              <Loader2 className="h-6 w-6 animate-spin text-brand-text" strokeWidth={1.75} />
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-ghost">
                Cargando accesos del expediente...
              </p>
            </div>
          ) : infoError ? (
            <div
              role="alert"
              className="rounded-md border border-danger-border bg-danger-tint px-4 py-5 text-center"
            >
              <p className="text-sm text-danger-text">{infoError}</p>
              <button
                type="button"
                onClick={loadSharingInfo}
                className="mt-3 inline-flex items-center gap-2 rounded-md border border-brand-border/40 bg-surface px-3 py-1.5 text-xs font-medium text-brand-deep-text transition-colors hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <div
              role="tabpanel"
              id={`patient-sharing-panel-${activeTab}`}
              aria-labelledby={`patient-sharing-tab-${activeTab}`}
              className="space-y-6"
            >
              {activeTab === 'share' ? (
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
                <div className="flex items-center gap-3 rounded-md border border-line bg-surface-raised px-3.5 py-3">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface text-brand-text">
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">
                      {therapistLabel(currentTherapistName, currentTherapistId)}
                    </p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-ghost">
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
                    aria-describedby="share-availability"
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
                    aria-describedby={!shareTherapistId ? 'share-availability' : undefined}
                    className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-emphasis disabled:bg-surface-chip disabled:text-ink-ghost"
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
                  <p id="share-availability" className="mt-2 text-xs text-ink-ghost">
                    No hay otros terapeutas disponibles para compartir este expediente.
                  </p>
                )}
                {availableForShare.length > 0 && !shareTherapistId && (
                  <p id="share-availability" className="mt-2 text-xs text-ink-ghost">
                    Selecciona un terapeuta para habilitar la opción de compartir.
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
                  <span className="ml-auto rounded border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-ink-soft">
                    {shares.length}
                  </span>
                </div>

                {shares.length === 0 ? (
                  <div className="rounded-md border border-dashed border-line-emphasis bg-surface px-4 py-5 text-center">
                    <UserCheck className="mx-auto h-5 w-5 text-ink-faint" strokeWidth={1.75} />
                    <p className="mt-2 text-sm text-ink-muted">
                      Este expediente todavía no se comparte con otros terapeutas.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {shares.map((share) => (
                      <li
                        key={share.id}
                        className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-line bg-success-tint text-brand-text">
                            <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">
                              {therapistLabel(share.therapist_name, share.therapist_id)}
                            </p>
                            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-ghost">
                              Compartido el {new Date(share.created_at).toLocaleDateString('es-MX')}
                            </p>
                          </div>
                        </div>

                        {pendingRevokeId === share.id ? (
                          <div className="flex max-w-[260px] flex-shrink-0 flex-col items-end gap-1.5">
                            <p className="text-right text-xs leading-snug text-ink-muted">
                              Revocar el acceso de {therapistLabel(share.therapist_name, share.therapist_id)}.
                              Este terapeuta dejará de ver este expediente.
                            </p>
                            <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRevoke(share.therapist_id)}
                              disabled={busy !== null}
                              className="inline-flex items-center gap-1.5 rounded-md border border-danger-solid-border bg-[#8E3B33] px-2.5 py-1.5 text-xs font-medium text-[#FDFCFA] transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-[#692923] disabled:cursor-not-allowed disabled:border-line-emphasis disabled:bg-surface-chip disabled:text-ink-ghost"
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
                              className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setPendingRevokeId(share.id); setActionError(null); }}
                            disabled={busy !== null}
                            title={`Revocar acceso a ${therapistLabel(share.therapist_name, share.therapist_id)}`}
                            aria-label={`Revocar acceso a ${therapistLabel(share.therapist_name, share.therapist_id)}`}
                            className="flex-shrink-0 rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <UserMinus className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

                </>
              ) : (
                <>
              {/* 01 · Transferir titularidad */}
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    01
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#8E3B33]/60" />
                  <h4 className={sectionLabel}>Transferir titularidad</h4>
                </div>

                <div className="mb-3 flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-2.5 text-[12px] leading-snug text-danger-text">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" strokeWidth={1.75} />
                  <span>
                    La titularidad pasará al terapeuta seleccionado y quedará registrada en la
                    auditoría. El responsable anterior dejará de ser titular y puede perder el acceso,
                    salvo que siga incluido en los accesos compartidos.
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
                  disabled={busy !== null || availableForTransfer.length === 0}
                  className={fieldClass}
                  aria-describedby="transfer-availability"
                >
                  <option value="">Seleccionar terapeuta…</option>
                  {availableForTransfer.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
                {availableForTransfer.length === 0 && (
                  <p id="transfer-availability" className="mt-2 text-xs text-ink-ghost">
                    No hay otro terapeuta activo disponible para recibir la titularidad.
                  </p>
                )}
                {availableForTransfer.length > 0 && !transferTherapistId && (
                  <p id="transfer-availability" className="mt-2 text-xs text-ink-ghost">
                    Selecciona un terapeuta para habilitar la transferencia.
                  </p>
                )}

                <label htmlFor="handover-notes" className={`${labelClass} mt-3`}>
                  Notas de traspaso <span className="normal-case tracking-normal">(opcional)</span>
                </label>
                <textarea
                  id="handover-notes"
                  value={handoverNotes}
                  onChange={(e) => {
                    setHandoverNotes(e.target.value);
                    setActionError(null);
                  }}
                  disabled={busy !== null}
                  rows={4}
                  maxLength={5000}
                  placeholder="Contexto clínico, pendientes o indicaciones relevantes..."
                  className={`${fieldClass} resize-y`}
                />

                {confirmingTransfer ? (
                  <div className="mt-3 rounded-md border border-danger-solid-border/30 bg-surface px-3.5 py-3">
                    <p className="text-[13px] leading-snug text-ink-soft">
                      ¿Confirmar la transferencia a{" "}
                      {therapistLabel(
                        availableForTransfer.find((t) => String(t.id) === transferTherapistId)?.full_name ?? null,
                        Number(transferTherapistId) || null,
                      )}
                      ? {therapistLabel(currentTherapistName, currentTherapistId)} dejará de ser titular
                      y puede perder el acceso al expediente.
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTransfer}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-2 rounded-md border border-danger-solid-border bg-[#8E3B33] px-3.5 py-2 text-xs font-medium text-[#FDFCFA] transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-[#692923] disabled:cursor-not-allowed disabled:border-line-emphasis disabled:bg-surface-chip disabled:text-ink-ghost"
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
                        className="rounded-md border border-line-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink-soft transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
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
                    className="mt-3 inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-danger-text transition-colors hover:border-danger-solid-border/40 hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong disabled:cursor-not-allowed disabled:border-line disabled:text-ink-faint disabled:hover:bg-surface"
                  >
                    <ArrowRightLeft className="h-4 w-4" strokeWidth={1.75} />
                    Transferir paciente
                  </button>
                )}
              </section>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line-soft bg-surface-raised px-6 py-4">
          <button
            type="button"
            onClick={requestClose}
            disabled={Boolean(busy)}
            className="rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
