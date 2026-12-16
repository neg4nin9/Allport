import {
  X,
  Calendar,
  Clock,
  User,
  AlertCircle,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Palette,
  FileText,
  Repeat,
} from 'lucide-react';
import type { AppointmentScope, AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG, APPOINTMENT_COLOR_PRESETS } from '../../types/appointment';
import { useAppointmentModal, type AppointmentModalProps, type RecurrenceOption } from './useAppointmentModal';

const RECURRENCE_OPTIONS: Array<{ value: RecurrenceOption; label: string }> = [
  { value: 'none', label: 'No se repite' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

const EDIT_SCOPE_OPTIONS: Array<{ value: AppointmentScope; label: string; description: string }> = [
  {
    value: 'single',
    label: 'Solo esta cita',
    description: 'Aplica los cambios únicamente a esta sesión (se marcará como excepción).',
  },
  {
    value: 'following',
    label: 'Esta y las siguientes',
    description: 'Actualiza esta sesión y reprograma las ocurrencias futuras pendientes o confirmadas.',
  },
  {
    value: 'series',
    label: 'Toda la serie',
    description: 'Actualiza título, color y notas en toda la serie (conserva completadas y excepciones).',
  },
];

const DELETE_SCOPE_OPTIONS: Array<{ value: AppointmentScope; label: string; description: string }> = [
  {
    value: 'single',
    label: 'Solo esta cita',
    description: 'Elimina únicamente esta sesión.',
  },
  {
    value: 'following',
    label: 'Esta y las siguientes',
    description: 'Elimina esta sesión y las ocurrencias futuras no completadas.',
  },
  {
    value: 'series',
    label: 'Toda la serie',
    description: 'Elimina todas las citas no completadas de esta serie.',
  },
];

const CLINICAL_STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; accent: string }
> = {
  pending: {
    bg: 'bg-warning-tint',
    border: 'border-warning-border',
    text: 'text-warning-text',
    accent: 'border-l-[#C9A84C]',
  },
  confirmed: {
    bg: 'bg-success-tint',
    border: 'border-success-border',
    text: 'text-brand-text',
    accent: 'border-l-[#3F5E4D]',
  },
  completed: {
    bg: 'bg-surface-elevated',
    border: 'border-line-emphasis',
    text: 'text-ink-soft',
    accent: 'border-l-ink-ghost',
  },
  cancelled: {
    bg: 'bg-danger-tint',
    border: 'border-danger-border',
    text: 'text-danger-text',
    accent: 'border-l-[#8E3B33]',
  },
  no_show: {
    bg: 'bg-surface-raised',
    border: 'border-line-emphasis',
    text: 'text-ink-muted',
    accent: 'border-l-line-emphasis',
  },
};

const TITLE_SUGGESTIONS = [
  'Entrevista inicial',
  'Evaluación psicológica',
  'Sesión de seguimiento',
  'Sesión de orientación',
  'Sesión de contención',
  'Sesión de cierre',
];

export default function AppointmentModal(props: AppointmentModalProps) {
  const {
    isEditing, patients, loadingPatients, patientSearch, setPatientSearch, setPatientId,
    title, setTitle, startDate, startTime,
    durationMinutes, calculatedEndTimeLabel,
    status, typeColor, setTypeColor, notes, setNotes,
    saving, deleting, error, showDeleteConfirm, setShowDeleteConfirm,
    recurrence, setRecurrence, endMode, setEndMode, untilDate, setUntilDate,
    maxOccurrences, setMaxOccurrences, seriesConflicts,
    showEditScopeModal, setShowEditScopeModal, editScope, setEditScope, deleteScope, setDeleteScope,
    handleStartTimeChange, handleStartDateChange, handleDurationChange,
    submitCreateSeries, executeUpdate, handleSubmit, handleDelete,
    handleQuickStatusChange, filteredPatients, showPatientResults, selectedPatientName,
    formatConflictLabel, setSeriesConflicts,
  } = useAppointmentModal(props);
  const { onClose, appointmentToEdit } = props;

  if (!props.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted"
              style={{ color: typeColor }}
            >
              <Calendar className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 id="appointment-modal-title" className="font-serif text-xl leading-snug tracking-tight text-ink">
                {isEditing ? 'Modificar cita' : 'Agendar cita'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <div className="space-y-5">
          {error && (
            <div role="alert" className="rounded-lg bg-danger-tint p-3 text-sm text-danger-text border border-danger-border space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>

              {seriesConflicts.length > 0 && (
                <div className="border-t border-danger-border/60 pt-2.5 space-y-2">
                  <p className="text-xs font-semibold text-danger-deep-text">
                    Fechas en conflicto ({seriesConflicts.length}):
                  </p>
                  <ul className="max-h-32 overflow-y-auto space-y-1 text-xs font-mono tabular-nums text-danger-deep-text pl-1">
                    {seriesConflicts.map((c) => (
                      <li key={`${c.occurrence_index}-${c.date}`} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-danger-text flex-shrink-0" />
                        <span>{formatConflictLabel(c)}</span>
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
            </div>
          )}

          <div>
            <label htmlFor="appointment-patient-search" className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              <span className="flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-brand-text" />
                Paciente <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums font-normal text-ink-faint lowercase">
                {patients.length} pacientes registrados
              </span>
            </label>

            {loadingPatients ? (
              <div className="py-2 text-xs text-ink-faint">Cargando pacientes...</div>
            ) : (
              <div className="relative z-20 space-y-1.5">
                <input
                  id="appointment-patient-search"
                  type="search"
                  autoComplete="off"
                  placeholder="Buscar por nombre o teléfono..."
                  value={patientSearch || selectedPatientName}
                  onChange={(e) => {
                    setPatientSearch(e.target.value);
                    setPatientId('');
                  }}
                  required
                  className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                />
                {showPatientResults && (
                  <ul
                    id="appointment-patient-results"
                    className="absolute inset-x-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface shadow-lg"
                  >
                    {filteredPatients.length > 0 ? filteredPatients.map((patient) => (
                      <li key={patient.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setPatientId(patient.id);
                            setPatientSearch('');
                          }}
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

          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              <FileText className="h-3.5 w-3.5 text-brand-text" />
              Motivo o Título de la Cita <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Sesión de Psicoterapia, Evaluación Inicial..."
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TITLE_SUGGESTIONS.map((sug) => (
                <button
                  type="button"
                  key={sug}
                  onClick={() => setTitle(sug)}
                  className={`text-[11px] px-2.5 py-0.5 rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                    title === sug
                      ? 'bg-success-tint border-success-border text-brand-text font-semibold'
                      : 'bg-surface border-line text-ink-muted hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
                  }`}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-brand-text" />
                Fecha, Hora y Duración
              </div>
              {calculatedEndTimeLabel && (
                <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                  Finaliza: {calculatedEndTimeLabel}
                </span>
              )}
            </div>

            <div className="flex gap-3">
              <div className="">
                <label htmlFor="appointment-date" className="block text-[11px] text-ink-muted mb-0.5">
                  Fecha <span aria-hidden="true" className="text-danger-bright-text font-semibold">*</span>
                </label>
                <input
                  id="appointment-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                />
              </div>

              <div className="">
                <label htmlFor="appointment-time" className="block text-[11px] text-ink-muted mb-0.5">
                  Hora <span aria-hidden="true" className="text-danger-bright-text font-semibold">*</span>
                </label>
                <input
                  id="appointment-time"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                />
              </div>

              <div className="">
                <label htmlFor="appointment-duration" className="block text-[11px] text-ink-muted mb-0.5">
                  Duración (min) <span aria-hidden="true" className="text-danger-bright-text font-semibold">*</span>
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
                    className="w-full rounded-lg border border-line-strong bg-surface pl-5 pr-9 py-1.5 text-center text-xs font-mono tabular-nums text-ink hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-ink-faint">
                    min
                  </span>
                </div>
              </div>
            </div>
          </div>

          {!isEditing && (
            <div className="space-y-3">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                <Repeat className="h-3.5 w-3.5 text-brand-text" />
                Recurrencia
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RECURRENCE_OPTIONS.map((opt) => {
                  const isSelected = recurrence === opt.value;
                  return (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => {
                        setRecurrence(opt.value);
                        setSeriesConflicts([]);
                      }}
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

              {recurrence !== 'none' && (
                <div className="pt-2 border-t border-line-soft space-y-3">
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
                        onChange={() => {
                          setEndMode('max_occurrences');
                          setSeriesConflicts([]);
                        }}
                        className="accent-[#3F5E4D]"
                      />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink">N° sesiones</span>
                        <input
                          type="number"
                          min={1}
                          max={52}
                          disabled={endMode !== 'max_occurrences'}
                          value={maxOccurrences}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setMaxOccurrences(Number.isNaN(val) ? 1 : val);
                            setSeriesConflicts([]);
                          }}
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
                        onChange={() => {
                          setEndMode('until_date');
                          setSeriesConflicts([]);
                        }}
                        className="accent-[#3F5E4D]"
                      />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink whitespace-nowrap">Hasta fecha</span>
                        <input
                          type="date"
                          min={startDate || undefined}
                          disabled={endMode !== 'until_date'}
                          value={untilDate}
                          onChange={(e) => {
                            setUntilDate(e.target.value);
                            setSeriesConflicts([]);
                          }}
                          className="w-36 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink disabled:opacity-50 focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20"
                        />
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-2">
              Estado de la Cita
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[]).map((st) => {
                const conf = APPOINTMENT_STATUS_CONFIG[st];
                const clinical = CLINICAL_STATUS_STYLES[st];
                const isSelected = status === st;
                return (
                  <button
                    type="button"
                    key={st}
                    onClick={() => handleQuickStatusChange(st)}

                    className={`flex items-center justify-center gap-2 px-3 py-1 rounded-lg text-xs font-medium border border-l-[3px] ${clinical.accent} transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                      isSelected
                        ? `${clinical.bg} ${clinical.border} ${clinical.text} ring-2 ring-brand-ring/25 font-semibold`
                        : 'bg-surface border-line text-ink-muted hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
                    }`}
                  >
                    <span>{conf.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              <Palette className="h-3.5 w-3.5 text-brand-text" />
              Etiqueta de Color Personalizada
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {APPOINTMENT_COLOR_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.hex}
                  onClick={() => setTypeColor(preset.hex)}
                  className={`h-7 w-7 rounded-full transition-transform flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                    typeColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'scale-110 ring-2 ring-[#2C2824]/25'
                      : 'hover:scale-105 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.name}
                >
                  {typeColor.toLowerCase() === preset.hex.toLowerCase() && (
                    <span className="h-1.5 w-1.5 rounded-full bg-surface" />
                  )}
                </button>
              ))}
              <div className="flex items-center gap-1.5 ml-2 border-l border-line pl-3">
                <input
                  type="color"
                  value={typeColor}
                  onChange={(e) => setTypeColor(e.target.value)}
                  className="h-7 w-7 rounded border border-line-strong cursor-pointer p-0 bg-transparent"
                  title="Elegir color personalizado"
                />
                <span className="text-[11px] text-ink-muted font-mono tabular-nums">{typeColor}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5">
              Notas u Observaciones (Opcional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas clínicas previas, recordatorio para la sesión, modalidad (presencial / online)..."
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder-ink-faint leading-relaxed hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 resize-none transition-colors"
            />
          </div>

          {showDeleteConfirm && (
            <div className="rounded-lg border border-danger-border bg-danger-tint p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-danger-text flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-serif text-sm font-semibold text-danger-text">
                    {appointmentToEdit?.series_id ? '¿Eliminar cita recurrente?' : '¿Eliminar esta cita?'}
                  </h4>
                  <p className="text-xs text-danger-deep-text mt-1">
                    {appointmentToEdit?.series_id
                      ? 'Esta cita forma parte de una serie. Elige el alcance de la eliminación (las citas completadas se conservan).'
                      : 'Esta acción quitará la cita permanentemente de la agenda. No podrá recuperarse.'}
                  </p>

                  {appointmentToEdit?.series_id && (
                    <div className="mt-3 space-y-1.5">
                      {DELETE_SCOPE_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                            deleteScope === opt.value
                              ? 'bg-surface border-danger-border ring-1 ring-danger-text/30'
                              : 'bg-surface/80 border-danger-border/50 hover:bg-surface'
                          }`}
                        >
                          <input
                            type="radio"
                            name="delete-series-scope"
                            value={opt.value}
                            checked={deleteScope === opt.value}
                            onChange={() => setDeleteScope(opt.value)}
                            className="mt-0.5 accent-[#8E3B33]"
                          />
                          <div>
                            <div className="text-xs font-semibold text-ink">{opt.label}</div>
                            <div className="text-[11px] text-ink-muted">{opt.description}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="px-3 py-1.5 rounded-lg bg-[#8E3B33] text-white text-xs font-semibold hover:bg-[#7A312A] active:bg-[#692923] transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    >
                      {deleting ? 'Eliminando...' : 'Confirmar eliminación'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="px-3 py-1.5 rounded-lg bg-surface border border-danger-border text-danger-text text-xs font-medium hover:bg-danger-tint-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          </div>
        </form>

        {showEditScopeModal && appointmentToEdit?.series_id && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2C2824]/50 backdrop-blur-[1px] p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-scope-title"
              className="w-full max-w-md rounded-lg border border-line bg-surface p-5 shadow-lg space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success-tint border border-success-border text-brand-text shrink-0">
                  <Repeat className="h-4 w-4" />
                </div>
                <div>
                  <h4 id="edit-scope-title" className="font-serif text-base font-semibold text-ink">
                    Editar cita recurrente
                  </h4>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Esta cita pertenece a una serie. ¿A qué citas deseas aplicar estos cambios?
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {EDIT_SCOPE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                      editScope === opt.value
                        ? 'bg-success-tint/60 border-brand-border ring-1 ring-brand-ring/25'
                        : 'bg-surface-raised border-line hover:border-line-emphasis'
                    }`}
                  >
                    <input
                      type="radio"
                      name="edit-series-scope"
                      value={opt.value}
                      checked={editScope === opt.value}
                      onChange={() => setEditScope(opt.value)}
                      className="mt-0.5 accent-[#3F5E4D]"
                    />
                    <div>
                      <div className="text-xs font-semibold text-ink">{opt.label}</div>
                      <div className="text-[11px] text-ink-muted mt-0.5">{opt.description}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-soft">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowEditScopeModal(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-line-strong bg-surface text-ink-soft text-xs font-medium hover:bg-surface-hover hover:text-ink transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => executeUpdate(editScope)}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#3F5E4D] text-white text-xs font-semibold hover:bg-[#35503F] active:bg-[#2E4739] transition-colors disabled:bg-surface-hover disabled:text-ink-faint disabled:cursor-not-allowed"
                >
                  {saving ? 'Guardando...' : 'Aplicar cambios'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {isEditing && !showDeleteConfirm && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center gap-1.5 text-xs font-medium text-danger-text hover:bg-danger-tint active:bg-danger-tint-strong px-2.5 py-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Eliminar cita</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || deleting}
              className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || deleting}
              className="primary-action disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isEditing ? 'Guardar Cambios' : 'Agendar Cita'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
