import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  User,
  Mail,
  Lock,
  ShieldCheck,
  AlertCircle,
  UserRound,
} from 'lucide-react';
import { userService } from '../../services/user.service';
import { ApiError, type ApiErrorDetail } from '../../services/api';
import { useModalFocus } from '../../hooks/useModalFocus';
import type { User as AppUser } from '../../types/user';
import type { UserRole } from '../../types/auth';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (user: AppUser) => void;
  userToEdit?: AppUser | null;
}

type FieldName = 'full_name' | 'email' | 'password' | 'role' | 'tutor_id';
type FieldErrors = Partial<Record<FieldName, string[]>>;

const EMPTY_FORM = {
  full_name: '',
  email: '',
  password: '',
  role: 'therapist' as UserRole,
  tutor_id: '',
};

const FIELD_ORDER: FieldName[] = [
  'full_name',
  'email',
  'role',
  'tutor_id',
  'password',
];

const FIELD_IDS: Record<FieldName, string> = {
  full_name: 'user-full-name',
  email: 'user-email',
  role: 'user-role',
  tutor_id: 'user-tutor',
  password: 'user-password',
};

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'admin', label: 'Administrador' },
  { value: 'therapist', label: 'Terapeuta' },
  { value: 'assistant', label: 'Asistente' },
];

function buildFormFromUser(user: AppUser) {
  return {
    full_name: user.full_name || '',
    email: user.email || '',
    password: '',
    role: user.role,
    tutor_id:
      user.tutor_id !== null && user.tutor_id !== undefined
        ? String(user.tutor_id)
        : '',
  };
}

/**
 * Valida un solo campo con el mismo criterio en creación y edición.
 * Devuelve todas las correcciones pendientes para ese campo.
 */
function validateField(
  field: FieldName,
  data: typeof EMPTY_FORM,
  isEditing: boolean,
): string[] {
  const messages: string[] = [];

  if (field === 'full_name') {
    const name = data.full_name.trim();
    if (!name) {
      messages.push('Introduce el nombre completo.');
    } else if (name.length < 2) {
      messages.push('El nombre debe tener al menos 2 caracteres.');
    } else if (name.length > 100) {
      messages.push('El nombre no puede superar los 100 caracteres.');
    }
  }

  if (field === 'email') {
    const email = data.email.trim();
    if (!email) {
      messages.push('Introduce el correo electrónico.');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      messages.push(
        'Introduce un correo válido, como nombre@clinica.com.',
      );
    } else if (email.length > 254) {
      messages.push('El correo no puede superar los 254 caracteres.');
    }
  }

  if (field === 'role') {
    if (!ROLE_OPTIONS.some((option) => option.value === data.role)) {
      messages.push('Selecciona un rol válido.');
    }
  }

  if (field === 'tutor_id') {
    if (data.role === 'assistant' && data.tutor_id) {
      const tutorId = Number(data.tutor_id);
      if (!Number.isInteger(tutorId) || tutorId < 1) {
        messages.push('Selecciona un terapeuta tutor válido.');
      }
    }
  }

  if (field === 'password' && !isEditing) {
    const password = data.password;
    if (!password) {
      messages.push('Crea una contraseña inicial.');
    } else {
      if (password.length < 8 || password.length > 128) {
        messages.push('Debe tener entre 8 y 128 caracteres.');
      }
      if (!/[A-Z]/.test(password)) {
        messages.push('Debe incluir al menos una mayúscula.');
      }
      if (!/[0-9]/.test(password)) {
        messages.push('Debe incluir al menos un número.');
      }
    }
  }

  return messages;
}

function validateAll(data: typeof EMPTY_FORM, isEditing: boolean): FieldErrors {
  const errors: FieldErrors = {};

  for (const field of FIELD_ORDER) {
    if (field === 'password' && isEditing) continue;
    if (field === 'tutor_id' && data.role !== 'assistant') continue;

    const messages = validateField(field, data, isEditing);
    if (messages.length > 0) errors[field] = messages;
  }

  return errors;
}

