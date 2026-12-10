import { Users, UserPlus, AlertCircle, X, Archive, ArchiveRestore } from 'lucide-react';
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
    searchQuery, setSearchQuery, sortBy, setSortBy, filterMode, setFilterMode,
    clearFilters,
    isModalOpen, setIsModalOpen, patientToEdit, handleOpenCreateModal,
    handleOpenEditModal, handlePatientSaved,
    patientToArchive, setPatientToArchive, archiving, handleArchive,
    patientToPurge, setPatientToPurge, purging, handlePurge,
    restoringId, handleRestore,
    toastMessage, setToastMessage,
  } = usePatientsPage();

  const isAdmin = user?.role === 'admin';
  const isArchivedView = viewMode === 'archived';

  usePageMeta(
    isArchivedView ? 'Papelera de pacientes' : 'Pacientes',
    isArchivedView
      ? 'Expedientes archivados de Allport. Restaura un paciente para devolverlo al directorio principal.'
      : 'Directorio de pacientes con expedientes clínicos, datos de contacto y evolución.'
  );

  const canManagePatient = (patient: Patient) =>
    isAdmin || (user?.role === 'therapist' && patient.therapist_id === user.id);

  const hasActiveFilters = Boolean(searchQuery.trim()) || (!isArchivedView && filterMode !== 'all');
  const noResultsFromSearch = filteredPatients.length === 0 && hasActiveFilters;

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

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-ink">
            {isArchivedView ? (
              <Archive className="h-6 w-6 text-brand-text" strokeWidth={1.75} />
            ) : (
              <Users className="h-6 w-6 text-brand-text" strokeWidth={1.75} />
            )}
            {isArchivedView ? 'Papelera de Pacientes' : 'Directorio de Pacientes'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {isArchivedView
              ? 'Expedientes archivados. Restaura un paciente para devolverlo al directorio principal.'
              : 'Administra expedientes clínicos, datos de contacto y evolución de tus pacientes.'}
          </p>
        </div>
        {!isArchivedView && (
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.75} />
            Nuevo Paciente
          </button>
        )}
      </div>

      {/* View tabs */}
      <div
        role="tablist"
        aria-label="Vistas de pacientes"
        className="flex w-fit items-center gap-1 rounded-lg border border-line bg-surface p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isArchivedView}
          onClick={() => setViewMode('active')}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
            !isArchivedView
              ? 'bg-success-tint text-brand-deep-text'
              : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
          }`}
        >
          <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
          Directorio
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isArchivedView}
          onClick={() => setViewMode('archived')}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
            isArchivedView
              ? 'bg-warning-tint text-warning-text'
              : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
          }`}
        >
          <ArchiveRestore className="h-3.5 w-3.5" strokeWidth={1.75} />
          Archivados
        </button>
      </div>

      {/* Toolbar */}
      <PatientsToolbar
        searchQuery={searchQuery} setSearchQuery={setSearchQuery}
        sortBy={sortBy} setSortBy={setSortBy}
        filterMode={filterMode} setFilterMode={setFilterMode}
        totalCount={patients.length} filteredCount={filteredPatients.length}
        archived={isArchivedView}
      />

      {/* Content */}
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
            {noResultsFromSearch
              ? 'No hay pacientes que coincidan'
              : isArchivedView
                ? 'La papelera está vacía'
                : 'Aún no hay pacientes registrados'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            {noResultsFromSearch
              ? searchQuery.trim()
                ? `Ningún expediente coincide con "${searchQuery.trim()}". Revisa la ortografía o limpia la búsqueda y los filtros.`
                : 'Ningún paciente cumple los filtros seleccionados. Prueba con otro filtro o límpialos para ver el directorio completo.'
              : isArchivedView
                ? 'Los pacientes que archives aparecerán aquí y podrás restaurarlos cuando lo necesites.'
                : 'Empieza agregando tu primer paciente para llevar registro de sesiones, notas y citas.'}
          </p>
          {noResultsFromSearch ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
              Limpiar búsqueda y filtros
            </button>
          ) : !isArchivedView && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Registrar Paciente
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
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

      {/* Modals */}
      <PatientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={handlePatientSaved}
        patientToEdit={patientToEdit}
      />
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
