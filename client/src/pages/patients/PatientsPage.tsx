import { Users, UserPlus, AlertCircle, X, ArchiveRestore } from 'lucide-react';
import { usePatientsPage } from '../../hooks/usePatientsPage';
import { useAuth } from '../../contexts/AuthContext';
import PatientModal from '../../components/patients/PatientModal';
import PatientCard from '../../components/patients/PatientCard';
import PatientsSkeleton from '../../components/patients/PatientsSkeleton';
import PatientsToolbar from '../../components/patients/PatientsToolbar';
import DeleteConfirmDialog from '../../components/patients/DeleteConfirmDialog';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { Patient } from '../../types/patient';

export default function PatientsPage() {
  const { user } = useAuth();
  const {
    patients, filteredPatients, loading, error, fetchPatients,
    viewMode, setViewMode,
    searchQuery, setSearchQuery, sortBy, setSortBy,
    isModalOpen, setIsModalOpen, patientToEdit, handleOpenCreateModal,
    handleOpenEditModal, handlePatientSaved,
    patientToArchive, setPatientToArchive, archiving, handleArchive,
    patientToPurge, setPatientToPurge, purging, handlePurge,
    restoringId, handleRestore,
    toastMessage, setToastMessage,
  } = usePatientsPage();

  const isAdmin = user?.role === 'admin';
  const isArchivedView = viewMode === 'archived';
  const hasActiveFilters = Boolean(searchQuery);

  usePageMeta(
    isArchivedView ? 'Archivo de Pacientes' : 'Pacientes',
    isArchivedView
      ? 'Expedientes archivados de Allport. Restaura un paciente para devolverlo al directorio principal.'
      : 'Directorio reducido para identificar pacientes y continuar a su expediente.'
  );

  const canManagePatient = (patient: Patient) =>
    isAdmin || (user?.role === 'therapist' && patient.therapist_id === user.id);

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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="page-title">
            {isArchivedView ? 'Archivo' : 'Directorio'}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          
          {!isArchivedView && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="primary-action hidden sm:inline-flex"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Nuevo paciente
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode(isArchivedView ? 'active' : 'archived')}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-raised"
          >
            {isArchivedView ? (
              <>
                <Users className="h-4 w-4" strokeWidth={1.75} />
              </>
            ) : (
              <>
                <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} />
              </>
            )}
          </button>
        </div>
      </div>

      <PatientsToolbar
        searchQuery={searchQuery} setSearchQuery={setSearchQuery}
        sortBy={sortBy} setSortBy={setSortBy}
        totalCount={patients.length} filteredCount={filteredPatients.length}
        archived={isArchivedView}
      />

      {loading ? (
        <PatientsSkeleton />
      ) : error ? (
        <div className="rounded-lg border border-danger-border bg-surface p-8 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-danger-text" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-ink">Error al cargar pacientes</h3>
          <p className="mt-1 text-sm text-danger-text">{error}</p>
          <button
            type="button"
            onClick={fetchPatients}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-danger-border bg-danger-tint px-4 py-2 text-xs font-medium text-danger-text transition-colors hover:border-danger-solid-border/40 hover:bg-danger-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
          >
            Reintentar
          </button>
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
            {isArchivedView ? (
              <ArchiveRestore className="h-6 w-6" strokeWidth={1.75} />
            ) : (
              <Users className="h-6 w-6" strokeWidth={1.75} />
            )}
          </div>
          <h3 className="text-base font-semibold text-ink">
            {hasActiveFilters
              ? 'No hay pacientes que coincidan con los filtros'
              : isArchivedView
                ? 'La papelera está vacía'
                : 'Aún no hay pacientes registrados'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            {hasActiveFilters
              ? 'Prueba cambiar o limpiar la búsqueda y los filtros aplicados.'
              : isArchivedView
                ? 'Los pacientes que archives aparecerán aquí y podrás restaurarlos cuando lo necesites.'
                : 'Empieza agregando tu primer paciente para llevar registro de sesiones, notas y citas.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
            >
              Limpiar filtros
            </button>
          ) : !isArchivedView && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="primary-action mt-4"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Registrar paciente
            </button>
          )}
        </div>
      ) : (
        <div className="patient-list-enter grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredPatients.map((patient) => (
            isArchivedView ? (
              <PatientCard
                key={patient.id}
                patient={patient}
                variant="archived"
                onRestore={canManagePatient(patient) ? handleRestore : undefined}
                onPurge={isAdmin ? setPatientToPurge : undefined}
                restoring={restoringId === patient.id}
              />
            ) : (
              <PatientCard
                key={patient.id}
                patient={patient}
                onEdit={handleOpenEditModal}
                onArchive={canManagePatient(patient) ? setPatientToArchive : undefined}
              />
            )
          ))}
        </div>
      )}

      <PatientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={handlePatientSaved}
        patientToEdit={patientToEdit}
      />
      {!isArchivedView && (
        <button
          type="button"
          onClick={handleOpenCreateModal}
          aria-label="Nuevo paciente"
          title="Nuevo paciente"
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand-border bg-[#3F5E4D] text-white shadow-lg transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/50 sm:hidden"
        >
          <UserPlus className="h-6 w-6" strokeWidth={1.75} />
        </button>
      )}
      {patientToArchive && (
        <DeleteConfirmDialog
          patient={patientToArchive}
          mode="archive"
          deleting={archiving}
          onConfirm={handleArchive}
          onCancel={() => setPatientToArchive(null)}
        />
      )}
      {patientToPurge && (
        <DeleteConfirmDialog
          patient={patientToPurge}
          mode="purge"
          deleting={purging}
          onConfirm={handlePurge}
          onCancel={() => setPatientToPurge(null)}
        />
      )}
    </div>
  );
}