function compactErrors(errors: FieldErrors): FieldErrors {
  const next: FieldErrors = {};

  for (const field of FIELD_ORDER) {
    const messages = errors[field];
    if (messages && messages.length > 0) next[field] = messages;
  }

  return next;
}

function focusField(field: FieldName) {
  document.getElementById(FIELD_IDS[field])?.focus();
}

/** Traduce el fallo de la operación a una acción comprensible. */
function getOperationMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return 'Tu sesión ya no permite administrar cuentas. Vuelve a iniciar sesión.';
    }
    if (err.status === 409) {
      return 'Ya existe un usuario con ese correo electrónico. Usa otro correo.';
    }
    if (err.status === 429) {
      return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    }
    if (err.status >= 500) {
      return 'No pudimos guardar el usuario. Inténtalo de nuevo en unos minutos.';
    }
    if (err.status === 400) {
      return 'No se pudo guardar el usuario. Revisa los datos marcados e inténtalo de nuevo.';
    }
    if (err.status === 0) {
      return 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.';
    }
    if (err.message) return err.message;
  }

  return 'No se pudo guardar el usuario. Comprueba tu conexión e inténtalo de nuevo.';
}

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages || messages.length === 0) return null;

  return (
    <div id={id} role="alert" className="mt-1.5 space-y-0.5">
      {messages.map((message) => (
        <p key={message} className="text-[11px] leading-relaxed text-danger-text">
          {message}
        </p>
      ))}
    </div>
  );
}

