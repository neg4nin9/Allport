import React, { useEffect, useState } from 'react';
import { X, Lock, KeyRound, AlertCircle } from 'lucide-react';
import { userService } from '../../services/user.service';
import { ApiError, type ApiErrorDetail } from '../../services/api';
import { useModalFocus } from '../../hooks/useModalFocus';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  userName: string;
  isAdminReset?: boolean;
  onSuccess?: () => void;
}

type PasswordField = 'current_password' | 'new_password' | 'confirm_password';
type FieldErrors = Partial<Record<PasswordField, string[]>>;

const EMPTY_FORM = {
  current_password: '',
  new_password: '',
  confirm_password: '',
};

const FIELD_ORDER: PasswordField[] = ['current_password', 'new_password', 'confirm_password'];

const FIELD_IDS: Record<PasswordField, string> = {
  current_password: 'change-password-current',
  new_password: 'change-password-new',
  confirm_password: 'change-password-confirm',
};

/** Comprueba un campo concreto y devuelve todas las correcciones pendientes. */
function validateField(
  field: PasswordField,
  data: typeof EMPTY_FORM,
  isAdminReset: boolean,
): string[] {
  const messages: string[] = [];

  if (field === 'current_password') {
    if (!isAdminReset && !data.current_password) {
      messages.push('Introduce tu contraseña actual.');
    }
  }

  if (field === 'new_password') {
    const password = data.new_password;
    if (!password) {
      messages.push('Crea una nueva contraseña.');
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
      if (!isAdminReset && data.current_password && password === data.current_password) {
        messages.push('Debe ser distinta de la contraseña actual.');
      }
    }
  }

  if (field === 'confirm_password') {
    if (!data.confirm_password) {
      messages.push('Repite la nueva contraseña.');
    } else if (data.new_password !== data.confirm_password) {
      messages.push('Las contraseñas no coinciden.');
    }
  }

  return messages;
}

function validateAll(data: typeof EMPTY_FORM, isAdminReset: boolean): FieldErrors {
  const errors: FieldErrors = {};

  for (const field of FIELD_ORDER) {
    if (field === 'current_password' && isAdminReset) continue;

    const messages = validateField(field, data, isAdminReset);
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

function focusField(field: PasswordField) {
  document.getElementById(FIELD_IDS[field])?.focus();
}

/** Mensajes de operación sin texto técnico ni detalles internos. */
function getOperationMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return 'Tu sesión ya no permite cambiar esta contraseña. Vuelve a iniciar sesión.';
    }
    if (err.status === 429) {
      return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    }
    if (err.status >= 500) {
      return 'No pudimos guardar la contraseña. Inténtalo de nuevo en unos minutos.';
    }
  }

  return 'No se pudo guardar la contraseña. Comprueba tu conexión e inténtalo de nuevo.';
}

