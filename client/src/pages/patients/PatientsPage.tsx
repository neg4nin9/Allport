import { UsersIcon as Users, UserPlusIcon as UserPlus, WarningCircleIcon as WarningCircle, ArrowUUpLeftIcon as ArrowUUpLeft, ArchiveIcon as Archive } from '@phosphor-icons/react';
import { usePatientsPage } from '../../hooks/usePatientsPage';
import { useAuth } from '../../contexts/AuthContext';
import PatientModal from '../../components/patients/PatientModal';
import PatientCard from '../../components/patients/PatientCard';
import PatientsSkeleton from '../../components/patients/PatientsSkeleton';
import PatientsToolbar from '../../components/patients/PatientsToolbar';
import DeleteConfirmDialog from '../../components/patients/DeleteConfirmDialog';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { Patient } from '../../types/patient';
import Toast from '../../components/ui/Toast';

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
      ? 'Expedientes archivados de Allport. Restaura un paciente para devolverlo al listado principal.'
      : 'Listado reducido para identificar pacientes y continuar a su expediente.'
  );

  const canManagePatient = (patient: Patient) =>
    isAdmin || (user?.role === 'therapist' && patient.therapist_id === user.id);

  return (
    <div className="space-y-3 md:space-y-4">
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}

      <div className="flex items-center justify-between gap-2">
          <h1 className="min-w-0 text-lg font-semibold leading-tight tracking-tight text-ink sm:text-2xl">
            {isArchivedView ? 'Archivo' : 'Listado de pacientes'}
          </h1>
        <div className="flex shrink-0 items-center gap-2">
          
          {!isArchivedView && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="primary-action hidden min-h-9 px-3 sm:inline-flex"
            >
              <UserPlus className="h-4 w-4" weight="regular" />
              Nuevo paciente
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode(isArchivedView ? 'active' : 'archived')}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
          >
            {isArchivedView ? (
              <>
                <Users className="h-4 w-4" weight="regular" />
                Ver listado
              </>
            ) : (
              <>
                <Archive className="h-4 w-4" weight="regular" />
                Ver archivo
              </>
            )}
          </button>
        </div>
      </div>

      <PatientsToolbar
        searchQuery={searchQuery} setSearchQuery={setSearchQuery}
        sortBy={sortBy} setSortBy={setSortBy}
        totalCount={patients.length} filteredCount={filteredPatients.length}
      />

      {loading ? (
        <PatientsSkeleton />
      ) : error ? (
        <div className="rounded-lg border border-danger-border bg-surface p-8 text-center">
          <WarningCircle className="mx-auto mb-2 h-8 w-8 text-danger-text" weight="regular" />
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
        <div className="py-10 text-center">
          {isArchivedView ? (
            <ArrowUUpLeft className="mx-auto mb-3 h-5 w-5 text-ink-faint" weight="regular" />
          ) : (
            <Users className="mx-auto mb-3 h-5 w-5 text-ink-faint" weight="regular" />
          )}
          <h3 className="text-base font-semibold text-ink">
            {hasActiveFilters
              ? 'No hay pacientes que coincidan con los filtros'
              : isArchivedView
                ? 'El archivo está vacío'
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
              <UserPlus className="h-4 w-4" weight="regular" />
              Registrar paciente
            </button>
          )}
        </div>
      ) : (
        <div className="patient-list-enter grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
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
          data-toast-action
          title="Nuevo paciente"
          className="pressable fade-enter fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand-border bg-[#3F5E4D] text-white shadow-lg hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/50 sm:hidden"
        >
          <UserPlus className="h-5 w-5" weight="regular" />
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
