import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Phone, Mail, Calendar, HeartPulse, FileText,
  AlertCircle, Edit2, X, Plus, Users, Archive, ArchiveRestore, AlertTriangle, Download, MoreHorizontal,
} from 'lucide-react';
import { usePatientDetail } from '../../hooks/usePatientDetail';
import { patientService } from '../../services/patient.service';
import { exportService } from '../../services/exportService';
import DeleteConfirmDialog from '../../components/patients/DeleteConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import {
  PatientModal, QuickNotesManager, AttachmentsManager,
  PatientMarginDrawer, AppointmentsTab, DeleteSessionDialog, TabNav,
  PatientSharingModal, PatientAuditLog, GoalsSection,
} from '../../components/patients';
import { SessionModal, SessionTimeline } from '../../components/sessions';
import { AppointmentModal } from '../../components/calendar';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatDate } from '../../utils/dateFormat';

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const patientId = Number(id);
  const { user } = useAuth();
  const [isSharingModalOpen, setIsSharingModalOpen] = useState(false);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [goalsCount, setGoalsCount] = useState(0);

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
    isMarginDrawerOpen, setIsMarginDrawerOpen,
    isEditModalOpen, setIsEditModalOpen,
    toastMessage, setToastMessage, showToast,
  } = usePatientDetail(patientId);

  const requestedTab = searchParams.get('tab');
  useEffect(() => {
    if (requestedTab === 'notas' || requestedTab === 'expediente' || requestedTab === 'citas') setActiveTab(requestedTab);
  }, [requestedTab, setActiveTab]);

  usePageMeta(
    patient ? `Paciente: ${patient.first_name} ${patient.last_name}` : 'Expediente de paciente',
    'Expediente clínico con sesiones SOAP, citas, notas y archivos del paciente.'
  );

  if (loadingPatient) {
    return (
      <div className="flex min-h-[400px] items-center justify-center" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand-border" />
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-ghost">
            Cargando expediente del paciente...
          </p>
        </div>
      </div>
    );
  }

  if (patientError || !patient) {
    return (
      <div className="mx-auto mt-12 max-w-lg rounded-lg border border-danger-border bg-surface p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-danger-border bg-danger-tint">
          <AlertCircle className="h-6 w-6 text-danger-text" strokeWidth={1.75} />
        </div>
        <h2 className="font-serif text-xl text-ink">Paciente no encontrado</h2>
        <p className="mt-1 text-sm text-ink-muted">{patientError || 'El expediente solicitado no existe.'}</p>
        <Link
          to="/pacientes"
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-brand-border/40 bg-surface px-4 py-2 text-sm font-medium text-brand-deep-text transition-colors hover:border-brand-border/60 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-success-tint-strong"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Volver al Directorio
        </Link>
      </div>
    );
  }

  const age = (() => {
    if (!patient.dob) return null;
    const birth = new Date(patient.dob);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let a = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) a--;
    return a;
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

  const canViewAudit = Boolean(
    user && (user.role === 'admin' || user.id === patient.therapist_id),
  );

  const isArchived = patient.status === 'archived';
  const canArchive = canManageSharing && !isArchived;
  const canRestore = isArchived && canManageSharing;

  const handleArchive = async () => {
    setArchiving(true);
    try {
      const result = await patientService.archive(patient.id);
      setPatient(result.patient);
      setIsArchiveDialogOpen(false);
      showToast('Paciente archivado. Puedes restaurarlo desde la papelera.');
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
    <div className="space-y-6">
      {toastMessage && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg sm:inset-x-auto sm:bottom-6 sm:right-6"
        >
          <span className="text-sm">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Cerrar notificación"
            className="rounded p-0.5 text-[#C9C2B8] transition-colors hover:bg-[#3A352F] hover:text-[#F7F4EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB59C]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div>
        <Link
          to="/pacientes"
          className="group inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-ink-muted transition-colors hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" strokeWidth={1.75} />
          Volver al directorio
        </Link>
      </div>

      <section className="rounded-lg border border-line border-t-2 border-t-brand-border/60 bg-surface p-5 sm:p-7" aria-labelledby="patient-name">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start">
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-5">
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted font-serif text-lg tracking-wide text-brand-text sm:h-16 sm:w-16 sm:text-xl">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 id="patient-name" className="font-serif text-2xl leading-tight text-ink sm:text-[1.75rem]">
                  {patient.first_name} {patient.last_name}
                </h1>
                <span className="inline-flex items-center gap-1 rounded border border-line bg-surface-raised px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-ghost">
                  Expediente
                  <span className="tabular-nums text-ink-soft">#{patient.id}</span>
                </span>
                {isArchived && (
                  <span className="inline-flex items-center gap-1 rounded border border-warning-border bg-warning-tint px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-warning-text">
                    <Archive className="h-2.5 w-2.5" strokeWidth={2} />
                    Archivado
                  </span>
                )}
                {!isArchived && patient.overdue_session && (
                  <span
                    title="La última sesión supera la frecuencia configurada"
                    className="inline-flex items-center gap-1 rounded border border-danger-border bg-danger-tint px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-danger-text"
                  >
                    <AlertTriangle className="h-2.5 w-2.5" strokeWidth={2} />
                    Seguimiento pendiente
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted">
                {age !== null ? (
                  <span className="font-medium tabular-nums text-ink-soft">{age} años</span>
                ) : (
                  <span className="italic text-ink-faint">Edad sin especificar</span>
                )}
                {patient.dob && (
                  <>
                    <span aria-hidden="true" className="text-[#C9C2B8]">·</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.75} />
                      <span className="text-ink-faint">Nacimiento</span>
                      <time className="font-mono tabular-nums text-ink-ghost" dateTime={patient.dob}>
                        {formatBirthDate(patient.dob)}
                      </time>
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#C9C2B8]">·</span>
                <time className="font-mono tabular-nums text-ink-ghost" dateTime={patient.created_at}>
                  Registrado el {formatRegisteredDate(patient.created_at)}
                </time>
              </div>
              <dl className="mt-4 grid gap-2 sm:grid-cols-2">
                {patient.phone ? (
                  <div className="min-w-0">
                    <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">Teléfono</dt>
                    <dd className="mt-0.5">
                      <a
                        href={`tel:${patient.phone}`}
                        className="group inline-flex max-w-full items-center gap-1.5 rounded-sm text-xs text-ink-soft underline-offset-4 transition-colors hover:text-brand-deep-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                      >
                        <Phone className="h-3.5 w-3.5 flex-shrink-0 text-ink-faint transition-colors group-hover:text-brand-text" strokeWidth={1.75} />
                        <span className="truncate tabular-nums">{patient.phone}</span>
                      </a>
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">Teléfono</dt>
                    <dd className="mt-1 flex items-center gap-1.5 text-xs italic text-ink-faint">
                      <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />Sin registrar
                    </dd>
                  </div>
                )}
                {patient.email ? (
                  <div className="min-w-0">
                    <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">Correo</dt>
                    <dd className="mt-0.5">
                      <a
                        href={`mailto:${patient.email}`}
                        className="group inline-flex max-w-full items-center gap-1.5 rounded-sm text-xs text-ink-soft underline-offset-4 transition-colors hover:text-brand-deep-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                      >
                        <Mail className="h-3.5 w-3.5 flex-shrink-0 text-ink-faint transition-colors group-hover:text-brand-text" strokeWidth={1.75} />
                        <span className="truncate">{patient.email}</span>
                      </a>
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">Correo</dt>
                    <dd className="mt-1 flex items-center gap-1.5 text-xs italic text-ink-faint">
                      <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />Sin registrar
                    </dd>
                  </div>
                )}
                {patient.emergency_contact_name && (
                  <div className="sm:col-span-2">
                    <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">Contacto de emergencia</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-soft">
                      <HeartPulse className="h-3.5 w-3.5 flex-shrink-0 text-ink-faint" strokeWidth={1.75} />
                      <span>{patient.emergency_contact_name}</span>
                      {patient.emergency_contact_phone && (
                        <a href={`tel:${patient.emergency_contact_phone}`} className="tabular-nums underline-offset-4 hover:underline">
                          {patient.emergency_contact_phone}
                        </a>
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <details className="relative">
              <summary
                className="flex h-[42px] w-[42px] cursor-pointer list-none items-center justify-center rounded-full border border-line bg-surface text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 [&::-webkit-details-marker]:hidden"
                aria-label="Más acciones del paciente"
              >
                <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
              </summary>
              <div className="absolute right-0 z-20 mt-2 w-56 rounded-md border border-line bg-surface p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink-soft hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                >
                  <Edit2 className="h-4 w-4" strokeWidth={1.75} />
                  Editar paciente
                </button>
                {canManageSharing && (
                  <button
                    type="button"
                    onClick={() => setIsSharingModalOpen(true)}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink-soft hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                  >
                    <Users className="h-4 w-4" strokeWidth={1.75} />
                    Compartir / Transferir
                  </button>
                )}
                {canManageSharing && (
                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={exporting}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink-soft hover:bg-success-tint hover:text-brand-deep-text disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                  >
                    {exporting ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <Download className="h-4 w-4" strokeWidth={1.75} />
                    )}
                    {exporting ? 'Exportando...' : 'Exportar expediente'}
                  </button>
                )}
                {canRestore && (
                  <button
                    type="button"
                    onClick={handleRestore}
                    disabled={restoring}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-brand-deep-text hover:bg-success-tint disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring/40"
                  >
                    {restoring ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} />
                    )}
                    Restaurar
                  </button>
                )}
                {canArchive && (
                  <button
                    type="button"
                    onClick={() => setIsArchiveDialogOpen(true)}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-ink-soft hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-danger-text/40"
                  >
                    <Archive className="h-4 w-4" strokeWidth={1.75} />
                    Archivar
                  </button>
                )}
              </div>
            </details>
          </div>
        </div>

        {patient.medical_history && (
          <div className="mt-6 border-t border-line-soft pt-5">
            <div className="border-l-2 border-line-emphasis pl-4">
              <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-ghost">
                <FileText className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.75} />
                Antecedentes y Resumen Clínico
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
                {patient.medical_history}
              </p>
            </div>
          </div>
        )}
      </section>

      <TabNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        counts={{ sessions: sessions.length, appointments: appointments.length, files: files.length, notes: quickNotes.length, goals: goalsCount }}
        showHistory={canViewAudit}
      />

      <div>
        {activeTab === 'expediente' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-ink">Línea de Tiempo Clínica (Historial y Notas SOAP)</h3>
                <p className="text-xs text-ink-muted">Evolución cronológica de consultas con formato estructurado SOAP y notas clínicas libres.</p>
              </div>
              <button
  type="button"
  onClick={handleOpenNewSession}
  className="primary-action self-start flex-shrink-0 sm:self-auto"
>
  <Plus className="h-4 w-4" strokeWidth={1.75} />
  Nueva Sesión (SOAP)
</button>
            </div>
            <SessionTimeline
              sessions={sessions}
              loading={loadingSessions}
              onNewSession={handleOpenNewSession}
              onEditSession={handleEditSession}
              onDeleteSession={(session) => setSessionToDelete(session)}
            />
          </div>
        )}

        {activeTab === 'citas' && (
          <AppointmentsTab
            appointments={appointments}
            loading={loadingAppointments}
            onNewAppointment={handleOpenNewAppointment}
            onUpdateStatus={handleAppointmentStatusChange}
            onEditAppointment={handleEditAppointment}
          />
        )}

        {activeTab === 'archivos' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-semibold text-ink">Documentos y Archivos Clínicos</h3>
            </div>
            <AttachmentsManager
              patientId={patientId}
              files={files}
              loading={loadingFiles}
              onFileUploaded={handleFileUploaded}
              onFileDeleted={handleFileDeleted}
              onNotify={showToast}
            />
          </div>
        )}

        {activeTab === 'notas' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-semibold text-ink">Notas rápidas</h3>
            </div>
            <QuickNotesManager
              patientId={patientId}
              notes={quickNotes}
              loading={loadingNotes}
              onNoteCreated={handleNoteCreated}
              onNoteUpdated={handleNoteUpdated}
              onNoteDeleted={handleNoteDeleted}
              onNotify={showToast}
            />
          </div>
        )}

        {activeTab === 'objetivos' && (
          <GoalsSection
            patientId={patientId}
            onNotify={showToast}
            onCountChange={setGoalsCount}
          />
        )}

        {activeTab === 'historial' && canViewAudit && (
          <PatientAuditLog patientId={patientId} />
        )}
      </div>

      <PatientMarginDrawer
        isOpen={isMarginDrawerOpen}
        onClose={() => setIsMarginDrawerOpen(false)}
        patientId={patientId}
        patientName={`${patient.first_name} ${patient.last_name}`}
        quickNotes={quickNotes}
        loadingNotes={loadingNotes}
        onNoteCreated={handleNoteCreated}
        onNoteUpdated={handleNoteUpdated}
        onNoteDeleted={handleNoteDeleted}
        files={files}
        loadingFiles={loadingFiles}
        onFileUploaded={handleFileUploaded}
        onFileDeleted={handleFileDeleted}
        onNotify={showToast}
      />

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
