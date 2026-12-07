import { Users, UserPlus, AlertCircle, X } from 'lucide-react';
import { usePatientsPage } from '../../hooks/usePatientsPage';
import PatientModal from '../../components/patients/PatientModal';
import PatientCard from '../../components/patients/PatientCard';
import PatientsSkeleton from '../../components/patients/PatientsSkeleton';
import PatientsToolbar from '../../components/patients/PatientsToolbar';
import DeleteConfirmDialog from '../../components/patients/DeleteConfirmDialog';

export default function PatientsPage() {
  const {
    patients, filteredPatients, loading, error, fetchPatients,
    searchQuery, setSearchQuery, sortBy, setSortBy, filterMode, setFilterMode,
    isModalOpen, setIsModalOpen, patientToEdit, handleOpenCreateModal,
    handleOpenEditModal, handlePatientSaved,
    patientToDelete, setPatientToDelete, deleting, handleDelete,
    toastMessage, setToastMessage,
  } = usePatientsPage();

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
            <Users className="h-6 w-6 text-brand-text" strokeWidth={1.75} />
            Directorio de Pacientes
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Administra expedientes clínicos, datos de contacto y evolución de tus pacientes.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.75} />
          Nuevo Paciente
        </button>
      </div>

      {/* Toolbar */}
      <PatientsToolbar
        searchQuery={searchQuery} setSearchQuery={setSearchQuery}
        sortBy={sortBy} setSortBy={setSortBy}
        filterMode={filterMode} setFilterMode={setFilterMode}
        totalCount={patients.length} filteredCount={filteredPatients.length}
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
            <Users className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h3 className="text-base font-semibold text-ink">
            {searchQuery ? 'No se encontraron coincidencias' : 'Aún no hay pacientes registrados'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            {searchQuery
              ? `No se encontró ningún expediente con el término "${searchQuery}". Revisa la ortografía o limpia el filtro.`
              : 'Empieza agregando tu primer paciente para llevar registro de sesiones, notas y citas.'}
          </p>
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
            >
              Limpiar búsqueda
            </button>
          ) : (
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
            <PatientCard
              key={patient.id}
              patient={patient}
              onEdit={handleOpenEditModal}
              onDelete={setPatientToDelete}
            />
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
      {patientToDelete && (
        <DeleteConfirmDialog
          patient={patientToDelete}
          deleting={deleting}
          onConfirm={handleDelete}
          onCancel={() => setPatientToDelete(null)}
        />
      )}
    </div>
  );
}
