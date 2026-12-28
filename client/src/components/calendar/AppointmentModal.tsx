import { ErrorPopover, SubmitAction, handleFormInvalid } from '../ui/FormFeedback';
import { useEffect, useState, type ReactNode } from 'react';
import { CalendarIcon as Calendar, ClockIcon as Clock, UserIcon as User, TrashIcon as Trash, PaletteIcon as Palette, FileTextIcon as FileText, RepeatIcon as Repeat, ListIcon as List, LightbulbIcon as Lightbulb } from '@phosphor-icons/react';
import { APPOINTMENT_COLOR_PRESETS } from '../../types/appointment';
import { useAppointmentModal, type AppointmentModalProps, type RecurrenceOption } from './useAppointmentModal';
import AppointmentStatusBadge from './AppointmentStatusBadge';
import DeleteAppointmentConfirm from './DeleteAppointmentConfirm';
import EditScopeDialog from './EditScopeDialog';
import Modal from '../ui/Modal';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner, LoadingStatus } from '../ui/Loading';

const RECURRENCE_OPTIONS: Array<{ value: RecurrenceOption; label: string }> = [
  { value: 'none', label: 'No se repite' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

const TITLE_SUGGESTIONS = [
  'Entrevista inicial',
  'Evaluación psicológica',
  'Sesión de seguimiento',
  'Sesión de orientación',
  'Sesión de contención',
  'Sesión de cierre',
];

const COMPACT_INPUT_CLASS =
  'rounded-lg border border-line-strong bg-surface py-1.5 text-xs font-mono tabular-nums text-ink transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20';

interface FieldLabelProps {
  htmlFor?: string;
  icon?: ReactNode;
  required?: boolean;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}

function FieldLabel({ htmlFor, icon, required, trailing, className = '', children }: FieldLabelProps) {
  const classes = `field-label ${className}`.trim();
  const content = (
    <>
      <span className="flex items-center gap-1.5">
        {icon}
        {children}
        {required && <RequiredMark />}
      </span>
      {trailing}
    </>
  );

  if (htmlFor) {
    return <label htmlFor={htmlFor} className={classes}>{content}</label>;
  }

  return <div className={classes}>{content}</div>;
}

export default function AppointmentModal(props: AppointmentModalProps) {
  const {
    patient: {
      patients, loadingPatients, patientsLoadError, retryPatients, patientSearch, filteredPatients, showPatientResults,
      selectedPatientName, handlePatientSearchChange, handleSelectPatient, togglePatientList,
    },
    form: {
      isEditing, title, setTitle, startDate, startTime, durationMinutes, calculatedEndTimeLabel,
      status, typeColor, setTypeColor, notes, setNotes,
      handleStartTimeChange, handleStartDateChange, handleDurationChange, handleQuickStatusChange,
    },
    recurrence: {
      recurrence, endMode, untilDate, maxOccurrences, seriesConflicts,
      handleRecurrenceChange, handleEndModeChange, handleUntilDateChange, handleMaxOccurrencesChange,
      formatConflictLabel,
    },
    scopes: {
      showEditScopeModal, setShowEditScopeModal, editScope, setEditScope, deleteScope, setDeleteScope,
      executeUpdate,
    },
    actions: {
      saving, deleting, error, submitReason, setError, clearError, showDeleteConfirm, setShowDeleteConfirm,
      submitCreateSeries, handleSubmit, handleDelete, handleClose,
    },
  } = useAppointmentModal(props);
  const { appointmentToEdit } = props;
  const activeColor = typeColor.toLowerCase();
  const [showTitleSuggestions, setShowTitleSuggestions] = useState(false);

  useEffect(() => {
    if (!props.isOpen) setShowTitleSuggestions(false);
  }, [props.isOpen]);

  if (!props.isOpen) return null;

  return (
    <>
      <Modal
        open={props.isOpen}
        onClose={handleClose}
        titleId="appointment-modal-title"
        title={isEditing ? 'Modificar cita' : 'Agendar cita'}
        icon={<Calendar className="h-4 w-4" />}
        iconStyle={{ color: typeColor }}
        maxWidth="max-w-2xl"
        footer={
          <>
            <div className="order-2 flex items-center gap-3 sm:order-1">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex items-center gap-1.5 text-xs font-medium text-danger-text hover:bg-danger-tint active:bg-danger-tint-strong px-2.5 py-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 transition-colors"
                >
                  <Trash className="h-4 w-4" />
                  <span>Eliminar cita</span>
                </button>
              )}
            </div>

            <div className="order-1 flex items-center justify-end gap-2 sm:order-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={saving || deleting}
                className="secondary-action disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cerrar
              </button>
              <SubmitAction reason={submitReason}
                type="submit"
                form="appointment-form"
                disabled={saving || deleting}
                className="primary-action disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {saving ? (
                  <>
                    <LoadingSpinner className="text-white" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <span>{isEditing ? 'Guardar cambios' : 'Agendar cita'}</span>
                )}
              </SubmitAction>
            </div>
          </>
        }
      >
        <form onInvalidCapture={(event) => handleFormInvalid(event, setError)} id="appointment-form" onChangeCapture={clearError} onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <ErrorPopover message={error}>

              {seriesConflicts.length > 0 && (
                <div className="border-t border-danger-border/60 pt-2.5 space-y-2">
                  <p className="text-xs font-semibold text-danger-deep-text">
                    Fechas en conflicto ({seriesConflicts.length}):
                  </p>
                  <ul className="max-h-32 overflow-y-auto space-y-1 text-xs font-mono tabular-nums text-danger-deep-text pl-1">
                    {seriesConflicts.map((conflict) => (
                      <li key={`${conflict.occurrence_index}-${conflict.date}`} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-danger-text flex-shrink-0" />
                        <span>{formatConflictLabel(conflict)}</span>
                      </li>
                    ))}
                  </ul>
                  {!isEditing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitCreateSeries(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F5E4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                    >
                      Omitir fechas en conflicto y programar el resto
                    </button>
                  )}
                </div>
              )}
            </ErrorPopover>
          )}

          <div>
            <FieldLabel
              htmlFor="appointment-patient-search"
              icon={<User className="h-3.5 w-3.5 text-brand-text" />}
              required
              trailing={
                <span className="text-[11px] font-mono tabular-nums font-normal text-ink-faint lowercase">
                  {patients.length} pacientes registrados
                </span>
              }
              className="justify-between mb-1.5"
            >
              Paciente
            </FieldLabel>

            {patientsLoadError ? (
              <ErrorPopover message="No se pudieron cargar los pacientes. Intenta de nuevo.">
                <button type="button" onClick={retryPatients} className="mt-2 text-xs underline">Reintentar</button>
              </ErrorPopover>
            ) : loadingPatients ? (
              <LoadingStatus label="Cargando pacientes..." className="justify-start py-2" />
            ) : (
              <div className="relative z-20 space-y-1.5">
                <div className="relative">
                  <input
                    id="appointment-patient-search"
                    type="search"
                    autoComplete="off"
                    placeholder="Buscar por nombre o teléfono..."
                    value={patientSearch || selectedPatientName}
                    onChange={(e) => handlePatientSearchChange(e.target.value)}
                    required
                    className="form-input pr-10 [&::-webkit-search-cancel-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={togglePatientList}
                    aria-label={showPatientResults ? 'Ocultar lista de pacientes' : 'Mostrar lista de pacientes'}
                    aria-expanded={showPatientResults}
                    aria-controls="appointment-patient-results"
                    className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
                {showPatientResults && (
                  <ul
                    id="appointment-patient-results"
                    className="absolute inset-x-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface shadow-lg"
                  >
                    {filteredPatients.length > 0 ? filteredPatients.map((patient) => (
                      <li key={patient.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectPatient(patient.id)}
                          className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-surface-raised focus-visible:bg-surface-raised focus-visible:outline-none"
                        >
                          <span className="block">{patient.first_name} {patient.last_name}</span>
                          {patient.phone && <span className="block text-xs text-ink-muted">{patient.phone}</span>}
                        </button>
                      </li>
                    )) : (
                      <li className="px-3 py-2 text-xs text-ink-muted">No se encontraron pacientes.</li>
                    )}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="relative z-10">
            <FieldLabel
              htmlFor="appointment-title"
              icon={<FileText className="h-3.5 w-3.5 text-brand-text" />}
              required
              className="mb-1.5"
            >
              Motivo o Título de la Cita
            </FieldLabel>
            <div className="relative">
              <input
                autoComplete="off"
                id="appointment-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Sesión de Psicoterapia, Evaluación Inicial..."
                className="form-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowTitleSuggestions((open) => !open)}
                aria-label={showTitleSuggestions ? 'Ocultar sugerencias' : 'Mostrar sugerencias'}
                aria-expanded={showTitleSuggestions}
                aria-controls="appointment-title-suggestions"
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <Lightbulb className="h-4 w-4" />
              </button>
              {showTitleSuggestions && (
                <ul
                  id="appointment-title-suggestions"
                  className="absolute inset-x-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface shadow-lg"
                >
                  {TITLE_SUGGESTIONS.map((sug) => (
                    <li key={sug}>
                      <button
                        type="button"
                        onClick={() => {
                          setTitle(sug);
                          setShowTitleSuggestions(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:bg-surface-raised ${
                          title === sug
                            ? 'bg-success-tint font-semibold text-brand-text'
                            : 'text-ink hover:bg-surface-raised'
                        }`}
                      >
                        {sug}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <FieldLabel icon={<Clock className="h-3.5 w-3.5 text-brand-text" />}>
                Fecha, hora y duración
              </FieldLabel>
              {calculatedEndTimeLabel && (
                <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                  Finaliza: {calculatedEndTimeLabel}
                </span>
              )}
            </div>

            <div className="flex gap-1">
              <div>
                <label htmlFor="appointment-date" className="block text-[11px] text-ink-muted mb-0.5">
                  Fecha <RequiredMark />
                </label>
                <input
                  id="appointment-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className={`${COMPACT_INPUT_CLASS} w-full px-2.5`}
                />
              </div>

              <div>
                <label htmlFor="appointment-time" className="block text-[11px] text-ink-muted mb-0.5">
                  Hora <RequiredMark />
                </label>
                <input
                  id="appointment-time"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className={`${COMPACT_INPUT_CLASS} w-full px-2.5`}
                />
              </div>

              <div>
                <label htmlFor="appointment-duration" className="block text-[11px] text-ink-muted mb-0.5">
                  Duración <RequiredMark />
                </label>
                <div className="relative">
                  <input
                    id="appointment-duration"
                    type="number"
                    min={0}
                    max={720}
                    step={10}
                    required
                    value={durationMinutes}
                    onChange={(e) => handleDurationChange(e.target.value)}
                    className={`${COMPACT_INPUT_CLASS} no-spinner w-full pl-2 pr-9 text-center`}
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-ink-faint">
                    min
                  </span>
                </div>
              </div>
            </div>
          </div>

          {!isEditing && (
            <div>
              <FieldLabel icon={<Repeat className="h-3.5 w-3.5 text-brand-text" />}>
                Recurrencia
              </FieldLabel>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RECURRENCE_OPTIONS.map((opt) => {
                  const isSelected = recurrence === opt.value;
                  return (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => handleRecurrenceChange(opt.value)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                        isSelected
                          ? 'bg-success-tint border-success-border text-brand-text font-semibold ring-2 ring-brand-ring/25'
                          : 'bg-surface border-line text-ink-muted hover:bg-surface-hover hover:border-line-emphasis hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="collapsible" data-open={recurrence !== 'none'}>
                <div>
                  <div className="mt-3 pt-2 border-t border-line-soft space-y-3">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                      Finalización de la serie
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label
                        className={`flex items-center gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                          endMode === 'max_occurrences'
                            ? 'bg-surface border-brand-border ring-1 ring-brand-ring/20'
                            : 'bg-surface border-line hover:border-line-emphasis'
                        }`}
                      >
                        <input
                          type="radio"
                          name="series-end-mode"
                          checked={endMode === 'max_occurrences'}
                          onChange={() => handleEndModeChange('max_occurrences')}
                          className="accent-brand-border"
                        />
                        <div className="flex-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink">N° sesiones</span>
                          <input
                            type="number"
                            min={1}
                            max={52}
                            disabled={endMode !== 'max_occurrences'}
                            value={maxOccurrences}
                            onChange={(e) => handleMaxOccurrencesChange(e.target.value)}
                            className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                          />
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                          endMode === 'until_date'
                            ? 'bg-surface border-brand-border ring-1 ring-brand-ring/20'
                            : 'bg-surface border-line hover:border-line-emphasis'
                        }`}
                      >
                        <input
                          type="radio"
                          name="series-end-mode"
                          checked={endMode === 'until_date'}
                          onChange={() => handleEndModeChange('until_date')}
                          className="accent-brand-border"
                        />
                        <div className="flex-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink whitespace-nowrap">Hasta fecha</span>
                          <input
                            type="date"
                            min={startDate || undefined}
                            disabled={endMode !== 'until_date'}
                            value={untilDate}
                            onChange={(e) => handleUntilDateChange(e.target.value)}
                            className="w-36 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                          />
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <FieldLabel className="mb-2">Estado de la cita</FieldLabel>
            <AppointmentStatusBadge
              status={status}
              size="md"
              align="left"
              onChange={handleQuickStatusChange}
            />
          </div>

          <div>
            <FieldLabel
              icon={<Palette className="h-3.5 w-3.5 text-brand-text" />}
              className="mb-1.5"
            >
              Etiqueta de color
            </FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              {APPOINTMENT_COLOR_PRESETS.map((preset) => {
                const isActive = activeColor === preset.hex.toLowerCase();
                return (
                  <button
                    type="button"
                    key={preset.hex}
                    onClick={() => setTypeColor(preset.hex)}
                    className={`rounded-full transition-transform flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                      isActive
                        ? 'h-7 w-7 scale-110 ring-2 ring-[#2C2824]/25'
                        : 'h-6 w-6 opacity-85 hover:scale-105 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                    title={preset.name}
                  >
                    {isActive && <span className="h-1.5 w-1.5 rounded-full bg-surface" />}
                  </button>
                );
              })}
              <label className="flex cursor-pointer items-center gap-1.5 ml-2 border-l border-line pl-3" title="Elegir un color personalizado">
                <input
                  type="color"
                  value={typeColor}
                  onChange={(e) => setTypeColor(e.target.value)}
                  className="h-7 w-7 rounded border border-line-strong cursor-pointer p-0 bg-transparent"
                  title="Elegir color personalizado"
                />
                <span className="text-[11px] text-ink-muted">Otro</span>
              </label>
            </div>
          </div>

          <div>
            <FieldLabel className="mb-1.5">Notas u Observaciones</FieldLabel>
            <textarea
              autoComplete="off"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas clínicas previas, recordatorio para la sesión, modalidad (presencial / online)..."
              className="form-input resize-none leading-relaxed"
            />
          </div>
        </form>
      </Modal>

      <DeleteAppointmentConfirm
        open={showDeleteConfirm}
        isSeries={Boolean(appointmentToEdit?.series_id)}
        deleteScope={deleteScope}
        deleting={deleting}
        onScopeChange={setDeleteScope}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <EditScopeDialog
        open={Boolean(showEditScopeModal && appointmentToEdit?.series_id)}
        editScope={editScope}
        saving={saving}
        onScopeChange={setEditScope}
        onCancel={() => setShowEditScopeModal(false)}
        onConfirm={() => executeUpdate(editScope)}
      />
    </>
  );
}
