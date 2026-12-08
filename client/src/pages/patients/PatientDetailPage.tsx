import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useParams } from 'react-router-dom';
import {
  ArrowLeft, Phone, Mail, Calendar, HeartPulse, FileText,
  StickyNote, AlertCircle, Edit2, X, Plus, Users, Archive, ArchiveRestore, AlertTriangle, Download,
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

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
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
    isAppointmentModalOpen, setIsAppointmentModalOpen,
    handleAppointmentSaved,
    files, loadingFiles, handleFileUploaded, handleFileDeleted,
    quickNotes, loadingNotes, handleNoteCreated, handleNoteUpdated, handleNoteDeleted,
    isMarginDrawerOpen, setIsMarginDrawerOpen,
    isEditModalOpen, setIsEditModalOpen,
    toastMessage, setToastMessage, showToast,
  } = usePatientDetail(patientId);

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

  const canManageSharing =
    user?.role === 'admin' ||
    (user?.role === 'therapist' && patient.therapist_id === user.id);

  const canViewAudit = Boolean(
    user && (user.role === 'admin' || user.id === patient.therapist_id),
  );

  const isArchived = patient.status === 'archived';
  const canArchive = user?.role === 'admin' && !isArchived;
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
      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg"
        >
          <div className="h-1.5 w-1.5 rounded-full bg-[#8FB59C]" />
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

      {/* Back */}
      <div>
        <Link
          to="/pacientes"
          className="group inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-ink-muted transition-colors hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" strokeWidth={1.75} />
          Volver a Directorio de Pacientes
        </Link>
      </div>

      {/* Profile Header */}
      <div className="rounded-lg border border-line border-t-2 border-t-brand-border/60 bg-surface p-6 sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-5">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted font-serif text-xl tracking-wide text-brand-text">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="font-serif text-2xl leading-tight text-ink sm:text-[1.75rem]">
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
                      <span className="font-mono tabular-nums text-ink-ghost">{patient.dob}</span>
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#C9C2B8]">·</span>
                <span className="font-mono tabular-nums text-ink-ghost">
                  Registrado el {new Date(patient.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {patient.phone ? (
                  <a
                    href={`tel:${patient.phone}`}
                    className="group inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
                  >
                    <Phone className="h-3.5 w-3.5 text-ink-faint transition-colors group-hover:text-brand-text" strokeWidth={1.75} />
                    <span className="tabular-nums">{patient.phone}</span>
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-line-emphasis px-2.5 py-1.5 text-xs italic text-ink-faint">
                    <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />Sin teléfono
                  </span>
                )}
                {patient.email ? (
                  <a
                    href={`mailto:${patient.email}`}
                    className="group inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
                  >
                    <Mail className="h-3.5 w-3.5 text-ink-faint transition-colors group-hover:text-brand-text" strokeWidth={1.75} />
                    {patient.email}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-line-emphasis px-2.5 py-1.5 text-xs italic text-ink-faint">
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />Sin correo
                  </span>
                )}
                {patient.emergency_contact_name && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-danger-border bg-danger-tint px-2.5 py-1.5 text-xs text-danger-text">
                    <HeartPulse className="h-3.5 w-3.5 text-danger-text" strokeWidth={1.75} />
                    <span className="text-danger-muted-text">Emergencia:</span>
                    {patient.emergency_contact_name}
                    {patient.emergency_contact_phone ? ` (${patient.emergency_contact_phone})` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:flex-shrink-0">
            {canManageSharing && (
              <button
                type="button"
                onClick={() => setIsSharingModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
                title="Compartir o transferir el expediente con otro terapeuta"
              >
                <Users className="h-4 w-4 text-ink-ghost" strokeWidth={1.75} />
                <span>Compartir / Transferir</span>
              </button>
            )}
            {canManageSharing && (
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                title="Exportar el expediente clínico a PDF"
              >
                {exporting ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <Download className="h-4 w-4 text-ink-ghost" strokeWidth={1.75} />
                )}
                <span>{exporting ? 'Exportando...' : 'Exportar expediente'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMarginDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
              title="Abrir bloc de notas y adjuntos al margen"
            >
              <StickyNote className="h-4 w-4 text-ink-ghost" strokeWidth={1.75} />
              <span>Notas al Margen</span>
              {(quickNotes.length > 0 || files.length > 0) && (
                <span className="rounded border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-ink-soft">
                  {quickNotes.length + files.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
            >
              <Edit2 className="h-4 w-4" strokeWidth={1.75} />
              Editar Paciente
            </button>
            {canRestore && (
              <button
                type="button"
                onClick={handleRestore}
                disabled={restoring}
                className="inline-flex items-center gap-2 rounded-md border border-brand-border bg-surface px-3.5 py-2 text-sm font-medium text-brand-deep-text transition-colors hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-success-tint-strong disabled:opacity-50"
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
                className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-danger-border hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
                title="Mover el expediente a la papelera"
              >
                <Archive className="h-4 w-4" strokeWidth={1.75} />
                Archivar
              </button>
            )}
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
      </div>

      {/* Tab Navigation */}
      <TabNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        counts={{ sessions: sessions.length, appointments: appointments.length, files: files.length, notes: quickNotes.length, goals: goalsCount }}
        showHistory={canViewAudit}
      />

      {/* Tab Panels */}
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
  className="inline-flex items-center gap-2 self-start sm:self-auto flex-shrink-0 rounded bg-[#3F5E4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring focus-visible:ring-offset-2 transition-colors"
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
            onNewAppointment={() => setIsAppointmentModalOpen(true)}
          />
        )}

        {activeTab === 'archivos' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-semibold text-ink">Documentos y Archivos Clínicos</h3>
              <p className="text-xs text-ink-muted">Estudios, consentimientos informados, valoraciones y documentos clínicos del paciente.</p>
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
              <h3 className="text-base font-semibold text-ink">Bloc de Notas Rápidas y Anotaciones</h3>
              <p className="text-xs text-ink-muted">Recordatorios breves, acuerdos, etiquetas de colores y apuntes clínicos al margen.</p>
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

      {/* Modals & Drawers */}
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
        onClose={() => setIsAppointmentModalOpen(false)}
        initialPatientId={patientId}
        onSaved={handleAppointmentSaved}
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
