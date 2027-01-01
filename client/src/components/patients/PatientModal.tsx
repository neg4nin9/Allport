import { useFormDialogFocus } from '../ui/useFormDialogFocus';
import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import React, { useState, useEffect } from 'react';
import { XIcon as X, UserIcon as User, PhoneIcon as Phone, EnvelopeSimpleIcon as EnvelopeSimple, CalendarIcon as Calendar, FileTextIcon as FileText, HeartbeatIcon as Heartbeat, ClockIcon as Clock } from '@phosphor-icons/react';
import { patientService } from '../../services/patient.service';
import type { Patient, CreatePatientInput, UpdatePatientInput } from '../../types/patient';
import { createPortal } from 'react-dom';
import { modalPrimaryActionClass, modalSecondaryActionClass } from '../ui/modalFormStyles';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner } from '../ui/Loading';
import { usePresence } from '../../hooks/usePresence';

interface PatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (patient: Patient) => void;
  patientToEdit?: Patient | null;
}

export default function PatientModal({
  isOpen,
  onClose,
  onSaved,
  patientToEdit,
}: PatientModalProps) {
  const isEditing = Boolean(patientToEdit);

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    dob: '',
    phone: '',
    email: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    medical_history: '',
    session_frequency_weeks: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { mounted, exiting } = usePresence(isOpen, 140);

  useEffect(() => {
    if (patientToEdit) {
      setFormData({
        first_name: patientToEdit.first_name || '',
        last_name: patientToEdit.last_name || '',
        dob: patientToEdit.dob || '',
        phone: patientToEdit.phone || '',
        email: patientToEdit.email || '',
        emergency_contact_name: patientToEdit.emergency_contact_name || '',
        emergency_contact_phone: patientToEdit.emergency_contact_phone || '',
        medical_history: patientToEdit.medical_history || '',
        session_frequency_weeks: patientToEdit.session_frequency_weeks != null
          ? String(patientToEdit.session_frequency_weeks)
          : '',
      });
    } else {
      setFormData({
        first_name: '',
        last_name: '',
        dob: '',
        phone: '',
        email: '',
        emergency_contact_name: '',
        emergency_contact_phone: '',
        medical_history: '',
        session_frequency_weeks: '',
      });
    }
    setError(null);
  }, [patientToEdit, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useFormDialogFocus(isOpen, 'patient-modal-title');

  if (!mounted) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.first_name.trim()) {
      focusFormField('patient-first-name', 'El nombre es obligatorio.', setError);
      return;
    }

    if (!formData.last_name.trim()) {
      focusFormField('patient-last-name', 'El apellido es obligatorio.', setError);
      return;
    }

    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      focusFormField('patient-email', 'El formato del correo electrónico no es válido.', setError);
      return;
    }

    setLoading(true);

    try {
      const payload: CreatePatientInput | UpdatePatientInput = {
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        dob: formData.dob.trim() || null,
        phone: formData.phone.trim() || null,
        email: formData.email.trim() || null,
        emergency_contact_name: formData.emergency_contact_name.trim() || null,
        emergency_contact_phone: formData.emergency_contact_phone.trim() || null,
        medical_history: formData.medical_history.trim() || null,
        session_frequency_weeks: formData.session_frequency_weeks
          ? Number(formData.session_frequency_weeks)
          : null,
      };

      let savedPatient: Patient;

      if (isEditing && patientToEdit) {
        savedPatient = await patientService.update(patientToEdit.id, payload);
      } else {
        savedPatient = await patientService.create(payload as CreatePatientInput);
      }

      onSaved(savedPatient);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al guardar el paciente. Por favor intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 flex h-6 items-center text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule =
    'mb-2 flex items-center gap-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';

  return createPortal((
    <div
      aria-hidden={exiting}
      ref={(element) => {
        if (!element) return;
        element.inert = exiting;
        if (exiting && document.activeElement instanceof HTMLElement && element.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      }}
      className={`${exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'} fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]`}
    >
      <div
        role="dialog"
        aria-modal={!exiting}
        aria-hidden={exiting}
        aria-labelledby="patient-modal-title"
        className={`${exiting ? 'modal-panel-exit' : 'modal-panel-enter'} relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <User className="h-4 w-4" weight="regular" />
            </div>
            <div className="min-w-0">
              <h3
                id="patient-modal-title"
                className="font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar Información del Paciente' : 'Nuevo paciente'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <X className="h-4 w-4" weight="regular" />
          </button>
        </div>

        <form
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            <ErrorPopover message={error || ''} />

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Identificación</h4>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="patient-first-name" className={labelClass}>
                    Nombre <RequiredMark />
                  </label>
                  <div className="group relative">
                    <User className={iconClass} weight="regular" />
                    <input
                      autoComplete="off"
                      id="patient-first-name"
                      type="text"
                      name="first_name"
                      required
                      placeholder="Ej. Ana"
                      value={formData.first_name}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="patient-last-name" className={labelClass}>
                    Apellidos <RequiredMark />
                  </label>
                  <div className="group relative">
                    <User className={iconClass} weight="regular" />
                    <input
                      autoComplete="off"
                      id="patient-last-name"
                      type="text"
                      name="last_name"
                      required
                      placeholder="Ej. García López"
                      value={formData.last_name}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="patient-dob" className={labelClass}>
                    Fecha de Nacimiento
                  </label>
                  <div className="group relative">
                    <Calendar className={iconClass} weight="regular" />
                    <input
                      id="patient-dob"
                      type="date"
                      name="dob"
                      value={formData.dob}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5 tabular-nums`}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Contacto</h4>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-phone" className={labelClass}>
                    Teléfono
                  </label>
                  <div className="group relative">
                    <Phone className={iconClass} weight="regular" />
                    <input
                      autoComplete="off"
                      id="patient-phone"
                      type="tel"
                      name="phone"
                      placeholder="Ej. 1234 5678"
                      value={formData.phone}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="patient-email" className={labelClass}>
                    Correo Electrónico
                  </label>
                  <div className="group relative">
                    <EnvelopeSimple className={iconClass} weight="regular" />
                    <input
                      autoComplete="off"
                      id="patient-email"
                      type="email"
                      name="email"
                      placeholder="paciente@ejemplo.com"
                      value={formData.email}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div className={sectionRule}>
                <h4 className={`${sectionLabel} flex items-center gap-1.5`}>
                  <Heartbeat className="h-3.5 w-3.5 text-danger-text" weight="regular" />
                  Contacto de Emergencia
                </h4>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-emergency-name" className={labelClass}>
                    Nombre del Contacto
                  </label>
                  <input
                    autoComplete="off"
                    id="patient-emergency-name"
                    type="text"
                    name="emergency_contact_name"
                    placeholder="Ej. Roberto García (Padre)"
                    value={formData.emergency_contact_name}
                    onChange={handleChange}
                    className={`${fieldClass} px-3.5`}
                  />
                </div>

                <div>
                  <label htmlFor="patient-emergency-phone" className={labelClass}>
                    Teléfono del Contacto
                  </label>
                  <input
                    autoComplete="off"
                    id="patient-emergency-phone"
                    type="tel"
                    name="emergency_contact_phone"
                    placeholder="Ej. 9876 5432"
                    value={formData.emergency_contact_phone}
                    onChange={handleChange}
                    className={`${fieldClass} px-3.5 tabular-nums`}
                  />
                </div>
              </div>
            </section>

            <section>
              <div className={sectionRule}>
                <label
                  htmlFor="patient-medical-history"
                  className={`${sectionLabel} flex cursor-pointer items-center gap-1.5`}
                >
                  <FileText className="h-3.5 w-3.5 text-brand-text" weight="regular" />
                  Antecedentes / Historial Médico Relevante
                </label>
              </div>
              <textarea
                autoComplete="off"
                id="patient-medical-history"
                name="medical_history"
                rows={3}
                placeholder="Diagnósticos previos, alergias, medicación actual, antecedentes familiares relevantes..."
                value={formData.medical_history}
                onChange={handleChange}
                className={`${fieldClass} h-auto resize-none py-2.5 leading-relaxed`}
              />
            </section>

            <section>
              <div className={sectionRule}>
                <label
                  htmlFor="patient-session-frequency"
                  className={`${sectionLabel} flex cursor-pointer items-center gap-1.5`}
                >
                  <Clock className="h-3.5 w-3.5 text-brand-text" weight="regular" />
                  Frecuencia de Sesiones
                </label>
              </div>
              <div className="flex items-center gap-3">
                <div className="group relative w-40">
                  <Clock className={iconClass} weight="regular" />
                  <input
                    id="patient-session-frequency"
                    type="number"
                    name="session_frequency_weeks"
                    min={1}
                    max={52}
                    placeholder="—"
                    value={formData.session_frequency_weeks}
                    onChange={handleChange}
                    className={`${fieldClass} pl-10 pr-3.5 tabular-nums`}
                  />
                </div>
                <span className="text-sm text-ink-muted">semanas entre sesiones</span>
              </div>
              <p className="mt-1.5 text-[11px] text-ink-faint">
                Si la última sesión supera este umbral, el paciente mostrará una alerta de seguimiento.
              </p>
            </section>
          </div>

            <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className={modalSecondaryActionClass}
              >
                Cancelar
              </button>
              <SubmitAction
                reason={!formData.first_name.trim()
                  ? 'Completa el nombre.'
                  : !formData.last_name.trim()
                  ? 'Completa el apellido.'
                  : ''}
                type="submit"
                disabled={loading}
                className={modalPrimaryActionClass}
              >
                {loading && (
                  <LoadingSpinner size="sm" className="text-white" />
                )}
                {isEditing ? 'Guardar cambios' : 'Registrar paciente'}
              </SubmitAction>
            </div>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
}