export default function UserModal({
  isOpen,
  onClose,
  onSaved,
  userToEdit,
}: UserModalProps) {
  const isEditing = Boolean(userToEdit);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [therapists, setTherapists] = useState<AppUser[]>([]);
  const [therapistsLoading, setTherapistsLoading] = useState(false);

  useEffect(() => {
    if (userToEdit) {
      setFormData(buildFormFromUser(userToEdit));
    } else {
      setFormData(EMPTY_FORM);
    }
    setFieldErrors({});
    setTouched({});
    setFormError(null);
    setLoading(false);
    setConfirmDiscard(false);
  }, [userToEdit, isOpen]);

  // Carga los terapeutas disponibles para el selector de tutor.
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setTherapistsLoading(true);

    userService
      .getAll()
      .then((users) => {
        if (cancelled) return;
        setTherapists(
          users.filter(
            (u) => u.role === 'therapist' && u.id !== userToEdit?.id,
          ),
        );
      })
      .catch(() => {
        if (!cancelled) setTherapists([]);
      })
      .finally(() => {
        if (!cancelled) setTherapistsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, userToEdit]);

  const isDirty = useMemo(() => {
    if (!isEditing || !userToEdit) return false;

    const baselineTutor =
      userToEdit.tutor_id !== null && userToEdit.tutor_id !== undefined
        ? String(userToEdit.tutor_id)
        : '';
    const currentTutor = formData.role === 'assistant' ? formData.tutor_id : '';

    return (
      formData.full_name.trim() !== (userToEdit.full_name || '').trim() ||
      formData.email.trim().toLowerCase() !==
        (userToEdit.email || '').trim().toLowerCase() ||
      formData.role !== userToEdit.role ||
      currentTutor !== baselineTutor
    );
  }, [formData, isEditing, userToEdit]);

  const hasUnsavedChanges = isEditing
    ? isDirty
    : Boolean(
        formData.full_name.trim() ||
          formData.email.trim() ||
          formData.password ||
          formData.role !== 'therapist' ||
          formData.tutor_id,
      );

  const dialogRef = useModalFocus<HTMLDivElement>(
    isOpen,
    () => {
      if (loading) return;
      if (confirmDiscard) {
        setConfirmDiscard(false);
        return;
      }
      if (hasUnsavedChanges) {
        setConfirmDiscard(true);
        return;
      }
      onClose();
    },
    'user-full-name',
  );

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    const field = name as FieldName;

    const next =
      name === 'role' && value !== 'assistant'
        ? { ...formData, role: value as UserRole, tutor_id: '' }
        : { ...formData, [name]: value };

    setFormData(next);
    setFormError(null);
    setConfirmDiscard(false);

    setFieldErrors((previous) => {
      const updated = { ...previous };
      const shouldValidate = touched[field] || Boolean(previous[field]);

      if (shouldValidate) {
        const messages = validateField(field, next, isEditing);
        if (messages.length > 0) updated[field] = messages;
        else delete updated[field];
      } else {
        delete updated[field];
      }

      if (name === 'role' && value !== 'assistant') {
        delete updated.tutor_id;
      }

      return compactErrors(updated);
    });
  };

  const handleBlur = (field: FieldName) => {
    setTouched((previous) => ({ ...previous, [field]: true }));
    setFieldErrors((previous) =>
      compactErrors({
        ...previous,
        [field]: validateField(field, formData, isEditing),
      }),
    );
  };

  /** Muestra junto al campo los errores de validación que devuelve el servidor. */
  const applyServerValidation = (err: unknown): boolean => {
    if (!(err instanceof ApiError)) return false;

    if (err.status === 409) {
      setFieldErrors((previous) => ({
        ...previous,
        email: [
          'Ya existe un usuario con ese correo electrónico. Usa otro correo.',
        ],
      }));
      focusField('email');
      return true;
    }

    if (err.status === 400 && Array.isArray(err.details)) {
      const mapped: FieldErrors = {};

      for (const detail of err.details as ApiErrorDetail[]) {
        if (!detail || typeof detail.message !== 'string') continue;
        const field = detail.path as FieldName;
        if (FIELD_ORDER.includes(field)) {
          (mapped[field] ??= []).push(detail.message);
        }
      }

      if (Object.keys(mapped).length > 0) {
        const next = compactErrors(mapped);
        setFieldErrors(next);
        const first = FIELD_ORDER.find((field) => next[field]?.length);
        if (first) focusField(first);
        return true;
      }
    }

    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setFormError(null);
    setConfirmDiscard(false);

    if (isEditing && !isDirty) {
      setFormError(
        'No hay cambios que guardar. Modifica al menos un dato antes de guardar.',
      );
      return;
    }

    const errors = validateAll(formData, isEditing);
    setFieldErrors(errors);
    setTouched({
      full_name: true,
      email: true,
      role: true,
      tutor_id: true,
      password: true,
    });

    const firstInvalid = FIELD_ORDER.find((field) => errors[field]?.length);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    setLoading(true);

    try {
      let savedUser: AppUser;

      const basePayload = {
        full_name: formData.full_name.trim(),
        email: formData.email.trim(),
        role: formData.role,
        ...(formData.role === 'assistant'
          ? {
              tutor_id: formData.tutor_id ? Number(formData.tutor_id) : null,
            }
          : {}),
      };

      if (isEditing && userToEdit) {
        savedUser = await userService.update(userToEdit.id, basePayload);
      } else {
        savedUser = await userService.create({
          ...basePayload,
          password: formData.password,
          tutor_id:
            formData.role === 'assistant' && formData.tutor_id
              ? Number(formData.tutor_id)
              : null,
        });
      }

      onSaved(savedUser);
      onClose();
    } catch (err) {
      if (!applyServerValidation(err)) {
        setFormError(getOperationMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass = (hasError: boolean) =>
    `w-full rounded-md border bg-surface py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-danger-border focus:border-danger-border focus:ring-danger-text/20'
        : 'border-line-strong hover:border-line-emphasis focus:border-brand-border focus:ring-brand-ring/20'
    }`;
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';
  const sectionRule =
    'mb-3 flex items-center gap-2 border-b border-line-soft pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted';
  const requiredMark = (
    <span
      aria-hidden="true"
      className="text-xs font-semibold leading-none text-danger-bright-text"
    >
      *
    </span>
  );

  const fullNameErrors = fieldErrors.full_name;
  const emailErrors = fieldErrors.email;
  const roleErrors = fieldErrors.role;
  const tutorErrors = fieldErrors.tutor_id;
  const passwordErrors = fieldErrors.password;
  const noChanges = isEditing && !isDirty;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
        tabIndex={-1}
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Filete de margen superior */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                Administración de cuentas
              </p>
              <h3
                id="user-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar usuario' : 'Nuevo usuario'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {isEditing
                  ? 'Actualiza los datos y permisos de la cuenta.'
                  : 'Registra una cuenta nueva para el equipo.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (loading) return;
              if (hasUnsavedChanges) {
                setConfirmDiscard(true);
                return;
              }
              onClose();
            }}
            disabled={loading}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-60"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 flex-shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{formError}</span>
              </div>
            )}

            {/* 01 · Datos básicos */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  01
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Datos básicos</h4>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="user-full-name" className={labelClass}>
                    Nombre completo {requiredMark}
                  </label>
                  <div className="group relative">
                    <User className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <input
                      id="user-full-name"
                      type="text"
                      name="full_name"
                      autoComplete="name"
                      maxLength={100}
                      placeholder="Ej. Ana García López"
                      value={formData.full_name}
                      onChange={handleChange}
                      onBlur={() => handleBlur('full_name')}
                      aria-invalid={fullNameErrors?.length ? true : undefined}
                      aria-describedby={
                        fullNameErrors?.length ? 'user-full-name-error' : undefined
                      }
                      className={`${fieldClass(Boolean(fullNameErrors?.length))} pl-10 pr-3.5`}
                    />
                  </div>
                  <FieldError id="user-full-name-error" messages={fullNameErrors} />
                </div>

                <div>
                  <label htmlFor="user-email" className={labelClass}>
                    Correo electrónico {requiredMark}
                  </label>
                  <div className="group relative">
                    <Mail className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <input
                      id="user-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      maxLength={254}
                      placeholder="usuario@clinica.com"
                      value={formData.email}
                      onChange={handleChange}
                      onBlur={() => handleBlur('email')}
                      aria-invalid={emailErrors?.length ? true : undefined}
                      aria-describedby={
                        emailErrors?.length ? 'user-email-error' : undefined
                      }
                      className={`${fieldClass(Boolean(emailErrors?.length))} pl-10 pr-3.5`}
                    />
                  </div>
                  <FieldError id="user-email-error" messages={emailErrors} />
                </div>
              </div>
            </section>

            {/* 02 · Rol y permisos */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  02
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={`${sectionLabel} flex items-center gap-1.5`}>
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-brand-text"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Rol y permisos
                </h4>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="user-role" className={labelClass}>
                    Rol {requiredMark}
                  </label>
                  <div className="group relative">
                    <ShieldCheck className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <select
                      id="user-role"
                      name="role"
                      value={formData.role}
                      onChange={handleChange}
                      onBlur={() => handleBlur('role')}
                      aria-invalid={roleErrors?.length ? true : undefined}
                      aria-describedby={
                        roleErrors?.length ? 'user-role-error' : undefined
                      }
                      className={`${fieldClass(Boolean(roleErrors?.length))} cursor-pointer appearance-none pl-10 pr-9`}
                    >
                      {ROLE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                    >
                      ▾
                    </span>
                  </div>
                  <FieldError id="user-role-error" messages={roleErrors} />
                </div>

                {formData.role === 'assistant' && (
                  <div>
                    <label htmlFor="user-tutor" className={labelClass}>
                      Terapeuta tutor{' '}
                      <span className="normal-case tracking-normal text-ink-faint">
                        (opcional)
                      </span>
                    </label>
                    <div className="group relative">
                      <UserRound className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                      <select
                        id="user-tutor"
                        name="tutor_id"
                        value={formData.tutor_id}
                        onChange={handleChange}
                        onBlur={() => handleBlur('tutor_id')}
                        disabled={therapistsLoading}
                        aria-invalid={tutorErrors?.length ? true : undefined}
                        aria-describedby={
                          tutorErrors?.length
                            ? 'user-tutor-error'
                            : 'user-tutor-hint'
                        }
                        className={`${fieldClass(Boolean(tutorErrors?.length))} cursor-pointer appearance-none pl-10 pr-9 disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        <option value="">
                          {therapistsLoading
                            ? 'Cargando terapeutas…'
                            : 'Sin tutor asignado'}
                        </option>
                        {therapists.map((therapist) => (
                          <option key={therapist.id} value={String(therapist.id)}>
                            {therapist.full_name}
                          </option>
                        ))}
                      </select>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
                      >
                        ▾
                      </span>
                    </div>
                    {tutorErrors?.length ? (
                      <FieldError id="user-tutor-error" messages={tutorErrors} />
                    ) : (
                      <p
                        id="user-tutor-hint"
                        className="mt-1.5 text-[11px] leading-relaxed text-ink-faint"
                      >
                        El asistente solo accederá a los pacientes de su tutor.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 03 · Seguridad */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  03
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Seguridad</h4>
              </div>

              {isEditing ? (
                <div className="rounded-md border border-line bg-surface-muted px-3.5 py-3 text-[12px] leading-relaxed text-ink-muted">
                  La contraseña actual se conserva al guardar estos datos. Para
                  cambiarla, cierra esta ventana y usa el botón de contraseña en la
                  tarjeta del usuario.
                </div>
              ) : (
                <div>
                  <label htmlFor="user-password" className={labelClass}>
                    Contraseña inicial {requiredMark}
                  </label>
                  <div className="group relative">
                    <Lock className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <input
                      id="user-password"
                      type="password"
                      name="password"
                      autoComplete="new-password"
                      maxLength={128}
                      placeholder="Mínimo 8 caracteres"
                      value={formData.password}
                      onChange={handleChange}
                      onBlur={() => handleBlur('password')}
                      aria-invalid={passwordErrors?.length ? true : undefined}
                      aria-describedby={
                        passwordErrors?.length
                          ? 'user-password-error'
                          : 'user-password-hint'
                      }
                      className={`${fieldClass(Boolean(passwordErrors?.length))} pl-10 pr-3.5`}
                    />
                  </div>
                  {passwordErrors?.length ? (
                    <FieldError id="user-password-error" messages={passwordErrors} />
                  ) : (
                    <p
                      id="user-password-hint"
                      className="mt-1.5 text-[11px] leading-relaxed text-ink-faint"
                    >
                      Entre 8 y 128 caracteres, con al menos una mayúscula y un
                      número. Comparte esta contraseña inicial con el usuario por un
                      canal privado: al entrar, verá un aviso para cambiarla.
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Confirmación antes de descartar cambios */}
          {confirmDiscard && (
            <div
              role="alertdialog"
              aria-labelledby="discard-changes-title"
              className="shrink-0 border-t border-warning-border bg-warning-tint px-6 py-3"
            >
              <p
                id="discard-changes-title"
                className="text-[13px] leading-relaxed text-warning-accent2-text"
              >
                Tienes cambios sin guardar. Si cierras ahora se perderán.
              </p>
              <div className="mt-2 flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="rounded-md border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                >
                  Seguir editando
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-danger-border bg-surface px-3.5 py-1.5 text-sm font-medium text-danger-text transition-colors hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40"
                >
                  Descartar cambios
                </button>
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              {noChanges ? (
                'No hay cambios pendientes. Modifica un dato para guardar.'
              ) : (
                <>
                  Los campos con {requiredMark} son obligatorios
                </>
              )}
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={() => {
                  if (loading) return;
                  if (hasUnsavedChanges) {
                    setConfirmDiscard(true);
                    return;
                  }
                  onClose();
                }}
                disabled={loading}
                className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading || noChanges}
                title={
                  noChanges
                    ? 'No hay cambios pendientes que guardar'
                    : undefined
                }
                className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {loading && (
                  <div
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent"
                  />
                )}
                {loading
                  ? 'Guardando…'
                  : isEditing
                    ? 'Guardar cambios'
                    : 'Crear usuario'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
