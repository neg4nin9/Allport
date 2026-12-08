import React, { useState, useEffect } from 'react';
import { X, User, Phone, Mail, Calendar, AlertCircle, FileText, HeartPulse, Clock } from 'lucide-react';
import { patientService } from '../../services/patient.service';
import type { Patient, CreatePatientInput, UpdatePatientInput } from '../../types/patient';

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

  if (!isOpen) return null;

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
      setError('El nombre es obligatorio.');
      return;
    }

    if (!formData.last_name.trim()) {
      setError('El apellido es obligatorio.');
      return;
    }

    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError('El formato del correo electrónico no es válido.');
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
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'w-full rounded-md border border-line-strong bg-surface py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule =
    'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';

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
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            {/* 01 · Identificación */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  01
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Identificación</h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="patient-first-name" className={labelClass}>
                    Nombre <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                  </label>
                  <div className="group relative">
                    <User className={iconClass} strokeWidth={1.75} />
                    <input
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
                    Apellidos <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                  </label>
                  <div className="group relative">
                    <User className={iconClass} strokeWidth={1.75} />
                    <input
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
                    <Calendar className={iconClass} strokeWidth={1.75} />
                    <input
                      id="patient-dob"
                      type="date"
                      name="dob"
                      value={formData.dob}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 02 · Contacto */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  02
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Contacto</h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-phone" className={labelClass}>
                    Teléfono
                  </label>
                  <div className="group relative">
                    <Phone className={iconClass} strokeWidth={1.75} />
                    <input
                      id="patient-phone"
                      type="tel"
                      name="phone"
                      placeholder="Ej. +52 55 1234 5678"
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
                    <Mail className={iconClass} strokeWidth={1.75} />
                    <input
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

            {/* 03 · Contacto de Emergencia */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  03
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#8E3B33]/70" />
                <h4 className={`${sectionLabel} flex items-center gap-1.5`}>
                  <HeartPulse className="h-3.5 w-3.5 text-danger-text" strokeWidth={1.75} />
                  Contacto de Emergencia
                </h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="patient-emergency-name" className={labelClass}>
                    Nombre del Contacto
                  </label>
                  <input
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
                    id="patient-emergency-phone"
                    type="tel"
                    name="emergency_contact_phone"
                    placeholder="Ej. +52 55 9876 5432"
                    value={formData.emergency_contact_phone}
                    onChange={handleChange}
                    className={`${fieldClass} px-3.5 tabular-nums`}
                  />
                </div>
              </div>
            </section>

            {/* 04 · Antecedentes */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  04
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <label
                  htmlFor="patient-medical-history"
                  className={`${sectionLabel} flex cursor-pointer items-center gap-1.5`}
                >
                  <FileText className="h-3.5 w-3.5 text-brand-text" strokeWidth={1.75} />
                  Antecedentes / Historial Médico Relevante
                </label>
              </div>
              <textarea
                id="patient-medical-history"
                name="medical_history"
                rows={3}
                placeholder="Diagnósticos previos, alergias, medicación actual, antecedentes familiares relevantes..."
                value={formData.medical_history}
                onChange={handleChange}
                className={`${fieldClass} resize-none px-3.5 leading-relaxed`}
              />
            </section>

            {/* 05 · Frecuencia de sesiones */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  05
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <label
                  htmlFor="patient-session-frequency"
                  className={`${sectionLabel} flex cursor-pointer items-center gap-1.5`}
                >
                  <Clock className="h-3.5 w-3.5 text-brand-text" strokeWidth={1.75} />
                  Frecuencia de Sesiones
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

          {/* Modal Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              Los campos con <span className="text-xs font-semibold leading-none text-danger-bright-text">*</span> son obligatorios
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {loading && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Registrar Paciente'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
