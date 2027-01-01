import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftIcon as ArrowLeft, PhoneIcon as Phone, EnvelopeSimpleIcon as EnvelopeSimple, FileTextIcon as FileText, WarningCircleIcon as WarningCircle, PencilSimpleIcon as PencilSimple, PlusIcon as Plus, UsersIcon as Users, ArchiveIcon as Archive, ArrowUUpLeftIcon as ArrowUUpLeft, WarningIcon as Warning, DownloadSimpleIcon as DownloadSimple, DotsThreeIcon as DotsThree, CaretDownIcon as CaretDown } from '@phosphor-icons/react';
import { usePatientDetail, type TabType } from '../../hooks/usePatientDetail';
import { patientService } from '../../services/patient.service';
import { exportService } from '../../services/exportService';
import DeleteConfirmDialog from '../../components/patients/DeleteConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import {
  PatientModal, QuickNotesManager, AttachmentsManager,
  AppointmentsTab, DeleteSessionDialog, TabNav,
  PatientSharingModal, PatientAuditLog, GoalsSection,
} from '../../components/patients';
import { SessionModal, SessionTimeline } from '../../components/sessions';
import { AppointmentModal } from '../../components/calendar';
import Toast from '../../components/ui/Toast';
import { usePageMeta } from '../../hooks/usePageMeta';
import { LoadingStatus } from '../../components/ui/Loading';
import { formatDate } from '../../utils/dateFormat';
import { usePresence } from '../../hooks/usePresence';

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const patientId = Number(id);
  const { user } = useAuth();
  const [isSharingModalOpen, setIsSharingModalOpen] = useState(false);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [goalsCount, setGoalsCount] = useState(0);
  const [visitedGoalsPatientId, setVisitedGoalsPatientId] = useState<number | null>(null);
  const goalsCountVersion = useRef(0);
  const updateGoalsCount = useCallback((count: number) => {
    goalsCountVersion.current += 1;
    setGoalsCount(count);
  }, []);

  useEffect(() => {
    let current = true;
    const version = ++goalsCountVersion.current;
    setGoalsCount(0);
    if (!Number.isFinite(patientId) || patientId <= 0) return;
    patientService.getGoals(patientId).then((goals) => {
      if (current && goalsCountVersion.current === version) setGoalsCount(goals.length);
    }).catch(() => {
      // GoalsSection handles errors when the tab is opened.
    });
    return () => { current = false; };
  }, [patientId]);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [showPersonalDetails, setShowPersonalDetails] = useState(false);
  const [isMedicalHistoryExpanded, setIsMedicalHistoryExpanded] = useState(false);
  const actionsPresence = usePresence(actionsOpen, 120);
  const medicalHistoryPresence = usePresence(isMedicalHistoryExpanded, 260);
  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsButtonRef = useRef<HTMLButtonElement>(null);
  const tabNavRef = useRef<HTMLDivElement>(null);
  const tabChangePending = useRef(false);

  const {
    patient, setPatient, loadingPatient, patientError,
    activeTab, setActiveTab,
    sessions, loadingSessions,
    isSessionModalOpen, setIsSessionModalOpen,
    sessionToEdit, setSessionToEdit,
    sessionToDelete, setSessionToDelete,
    deletingSession,
    handleOpenNewSession, handleEditSession, handleSessionSaved, handleDeleteSession,
    appointments, loadingAppointments,
    isAppointmentModalOpen, appointmentToEdit,
    handleOpenNewAppointment, handleEditAppointment, handleCloseAppointmentModal,
    handleAppointmentSaved, handleAppointmentDeleted, handleAppointmentStatusChange,
    handleSeriesChanged,
    files, loadingFiles, handleFileUploaded, handleFileDeleted,
    quickNotes, loadingNotes, handleNoteCreated, handleNoteUpdated, handleNoteDeleted,
    sectionErrors, retrySections,
    isEditModalOpen, setIsEditModalOpen,
    toastMessage, setToastMessage, showToast,
  } = usePatientDetail(patientId);

  useEffect(() => {
    if (activeTab === 'objetivos') setVisitedGoalsPatientId(patientId);
  }, [activeTab, patientId]);

  useEffect(() => {
    setIsMedicalHistoryExpanded(false);
  }, [patientId]);

  const canViewAudit = Boolean(user && patient && (user.role === 'admin' || user.id === patient.therapist_id));
  const requestedTab = searchParams.get('tab');
  useEffect(() => {
    const tabs: TabType[] = ['expediente', 'citas', 'archivos', 'notas', 'objetivos'];
    if (canViewAudit) tabs.push('historial');
    setActiveTab(tabs.find((tab) => tab === requestedTab) ?? 'expediente');
  }, [requestedTab, patientId, canViewAudit, setActiveTab]);

  useEffect(() => {
    if (!actionsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!actionsRef.current?.contains(event.target as Node)) setActionsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActionsOpen(false);
        actionsButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [actionsOpen]);

  const changeTab = (tab: TabType) => {
    if (tab === activeTab) return;
    tabChangePending.current = true;
    setActiveTab(tab);
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('tab', tab);
      return next;
    }, { replace: true });
  };

  useLayoutEffect(() => {
    if (!tabChangePending.current) return;
    tabChangePending.current = false;
    const nav = tabNavRef.current;
    if (nav && nav.getBoundingClientRect().top < 64) {
      nav.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }, [activeTab]);

  usePageMeta(
    patient ? `Paciente: ${patient.first_name} ${patient.last_name}` : 'Expediente de paciente',
    'Expediente clínico con sesiones SOAP, citas, notas y archivos del paciente.'
  );

  if (loadingPatient) {
    return (
      <div className="flex min-h-[400px] items-center justify-center" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <LoadingStatus
            label="Cargando expediente del paciente..."
            spinnerSize="xl"
            className="flex-col gap-3"
          />
        </div>
      </div>
    );
  }

  if (patientError || !patient) {
    return (
      <div className="mx-auto mt-12 max-w-lg rounded-lg border border-danger-border bg-surface p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-danger-border bg-danger-tint">
          <WarningCircle className="h-6 w-6 text-danger-text" weight="regular" />
        </div>
        <h2 className="font-serif text-xl text-ink">Paciente no encontrado</h2>
        <p className="mt-1 text-sm text-ink-muted">{patientError || 'El expediente solicitado no existe.'}</p>
        <Link
          to="/pacientes"
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-brand-border/40 bg-surface px-4 py-2 text-sm font-medium text-brand-deep-text transition-colors hover:border-brand-border/60 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-success-tint-strong"
        >
          <ArrowLeft className="h-4 w-4" weight="regular" />
          Volver al listado de pacientes
        </Link>
      </div>
    );
  }

  const age = (() => {
    if (!patient.dob) return null;
    const birth = new Date(/^\d{4}-\d{2}-\d{2}$/.test(patient.dob) ? `${patient.dob}T00:00:00` : patient.dob);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let a = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) a--;
    return a >= 0 ? a : null;
  })();

  const initials = `${patient.first_name[0] || ''}${patient.last_name[0] || ''}`.toUpperCase();

  const formatBirthDate = (value: string) => {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : formatDate(date);
  };

  const formatRegisteredDate = (value: string) => {
    return formatDate(value) || value;
  };

  const canManageSharing =
    user?.role === 'admin' ||
    (user?.role === 'therapist' && patient.therapist_id === user.id);

  const isArchived = patient.status === 'archived';
  const canArchive = canManageSharing && !isArchived;
  const canRestore = isArchived && canManageSharing;

  const handleArchive = async () => {
    setArchiving(true);
    try {
      const result = await patientService.archive(patient.id);
      setPatient(result.patient);
      setIsArchiveDialogOpen(false);
      showToast('Paciente archivado. Puedes restaurarlo desde el archivo.');
    } catch (err: any) {
      showToast(err?.message || 'No se pudo archivar al paciente.');
    } finally {
      setArchiving(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const result = await patientService.restore(patient.id);
      setPatient(result.patient);
      showToast('Paciente restaurado con éxito.');
    } catch (err: any) {
      showToast(err?.message || 'No se pudo restaurar al paciente.');
    } finally {
      setRestoring(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportService.downloadPatientPdf(patient.id);
      showToast('Expediente exportado correctamente.');
    } catch (err: any) {
      showToast(err?.message || 'No se pudo exportar el expediente.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="md:space-y-6 space-y-3">
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}

      <div>
        <Link
          to="/pacientes"
          className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-sm text-sm font-medium text-ink-muted transition-colors hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" weight="regular" />
          Volver al listado de pacientes
        </Link>
      </div>

      <section className="rounded-lg border border-line border-t-2 border-t-brand-border/60 bg-surface p-4 sm:p-6" aria-labelledby="patient-name">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 sm:gap-x-4">
            <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-muted font-serif text-lg text-brand-text sm:row-span-2 sm:h-14 sm:w-14">
              {initials}
            </div>
            <div className="min-w-0 self-center sm:self-start">
              <h1 id="patient-name" className="break-words font-serif text-2xl leading-tight text-ink sm:text-3xl">
                {patient.first_name} {patient.last_name}
              </h1>
            </div>
          <div ref={actionsRef} className="relative col-start-3 row-start-1 justify-self-end">
            <button ref={actionsButtonRef} type="button" aria-label="Más acciones del paciente" aria-expanded={actionsOpen} aria-controls="patient-actions" onClick={() => setActionsOpen(!actionsOpen)} className="flex h-11 w-11 items-center justify-center rounded-full border border-line-strong bg-surface text-ink-soft hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
              <DotsThree className="h-5 w-5" aria-hidden="true" />
            </button>
            {actionsPresence.mounted && <div id="patient-actions" aria-hidden={actionsPresence.exiting} className={`absolute right-0 z-20 mt-2 w-56 rounded-md border border-line bg-surface p-1.5 shadow-lg ${actionsPresence.exiting ? 'popover-exit' : 'popover-enter'}`}>
              <button type="button" onClick={() => { setActionsOpen(false); setIsEditModalOpen(true); }} className="flex min-h-[44px] w-full items-center gap-2 rounded px-3 text-left text-sm text-ink-soft hover:bg-success-tint focus-visible:ring-2 focus-visible:ring-brand-ring/40"><PencilSimple className="h-4 w-4" aria-hidden="true" />Editar</button>
              {canManageSharing && <button type="button" onClick={() => { setActionsOpen(false); setIsSharingModalOpen(true); }} className="flex min-h-[44px] w-full items-center gap-2 rounded px-3 text-left text-sm text-ink-soft hover:bg-success-tint focus-visible:ring-2 focus-visible:ring-brand-ring/40"><Users className="h-4 w-4" aria-hidden="true" />Compartir / Transferir</button>}
              {canManageSharing && <button type="button" disabled={exporting} onClick={() => { setActionsOpen(false); void handleExport(); }} className="flex min-h-[44px] w-full items-center gap-2 rounded px-3 text-left text-sm text-ink-soft hover:bg-success-tint disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand-ring/40"><DownloadSimple className="h-4 w-4" aria-hidden="true" />{exporting ? 'Exportando...' : 'Exportar (PDF)'}</button>}
              {canRestore && <button type="button" disabled={restoring} onClick={() => { setActionsOpen(false); void handleRestore(); }} className="flex min-h-[44px] w-full items-center gap-2 rounded px-3 text-left text-sm text-ink-soft hover:bg-success-tint disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand-ring/40"><ArrowUUpLeft className="h-4 w-4" aria-hidden="true" />{restoring ? 'Restaurando...' : 'Restaurar'}</button>}
              {canArchive && <button type="button" onClick={() => { setActionsOpen(false); setIsArchiveDialogOpen(true); }} className="flex min-h-[44px] w-full items-center gap-2 rounded px-3 text-left text-sm text-danger-text hover:bg-danger-tint focus-visible:ring-2 focus-visible:ring-danger-text/40"><Archive className="h-4 w-4" aria-hidden="true" />Archivar</button>}
            </div>}
          </div>
          <div className="col-span-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted sm:col-span-1 sm:col-start-2">
                {patient.phone && <a href={'tel:' + patient.phone} className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-sm text-ink-soft underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"><Phone className="h-4 w-4 shrink-0 text-brand-text" aria-hidden="true" /><span className="break-words">{patient.phone}</span></a>}
                {patient.email && <a href={'mailto:' + patient.email} className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-sm text-ink-soft underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"><EnvelopeSimple className="h-4 w-4 shrink-0 text-brand-text" aria-hidden="true" /><span className="min-w-0 break-all">{patient.email}</span></a>}
                {isArchived && <span className="rounded border border-warning-border bg-warning-tint px-2 py-0.5 text-xs font-medium text-warning-text"><Archive className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />Archivado</span>}
                {!isArchived && patient.overdue_session && <span className="rounded border border-danger-border bg-danger-tint px-2 py-0.5 text-xs font-medium text-danger-text" title="La última sesión supera la frecuencia configurada"><Warning className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />Seguimiento pendiente</span>}
          </div>
        </div>
        <div className="my-2 border-t border-line-soft pt-1">
          <button
            type="button"
            aria-expanded={showPersonalDetails}
            aria-controls="patient-personal-details"
            onClick={() => setShowPersonalDetails((value) => !value)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-sm font-medium text-brand-deep-text transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:min-h-[32px]"
          >
            Datos personales
            <CaretDown className={`h-3.5 w-3.5 transition-transform ${showPersonalDetails ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div id="patient-personal-details" className="collapsible" data-open={showPersonalDetails} aria-hidden={!showPersonalDetails}>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 pt-2 text-sm sm:grid-cols-2 sm:gap-x-6 xl:grid-cols-3">
              {patient.emergency_contact_name && <div className="min-w-0"><dt className="font-medium text-ink-muted">Contacto de emergencia</dt><dd className="mt-0.5 break-words text-ink-soft">{patient.emergency_contact_name}{patient.emergency_contact_phone && <> · <a href={'tel:' + patient.emergency_contact_phone} tabIndex={showPersonalDetails ? undefined : -1} className="rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">{patient.emergency_contact_phone}</a></>}</dd></div>}
              {patient.dob && <div><dt className="font-medium text-ink-muted">Nacimiento</dt><dd className="mt-0.5 text-ink-soft"><time dateTime={patient.dob}>{formatBirthDate(patient.dob)}</time>{age !== null && ` · ${age} años`}</dd></div>}
              <div><dt className="font-medium text-ink-muted">Fecha de registro</dt><dd className="mt-0.5 text-ink-soft"><time dateTime={patient.created_at}>{formatRegisteredDate(patient.created_at)}</time></dd></div>
            </dl>
          </div>
        </div>
        {patient.medical_history && <div className="mt-1 border-t border-line-soft pt-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><FileText className="h-4 w-4 text-brand-text" aria-hidden="true" />Información clínica</h2>
          {patient.medical_history.length > 280 ? (
            <div className="mt-2">
              <div id="patient-medical-history" className="collapsible" data-open={isMedicalHistoryExpanded} aria-hidden={!isMedicalHistoryExpanded}>
                <p className={`whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft ${isMedicalHistoryExpanded || medicalHistoryPresence.exiting ? '' : 'line-clamp-3'}`}>
                  {patient.medical_history}
                </p>
              </div>
              <button
                type="button"
                aria-expanded={isMedicalHistoryExpanded}
                aria-controls="patient-medical-history"
                onClick={() => setIsMedicalHistoryExpanded((value) => !value)}
                className="mt-1.5 inline-flex min-h-[44px] items-center rounded-sm text-sm font-medium text-brand-deep-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
              >
                {isMedicalHistoryExpanded ? 'Ocultar información' : 'Ver información completa'}
              </button>
            </div>
          ) : (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">{patient.medical_history}</p>
          )}
        </div>}
      </section>

      <div ref={tabNavRef} className="scroll-mt-16">
        <TabNav
          activeTab={activeTab}
          onTabChange={changeTab}
          counts={{ sessions: sessions.length, appointments: appointments.length, files: files.length, notes: quickNotes.length, goals: goalsCount }}
          showHistory={canViewAudit}
        />
      </div>

      <div id="patient-section-panel" role="tabpanel" aria-label={`Sección: ${activeTab}`} tabIndex={0} className="min-h-[calc(100dvh-7rem)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
        {sectionErrors[activeTab as keyof typeof sectionErrors] && <div role="alert" className="rounded-lg border border-danger-border bg-danger-tint p-4 text-sm text-danger-text">
          <p>{sectionErrors[activeTab as keyof typeof sectionErrors]}</p>
          <button type="button" onClick={retrySections} className="mt-2 min-h-[44px] rounded-md border border-danger-border bg-surface px-3 font-medium focus-visible:ring-2 focus-visible:ring-danger-text/40">Reintentar</button>
        </div>}
        {!(activeTab in sectionErrors && sectionErrors[activeTab as keyof typeof sectionErrors]) && activeTab === 'expediente' && (
          <div className="fade-enter md:space-y-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-ink">Sesiones SOAP</h3>
              </div>
              <button type="button" onClick={handleOpenNewSession} className="primary-action self-start flex-shrink-0 sm:self-auto">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Nueva sesión
              </button>
            </div>
            <SessionTimeline
              sessions={sessions}
              loading={loadingSessions}
              onEditSession={handleEditSession}
              onDeleteSession={(session) => setSessionToDelete(session)}
            />
          </div>
        )}

        {!sectionErrors.citas && activeTab === 'citas' && (
          <AppointmentsTab
            appointments={appointments}
            loading={loadingAppointments}
            onNewAppointment={handleOpenNewAppointment}
            onUpdateStatus={handleAppointmentStatusChange}
            onEditAppointment={handleEditAppointment}
          />
        )}

        {!sectionErrors.archivos && activeTab === 'archivos' && (
          <AttachmentsManager
            title="Archivos y documentos"
            patientId={patientId}
            files={files}
            loading={loadingFiles}
            onFileUploaded={handleFileUploaded}
            onFileDeleted={handleFileDeleted}
            onNotify={showToast}
          />
        )}

        {!sectionErrors.notas && activeTab === 'notas' && (
          <QuickNotesManager
            title="Notas rápidas"
            patientId={patientId}
            notes={quickNotes}
            loading={loadingNotes}
            onNoteCreated={handleNoteCreated}
            onNoteUpdated={handleNoteUpdated}
            onNoteDeleted={handleNoteDeleted}
            onNotify={showToast}
          />
        )}

        {(activeTab === 'objetivos' || visitedGoalsPatientId === patientId) && (
          <div hidden={activeTab !== 'objetivos'}>
            <GoalsSection
              key={patientId}
              patientId={patientId}
              onNotify={showToast}
              onCountChange={updateGoalsCount}
            />
          </div>
        )}

        {activeTab === 'historial' && canViewAudit && (
          <PatientAuditLog patientId={patientId} />
        )}
      </div>

      <PatientModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        patientToEdit={patient}
        onSaved={(updated) => {
          setPatient(updated);
          showToast('Datos del paciente actualizados con éxito.');
        }}
      />

      <PatientSharingModal
        isOpen={isSharingModalOpen}
        onClose={() => setIsSharingModalOpen(false)}
        patient={patient}
        onPatientUpdated={(updated) => setPatient(updated)}
        onNotify={showToast}
      />

      <SessionModal
        isOpen={isSessionModalOpen}
        onClose={() => { setIsSessionModalOpen(false); setSessionToEdit(null); }}
        patientId={patientId}
        sessionToEdit={sessionToEdit}
        onSaved={handleSessionSaved}
      />

      <AppointmentModal
        isOpen={isAppointmentModalOpen}
        onClose={handleCloseAppointmentModal}
        appointmentToEdit={appointmentToEdit}
        initialPatientId={patientId}
        onSaved={handleAppointmentSaved}
        onDeleted={handleAppointmentDeleted}
        onSeriesChanged={handleSeriesChanged}
      />

      {sessionToDelete && (
        <DeleteSessionDialog
          session={sessionToDelete}
          deleting={deletingSession}
          onConfirm={handleDeleteSession}
          onCancel={() => setSessionToDelete(null)}
        />
      )}

      {isArchiveDialogOpen && (
        <DeleteConfirmDialog
          patient={patient}
          mode="archive"
          deleting={archiving}
          onConfirm={handleArchive}
          onCancel={() => setIsArchiveDialogOpen(false)}
        />
      )}
    </div>
  );
}
