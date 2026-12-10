import { useEffect, useState } from 'react';
import { AlertTriangle, Lock, Trash2, X } from 'lucide-react';
import { userService } from '../../services/user.service';
import { ApiError } from '../../services/api';
import { useModalFocus } from '../../hooks/useModalFocus';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  userEmail: string;
  onDeleted: () => void;
}

/** Mensajes de operación sin textos técnicos ni detalles internos. */
function getOperationMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return 'Tu sesión ya no permite eliminar la cuenta. Vuelve a iniciar sesión.';
    }
    if (err.status === 429) {
      return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    }
    if (err.status >= 500) {
      return 'No pudimos eliminar la cuenta. Inténtalo de nuevo en unos minutos.';
    }
  }

  return 'No se pudo eliminar la cuenta. Comprueba tu conexión e inténtalo de nuevo.';
}

export default function DeleteAccountModal({
  isOpen,
  onClose,
  userId,
  userEmail,
  onDeleted,
}: DeleteAccountModalProps) {
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const dialogRef = useModalFocus<HTMLDivElement>(
    isOpen,
    () => {
      if (!loading) onClose();
    },
    'delete-account-password',
  );

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirmed(false);
      setPasswordError(null);
      setConfirmError(null);
      setFormError(null);
      setLoading(false);
    }
  }, [isOpen, userId]);

  if (!isOpen) return null;

  /** Muestra junto al campo los errores de validación enviados por el servidor. */
  const applyServerValidation = (err: unknown): boolean => {
    if (!(err instanceof ApiError) || err.status !== 400 || !Array.isArray(err.details)) {
      return false;
    }

    const passwordDetail = err.details.find(
      (detail): detail is { path?: string; message?: string } =>
        Boolean(detail) &&
        typeof detail === 'object' &&
        (detail as { path?: string }).path === 'current_password',
    );

    if (passwordDetail && typeof passwordDetail.message === 'string') {
      setPasswordError(passwordDetail.message);
      document.getElementById('delete-account-password')?.focus();
      return true;
    }

    return false;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    setFormError(null);

    const missingPassword = !password;
    const missingConfirmation = !confirmed;

    setPasswordError(missingPassword ? 'Introduce tu contraseña actual.' : null);
    setConfirmError(
      missingConfirmation
        ? 'Marca la casilla para confirmar que entiendes esta eliminación permanente.'
        : null,
    );

    if (missingPassword || missingConfirmation) {
      const firstInvalid = missingPassword
        ? 'delete-account-password'
        : 'delete-account-confirm';
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setLoading(true);

    try {
      await userService.removeSelf(userId, { current_password: password });
      onDeleted();
    } catch (err) {
      if (!applyServerValidation(err)) {
        if (err instanceof ApiError && err.status === 409) {
          setFormError(err.message);
        } else {
          setFormError(getOperationMessage(err));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass = (hasError: boolean) =>
    `w-full rounded-md border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-faint transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-danger-border focus:border-danger-border focus:ring-danger-text/20'
        : 'border-line-strong hover:border-line-emphasis focus:border-brand-border focus:ring-brand-ring/20'
    }`;
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-modal-title"
        tabIndex={-1}
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)] focus:outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-danger-border" />

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-danger-border bg-danger-tint text-danger-text">
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-danger-text">
                Zona de peligro
              </p>
              <h3
                id="delete-account-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                Eliminar mi cuenta
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                Esta acción es permanente y no se puede deshacer.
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

        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Se eliminará la cuenta <strong className="font-semibold">{userEmail}</strong> y se
                cerrarán todas sus sesiones activas. No podrás volver a iniciar sesión con ella ni
                recuperar sus datos.
              </span>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label htmlFor="delete-account-password" className={labelClass}>
                Contraseña actual{' '}
                <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">
                  *
                </span>
              </label>
              <div className="group relative">
                <Lock className={iconClass} strokeWidth={1.75} aria-hidden="true" />
                <input
                  id="delete-account-password"
                  type="password"
                  name="current_password"
                  required
                  autoComplete="current-password"
                  placeholder="Introduce tu contraseña actual"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError(null);
                    if (formError) setFormError(null);
                  }}
                  onBlur={() => {
                    if (!password) {
                      setPasswordError('Introduce tu contraseña actual.');
                    }
                  }}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={passwordError ? 'delete-account-password-error' : 'delete-account-password-hint'}
                  className={fieldClass(Boolean(passwordError))}
                />
              </div>
              {passwordError ? (
                <p id="delete-account-password-error" role="alert" className="mt-1.5 text-[11px] leading-relaxed text-danger-text">
                  {passwordError}
                </p>
              ) : (
                <p id="delete-account-password-hint" className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                  Confirma con tu contraseña que eres el titular de la cuenta.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="delete-account-confirm"
                className="flex items-start gap-2.5 rounded-md border border-line-strong bg-surface-muted/40 px-3.5 py-3 text-[13px] leading-relaxed text-ink"
              >
                <input
                  id="delete-account-confirm"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => {
                    setConfirmed(event.target.checked);
                    if (confirmError) setConfirmError(null);
                  }}
                  aria-invalid={confirmError ? true : undefined}
                  aria-describedby={confirmError ? 'delete-account-confirm-error' : undefined}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40"
                />
                <span>
                  Entiendo que la cuenta <strong className="font-semibold">{userEmail}</strong> y sus
                  datos se eliminarán de forma permanente y que no podré recuperarlos.
                </span>
              </label>
              {confirmError && (
                <p id="delete-account-confirm-error" role="alert" className="mt-1.5 text-[11px] leading-relaxed text-danger-text">
                  {confirmError}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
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
              className="inline-flex items-center justify-center gap-2 rounded-md border border-danger-border bg-danger-text px-5 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/70 border-t-transparent" aria-hidden="true" />
              )}
              {loading ? 'Eliminando cuenta…' : 'Eliminar mi cuenta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
