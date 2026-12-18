import { useFormDialogFocus } from '../ui/useFormDialogFocus';
import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import { useEffect, useState } from 'react';
import { AlertTriangle, Lock, Trash2, X } from 'lucide-react';
import { userService } from '../../services/user.service';
import { createPortal } from 'react-dom';
import { LoadingSpinner } from '../ui/Loading';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  userEmail: string;
  onDeleted: () => void;
}

export default function DeleteAccountModal({
  isOpen,
  onClose,
  userId,
  userEmail,
  onDeleted,
}: DeleteAccountModalProps) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setError(null);
      setLoading(false);
    }
  }, [isOpen, userId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useFormDialogFocus(isOpen, 'delete-account-modal-title');

  if (!isOpen) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!password) {
      focusFormField('delete-account-password', 'Introduce tu contraseña actual para continuar.', setError);
      return;
    }

    setLoading(true);
    try {
      await userService.removeSelf(userId, { current_password: password });
      onDeleted();
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar la cuenta. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted';
  const fieldClass =
    'w-full rounded-md border border-line-strong bg-surface py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint transition-colors group-focus-within:text-brand-text';

  return createPortal((
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-danger-border" />

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-danger-border bg-danger-tint text-danger-text">
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h3
                id="delete-account-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-ink"
              >
                Eliminar mi cuenta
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

        <form
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
              <span>
                Se eliminará la cuenta <strong className="font-semibold">{userEmail}</strong> y se
                cerrarán todas sus sesiones activas. No podrás volver a iniciar sesión con ella.
              </span>
            </div>

            <ErrorPopover message={error || ''} />

            <div>
              <label htmlFor="delete-account-password" className={labelClass}>
                Contraseña actual{' '}
                <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">
                  *
                </span>
              </label>
              <div className="group relative">
                <Lock className={iconClass} strokeWidth={1.75} />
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
                    if (error) setError(null);
                  }}
                  className={fieldClass}
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                Confirma con tu contraseña para verificar que eres el titular de la cuenta.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancelar
            </button>
            <SubmitAction reason={!password ? 'Introduce tu contraseña actual.' : ''}
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-danger-border bg-danger-text px-5 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <LoadingSpinner size="sm" className="text-white" />
              )}
              Eliminar mi cuenta
            </SubmitAction>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
}
