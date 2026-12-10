import React, { useState, useEffect, useRef } from 'react';
import { X, User, Phone, Mail, Calendar, AlertCircle, FileText, HeartPulse, Clock } from 'lucide-react';
import { patientService } from '../../services/patient.service';
import type { Patient, CreatePatientInput, UpdatePatientInput } from '../../types/patient';

interface PatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (patient: Patient) => void;
  patientToEdit?: Patient | null;
}

const emptyForm = {
  first_name: '',
  last_name: '',
  dob: '',
  phone: '',
  email: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  medical_history: '',
  session_frequency_weeks: '',
};

type FormData = typeof emptyForm;
type FieldName = keyof FormData;
type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_IDS: Record<FieldName, string> = {
  first_name: 'patient-first-name',
  last_name: 'patient-last-name',
  dob: 'patient-dob',
  phone: 'patient-phone',
  email: 'patient-email',
  emergency_contact_name: 'patient-emergency-name',
  emergency_contact_phone: 'patient-emergency-phone',
  medical_history: 'patient-medical-history',
  session_frequency_weeks: 'patient-session-frequency',
};

/** Orden en el que se recorre el formulario para enfocar el primer error. */
const FIELD_ORDER: FieldName[] = [
  'first_name',
  'last_name',
  'dob',
  'phone',
  'email',
  'emergency_contact_name',
  'emergency_contact_phone',
  'session_frequency_weeks',
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_RE = /^[0-9+\-().\s]+$/;

function phoneDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function validateField(name: FieldName, data: FormData): string | undefined {
  switch (name) {
    case 'first_name':
      if (!data.first_name.trim()) return 'Indica el nombre del paciente.';
      if (data.first_name.trim().length > 100) return 'El nombre no puede superar los 100 caracteres.';
      return undefined;
    case 'last_name':
      if (!data.last_name.trim()) return 'Indica los apellidos del paciente.';
      if (data.last_name.trim().length > 100) return 'Los apellidos no pueden superar los 100 caracteres.';
      return undefined;
    case 'dob':
      if (data.dob && data.dob > todayIsoDate()) {
        return 'La fecha de nacimiento no puede ser futura.';
      }
      return undefined;
    case 'phone': {
      const value = data.phone.trim();
      if (!value) return undefined;
      if (!PHONE_ALLOWED_RE.test(value)) {
        return 'Usa solo números, espacios, guiones, paréntesis y el signo +.';
      }
      const digits = phoneDigits(value);
      if (digits.length < 7 || digits.length > 15) {
        return 'Introduce un teléfono válido de 7 a 15 dígitos.';
      }
      return undefined;
    }
    case 'email': {
      const value = data.email.trim();
      if (!value) return undefined;
      if (!EMAIL_RE.test(value)) {
        return 'Introduce un correo electrónico válido, como nombre@clinica.com.';
      }
      return undefined;
    }
    case 'emergency_contact_name': {
      const name = data.emergency_contact_name.trim();
      const phone = data.emergency_contact_phone.trim();
      if (name && !phone) return 'Añade el teléfono del contacto de emergencia.';
      if (name.length > 150) return 'El nombre del contacto no puede superar los 150 caracteres.';
      return undefined;
    }
    case 'emergency_contact_phone': {
      const name = data.emergency_contact_name.trim();
      const phone = data.emergency_contact_phone.trim();
      if (phone && !name) return 'Indica el nombre del contacto de emergencia.';
      if (!phone) return undefined;
      if (!PHONE_ALLOWED_RE.test(phone)) {
        return 'Usa solo números, espacios, guiones, paréntesis y el signo +.';
      }
      const digits = phoneDigits(phone);
      if (digits.length < 7 || digits.length > 15) {
        return 'Introduce un teléfono válido de 7 a 15 dígitos.';
      }
      return undefined;
    }
    case 'medical_history':
      if (data.medical_history.length > 10_000) {
        return 'Los antecedentes no pueden superar los 10 000 caracteres.';
      }
      return undefined;
    case 'session_frequency_weeks': {
      const value = data.session_frequency_weeks.trim();
      if (!value) return undefined;
      const weeks = Number(value);
      if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) {
        return 'Indica un número de semanas entre 1 y 52.';
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

function collectErrors(data: FormData): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of FIELD_ORDER) {
    const message = validateField(field, data);
    if (message) errors[field] = message;
  }
  return errors;
}

/** Traduce detalles de validación del backend a los campos del formulario. */
function mapServerDetails(details: unknown): FieldErrors {
  const mapped: FieldErrors = {};
  if (!Array.isArray(details)) return mapped;
  for (const issue of details) {
    if (!issue || typeof issue !== 'object') continue;
    const { path, message } = issue as { path?: unknown; message?: unknown };
    if (typeof path === 'string' && path in FIELD_IDS && typeof message === 'string') {
      mapped[path as FieldName] = message;
    }
  }
  return mapped;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-start gap-1 text-[11px] leading-snug text-danger-text">
      <AlertCircle className="mt-0.5 h-3 w-3 flex-shrink-0" strokeWidth={2} />
      <span>{message}</span>
    </p>
  );
}

export default function PatientModal({
  isOpen,
  onClose,
  onSaved,
  patientToEdit,
}: PatientModalProps) {
  const isEditing = Boolean(patientToEdit);

  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const initialFormRef = useRef<FormData>(emptyForm);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const next: FormData = patientToEdit
      ? {
          first_name: patientToEdit.first_name || '',
          last_name: patientToEdit.last_name || '',
          dob: patientToEdit.dob || '',
          phone: patientToEdit.phone || '',
          email: patientToEdit.email || '',
          emergency_contact_name: patientToEdit.emergency_contact_name || '',
          emergency_contact_phone: patientToEdit.emergency_contact_phone || '',
          medical_history: patientToEdit.medical_history || '',
          session_frequency_weeks:
            patientToEdit.session_frequency_weeks != null
              ? String(patientToEdit.session_frequency_weeks)
              : '',
        }
      : { ...emptyForm };

    setFormData(next);
    initialFormRef.current = next;
    setErrors({});
    setSubmitError(null);
  }, [patientToEdit, isOpen]);

  // Enfocar el primer campo al abrir, una vez montado el contenido.
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => firstFieldRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const isDirty = JSON.stringify(formData) !== JSON.stringify(initialFormRef.current);

  const requestClose = () => {
    if (loading) return;
    if (isDirty && !window.confirm('Tienes cambios sin guardar. ¿Cerrar de todas formas?')) {
      return;
    }
    onClose();
  };

  // Se registra en cada render para que `requestClose` use el estado actual.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        requestClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  });

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    const field = name as FieldName;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[field] && !(field.startsWith('emergency_contact') && (prev.emergency_contact_name || prev.emergency_contact_phone))) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      if (field === 'emergency_contact_name' || field === 'emergency_contact_phone') {
        delete next.emergency_contact_name;
        delete next.emergency_contact_phone;
      }
      return next;
    });
  };

  const handleBlur = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const field = e.target.name as FieldName;
    setErrors((prev) => {
      const next = { ...prev };
      const fields: FieldName[] =
        field === 'emergency_contact_name' || field === 'emergency_contact_phone'
          ? ['emergency_contact_name', 'emergency_contact_phone']
          : [field];
      for (const f of fields) {
        const message = validateField(f, formData);
        if (message) next[f] = message;
        else delete next[f];
      }
      return next;
    });
  };

  const focusFirstError = (fieldErrors: FieldErrors) => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (first) {
      const element = document.getElementById(FIELD_IDS[first]);
      element?.focus();
      element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setSubmitError(null);

    const fieldErrors = collectErrors(formData);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setSubmitError('Revisa los campos marcados para continuar.');
      focusFirstError(fieldErrors);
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
      const serverErrors = mapServerDetails(err?.details);
      if (Object.keys(serverErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...serverErrors }));
        setSubmitError('Revisa los campos marcados para continuar.');
        focusFirstError(serverErrors);
      } else {
        setSubmitError(
          err?.message && err.status !== 400
            ? err.message
            : 'No se pudo guardar el paciente. Revisa los datos y vuelve a intentarlo.',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const optionalClass =
    'ml-1 normal-case tracking-normal text-[10px] font-normal text-ink-faint';
  const requiredMark = (
    <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">
      *
    </span>
  );

  const fieldClass = (hasError: boolean, extra = '') =>
    `w-full rounded-md border bg-surface py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-danger-border focus:border-danger-border focus:ring-danger-text/20'
        : 'border-line-strong hover:border-line-emphasis focus:border-brand-border focus:ring-brand-ring/20'
    } ${extra}`;
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule =
    'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';
  const sectionHelp = 'mt-1.5 mb-3 text-[11px] leading-relaxed text-ink-faint';

  const describedBy = (...ids: Array<string | false | undefined>) =>
    ids.filter(Boolean).join(' ') || undefined;

  return (
    <div className="fixed h-full inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Filete de margen superior */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <User className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                Expediente clínico
              </p>
              <h3
                id="patient-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar Información del Paciente' : 'Nuevo Paciente'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {isEditing
                  ? 'Modifica los datos del expediente'
                  : 'Ingresa los datos para registrar un nuevo expediente'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
            <p className="rounded-md border border-line-soft bg-surface-raised/50 px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-muted">
              Los campos con <span className="font-semibold text-danger-bright-text">*</span> son
              obligatorios. Puedes completar el resto más tarde.
            </p>

            {submitError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
                <span>{submitError}</span>
              </div>
            )}

            {/* 01 · Identificación */}
            <section aria-labelledby="patient-section-identification">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  01
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 id="patient-section-identification" className={sectionLabel}>
                  Identificación
                </h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="patient-first-name" className={labelClass}>
                    Nombre {requiredMark}
                  </label>
                  <div className="group relative">
                    <User className={iconClass} strokeWidth={1.75} />
                    <input
                      ref={firstFieldRef}
                      id="patient-first-name"
                      type="text"
                      name="first_name"
                      aria-required="true"
                      aria-invalid={Boolean(errors.first_name)}
                      aria-describedby={describedBy(errors.first_name && 'patient-first-name-error')}
                      placeholder="Ej. Ana"
                      maxLength={100}
                      value={formData.first_name}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={fieldClass(Boolean(errors.first_name), 'pl-10 pr-3.5')}
                    />
                  </div>
                  <FieldError id="patient-first-name-error" message={errors.first_name} />
                </div>

                <div>
                  <label htmlFor="patient-last-name" className={labelClass}>
                    Apellidos {requiredMark}
                  </label>
                  <div className="group relative">
                    <User className={iconClass} strokeWidth={1.75} />
                    <input
                      id="patient-last-name"
                      type="text"
                      name="last_name"
                      aria-required="true"
                      aria-invalid={Boolean(errors.last_name)}
                      aria-describedby={describedBy(errors.last_name && 'patient-last-name-error')}
                      placeholder="Ej. García López"
                      maxLength={100}
                      value={formData.last_name}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={fieldClass(Boolean(errors.last_name), 'pl-10 pr-3.5')}
                    />
                  </div>
                  <FieldError id="patient-last-name-error" message={errors.last_name} />
                </div>

                <div>
                  <label htmlFor="patient-dob" className={labelClass}>
                    Fecha de Nacimiento <span className={optionalClass}>Opcional</span>
                  </label>
                  <div className="group relative">
                    <Calendar className={iconClass} strokeWidth={1.75} />
                    <input
                      id="patient-dob"
                      type="date"
                      name="dob"
                      max={todayIsoDate()}
                      aria-invalid={Boolean(errors.dob)}
                      aria-describedby={describedBy(
                        'patient-dob-help',
                        errors.dob && 'patient-dob-error',
                      )}
                      value={formData.dob}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={fieldClass(Boolean(errors.dob), 'pl-10 pr-3.5')}
                    />
                  </div>
                  <p id="patient-dob-help" className="mt-1.5 text-[11px] text-ink-faint">
                    No puede ser una fecha futura.
                  </p>
                  <FieldError id="patient-dob-error" message={errors.dob} />
                </div>
              </div>
            </section>

            {/* 02 · Contacto */}
            <section aria-labelledby="patient-section-contact">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  02
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 id="patient-section-contact" className={sectionLabel}>
                  Contacto
                </h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-phone" className={labelClass}>
                    Teléfono <span className={optionalClass}>Opcional</span>
                  </label>
                  <div className="group relative">
                    <Phone className={iconClass} strokeWidth={1.75} />
                    <input
                      id="patient-phone"
                      type="tel"
                      name="phone"
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={describedBy(
                        'patient-phone-help',
                        errors.phone && 'patient-phone-error',
                      )}
                      placeholder="Ej. +52 55 1234 5678"
                      maxLength={40}
                      value={formData.phone}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={fieldClass(Boolean(errors.phone), 'pl-10 pr-3.5')}
                    />
                  </div>
                  <p id="patient-phone-help" className="mt-1.5 text-[11px] text-ink-faint">
                    Acepta espacios, guiones y paréntesis.
                  </p>
                  <FieldError id="patient-phone-error" message={errors.phone} />
                </div>

                <div>
                  <label htmlFor="patient-email" className={labelClass}>
                    Correo Electrónico <span className={optionalClass}>Opcional</span>
                  </label>
                  <div className="group relative">
                    <Mail className={iconClass} strokeWidth={1.75} />
                    <input
                      id="patient-email"
                      type="email"
                      name="email"
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={describedBy(
                        'patient-email-help',
                        errors.email && 'patient-email-error',
                      )}
                      placeholder="paciente@ejemplo.com"
                      value={formData.email}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={fieldClass(Boolean(errors.email), 'pl-10 pr-3.5')}
                    />
                  </div>
                  <p id="patient-email-help" className="mt-1.5 text-[11px] text-ink-faint">
                    Ejemplo: nombre@clinica.com.
                  </p>
                  <FieldError id="patient-email-error" message={errors.email} />
                </div>
              </div>
            </section>

            {/* 03 · Contacto de Emergencia */}
            <section aria-labelledby="patient-section-emergency">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  03
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#8E3B33]/70" />
                <h4
                  id="patient-section-emergency"
                  className={`${sectionLabel} flex items-center gap-1.5`}
                >
                  <HeartPulse className="h-3.5 w-3.5 text-danger-text" strokeWidth={1.75} />
                  Contacto de Emergencia <span className={optionalClass}>Opcional</span>
                </h4>
              </div>
              <p className={sectionHelp}>
                Completa nombre y teléfono solo si el paciente autoriza un contacto de emergencia.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-emergency-name" className={labelClass}>
                    Nombre del Contacto
                  </label>
                  <input
                    id="patient-emergency-name"
                    type="text"
                    name="emergency_contact_name"
                    aria-invalid={Boolean(errors.emergency_contact_name)}
                    aria-describedby={describedBy(
                      errors.emergency_contact_name && 'patient-emergency-name-error',
                    )}
                    placeholder="Ej. Roberto García (Padre)"
                    maxLength={150}
                    value={formData.emergency_contact_name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={fieldClass(Boolean(errors.emergency_contact_name), 'px-3.5')}
                  />
                  <FieldError
                    id="patient-emergency-name-error"
                    message={errors.emergency_contact_name}
                  />
                </div>

                <div>
                  <label htmlFor="patient-emergency-phone" className={labelClass}>
                    Teléfono del Contacto
                  </label>
                  <input
                    id="patient-emergency-phone"
                    type="tel"
                    name="emergency_contact_phone"
                    aria-invalid={Boolean(errors.emergency_contact_phone)}
                    aria-describedby={describedBy(
                      errors.emergency_contact_phone && 'patient-emergency-phone-error',
                    )}
                    placeholder="Ej. +52 55 9876 5432"
                    maxLength={40}
                    value={formData.emergency_contact_phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={fieldClass(
                      Boolean(errors.emergency_contact_phone),
                      'px-3.5 tabular-nums',
                    )}
                  />
                  <FieldError
                    id="patient-emergency-phone-error"
                    message={errors.emergency_contact_phone}
                  />
                </div>
              </div>
            </section>

            {/* 04 · Antecedentes */}
            <section aria-labelledby="patient-section-history">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  04
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <label
                  htmlFor="patient-medical-history"
                  id="patient-section-history"
                  className={`${sectionLabel} flex cursor-pointer items-center gap-1.5`}
                >
                  <FileText className="h-3.5 w-3.5 text-brand-text" strokeWidth={1.75} />
                  Antecedentes / Historial Médico Relevante
                </label>
              </div>
              <p className={sectionHelp}>
                Opcional. Registra diagnósticos previos, alergias o medicación relevante.
              </p>
              <textarea
                id="patient-medical-history"
                name="medical_history"
                rows={3}
                aria-invalid={Boolean(errors.medical_history)}
                aria-describedby={describedBy(
                  errors.medical_history && 'patient-medical-history-error',
                )}
                placeholder="Diagnósticos previos, alergias, medicación actual, antecedentes familiares relevantes..."
                maxLength={10_000}
                value={formData.medical_history}
                onChange={handleChange}
                onBlur={handleBlur}
                className={fieldClass(Boolean(errors.medical_history), 'resize-none px-3.5 leading-relaxed')}
              />
              <FieldError id="patient-medical-history-error" message={errors.medical_history} />
            </section>

            {/* 05 · Frecuencia de sesiones */}
            <section aria-labelledby="patient-section-frequency">
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  05
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <label
                  htmlFor="patient-session-frequency"
                  id="patient-section-frequency"
                  className={`${sectionLabel} flex cursor-pointer items-center gap-1.5`}
                >
                  <Clock className="h-3.5 w-3.5 text-brand-text" strokeWidth={1.75} />
                  Frecuencia de Sesiones <span className={optionalClass}>Opcional</span>
                </label>
              </div>
              <div className="flex items-center gap-3">
                <div className="group relative w-40">
                  <Clock className={iconClass} strokeWidth={1.75} />
                  <input
                    id="patient-session-frequency"
                    type="number"
                    name="session_frequency_weeks"
                    min={1}
                    max={52}
                    aria-invalid={Boolean(errors.session_frequency_weeks)}
                    aria-describedby={describedBy(
                      'patient-frequency-help',
                      errors.session_frequency_weeks && 'patient-session-frequency-error',
                    )}
                    placeholder="—"
                    value={formData.session_frequency_weeks}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={fieldClass(
                      Boolean(errors.session_frequency_weeks),
                      'pl-10 pr-3.5 tabular-nums',
                    )}
                  />
                </div>
                <span className="text-sm text-ink-muted">semanas entre sesiones</span>
              </div>
              <p id="patient-frequency-help" className="mt-1.5 text-[11px] text-ink-faint">
                Si la última sesión supera este umbral, el paciente mostrará una alerta de seguimiento.
              </p>
              <FieldError
                id="patient-session-frequency-error"
                message={errors.session_frequency_weeks}
              />
            </section>
          </div>

          {/* Modal Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              {isEditing && !isDirty ? 'No hay cambios sin guardar' : 'Los cambios se guardan al confirmar'}
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={requestClose}
                disabled={loading}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading || (isEditing && !isDirty)}
                aria-busy={loading}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {loading && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" />
                )}
                {loading
                  ? isEditing
                    ? 'Guardando...'
                    : 'Registrando...'
                  : isEditing
                    ? 'Guardar Cambios'
                    : 'Registrar Paciente'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