export default function ChangePasswordModal({
  isOpen,
  onClose,
  userId,
  userName,
  isAdminReset = false,
  onSuccess,
}: ChangePasswordModalProps) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<PasswordField, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const initialFocusId = isAdminReset ? 'change-password-new' : 'change-password-current';
  const dialogRef = useModalFocus<HTMLDivElement>(
    isOpen,
    () => {
      if (!loading) onClose();
    },
    initialFocusId,
  );

  useEffect(() => {
    if (isOpen) {
      setFormData(EMPTY_FORM);
      setFieldErrors({});
      setTouched({});
      setFormError(null);
      setLoading(false);
    }
  }, [isOpen, userId]);

  if (!isOpen) return null;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const field = event.target.name as PasswordField;
    const next = { ...formData, [field]: event.target.value };
    setFormData(next);
    setFormError(null);

    setFieldErrors((previous) => {
      const updated = { ...previous };
      const shouldValidate = touched[field] || Boolean(previous[field]);

      if (shouldValidate) {
        updated[field] = validateField(field, next, isAdminReset);
      } else {
        delete updated[field];
      }

      if (field === 'new_password' && touched.confirm_password) {
        updated.confirm_password = validateField('confirm_password', next, isAdminReset);
      }

      return compactErrors(updated);
    });
  };

  const handleBlur = (field: PasswordField) => {
    setTouched((previous) => ({ ...previous, [field]: true }));
    setFieldErrors((previous) =>
      compactErrors({
        ...previous,
        [field]: validateField(field, formData, isAdminReset),
      }),
    );
  };

  /**
   * Traslada los errores de validación del servidor al campo correspondiente.
   * Devuelve true si el error ya se ha mostrado junto a un campo.
   */
  const applyServerValidation = (err: unknown): boolean => {
    if (!(err instanceof ApiError)) return false;

    if (err.status === 400 && Array.isArray(err.details)) {
      const mapped: FieldErrors = {};

      for (const detail of err.details as ApiErrorDetail[]) {
        if (!detail || typeof detail.message !== 'string') continue;

        const field = detail.path as PasswordField;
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

    if (err.status === 400 && /distinta de la actual/i.test(err.message)) {
      setFieldErrors({ new_password: ['La nueva contraseña debe ser distinta de la actual.'] });
      focusField('new_password');
      return true;
    }

    return false;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    setFormError(null);

    const errors = validateAll(formData, isAdminReset);
    setFieldErrors(errors);
    setTouched({
      current_password: !isAdminReset,
      new_password: true,
      confirm_password: true,
    });

    const firstInvalid = FIELD_ORDER.find((field) => errors[field]?.length);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    setLoading(true);

    try {
      await userService.changePassword(userId, {
        ...(isAdminReset ? {} : { current_password: formData.current_password }),
        new_password: formData.new_password,
        confirm_password: formData.confirm_password,
      });
      setFormData(EMPTY_FORM);
      onSuccess?.();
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
    <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">
      *
    </span>
  );

  const currentErrors = fieldErrors.current_password;
  const newErrors = fieldErrors.new_password;
  const confirmErrors = fieldErrors.confirm_password;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-modal-title"
        tabIndex={-1}
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Filete de margen superior */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                {isAdminReset ? 'Administración de cuentas' : 'Seguridad de la cuenta'}
              </p>
              <h3
                id="change-password-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isAdminReset ? 'Restablecer contraseña' : 'Cambiar contraseña'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {userName
                  ? `Actualiza la contraseña de ${userName}.`
                  : 'Actualiza la contraseña del usuario.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-60"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            {/* 01 · Contraseña actual (solo auto-cambio) */}
            {!isAdminReset && (
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    01
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                  <h4 className={sectionLabel}>Contraseña actual</h4>
                </div>
                <div>
                  <label htmlFor="change-password-current" className={labelClass}>
                    Contraseña actual {requiredMark}
                  </label>
                  <div className="group relative">
                    <Lock className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <input
                      id="change-password-current"
                      type="password"
                      name="current_password"
                      required
                      autoComplete="current-password"
                      placeholder="Introduce tu contraseña actual"
                      value={formData.current_password}
                      onChange={handleChange}
                      onBlur={() => handleBlur('current_password')}
                      aria-invalid={currentErrors?.length ? true : undefined}
                      aria-describedby={currentErrors?.length ? 'change-password-current-error' : undefined}
                      className={`${fieldClass(Boolean(currentErrors?.length))} pl-10 pr-3.5`}
                    />
                  </div>
                  {currentErrors?.length ? (
                    <div id="change-password-current-error" role="alert" className="mt-1.5 space-y-0.5">
                      {currentErrors.map((message) => (
                        <p key={message} className="text-[11px] leading-relaxed text-danger-text">
                          {message}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              </section>
            )}

            {/* Nueva contraseña */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  {isAdminReset ? '01' : '02'}
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Nueva contraseña</h4>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="change-password-new" className={labelClass}>
                    Nueva contraseña {requiredMark}
                  </label>
                  <div className="group relative">
                    <KeyRound className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <input
                      id="change-password-new"
                      type="password"
                      name="new_password"
                      required
                      autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                      value={formData.new_password}
                      onChange={handleChange}
                      onBlur={() => handleBlur('new_password')}
                      aria-invalid={newErrors?.length ? true : undefined}
                      aria-describedby={
                        newErrors?.length
                          ? 'change-password-new-error'
                          : 'change-password-new-hint'
                      }
                      className={`${fieldClass(Boolean(newErrors?.length))} pl-10 pr-3.5`}
                    />
                  </div>
                  {newErrors?.length ? (
                    <div id="change-password-new-error" role="alert" className="mt-1.5 space-y-0.5">
                      {newErrors.map((message) => (
                        <p key={message} className="text-[11px] leading-relaxed text-danger-text">
                          {message}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p id="change-password-new-hint" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                      Entre 8 y 128 caracteres, con al menos una mayúscula y un número.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="change-password-confirm" className={labelClass}>
                    Confirmar nueva contraseña {requiredMark}
                  </label>
                  <div className="group relative">
                    <KeyRound className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                    <input
                      id="change-password-confirm"
                      type="password"
                      name="confirm_password"
                      required
                      autoComplete="new-password"
                      placeholder="Repite la nueva contraseña"
                      value={formData.confirm_password}
                      onChange={handleChange}
                      onBlur={() => handleBlur('confirm_password')}
                      aria-invalid={confirmErrors?.length ? true : undefined}
                      aria-describedby={confirmErrors?.length ? 'change-password-confirm-error' : undefined}
                      className={`${fieldClass(Boolean(confirmErrors?.length))} pl-10 pr-3.5`}
                    />
                  </div>
                  {confirmErrors?.length ? (
                    <div id="change-password-confirm-error" role="alert" className="mt-1.5 space-y-0.5">
                      {confirmErrors.map((message) => (
                        <p key={message} className="text-[11px] leading-relaxed text-danger-text">
                          {message}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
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
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" aria-hidden="true" />
                )}
                {loading
                  ? isAdminReset
                    ? 'Restableciendo…'
                    : 'Guardando…'
                  : isAdminReset
                    ? 'Restablecer contraseña'
                    : 'Guardar contraseña'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
