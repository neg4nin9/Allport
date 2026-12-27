import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import { useEffect, useState } from 'react';
import { WarningIcon as Warning, LockIcon as Lock, TrashIcon as Trash } from '@phosphor-icons/react';
import { userService } from '../../services/user.service';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner } from '../ui/Loading';
import Modal from '../ui/Modal';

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

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      titleId="delete-account-modal-title"
      title="Eliminar mi cuenta"
      icon={<Trash className="h-4 w-4" />}
      iconClassName="text-danger-text border-danger-border bg-danger-tint"
      accent="danger"
      role="alertdialog"
      maxWidth="max-w-lg"
      bodyClassName="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="secondary-action disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <SubmitAction reason={!password ? 'Introduce tu contraseña actual.' : ''}
            type="submit"
            form="delete-account-form"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-danger-border bg-danger-text px-5 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <LoadingSpinner size="sm" className="text-white" />}
            Eliminar mi cuenta
          </SubmitAction>
        </div>
      }
    >
      <form
        id="delete-account-form"
        onInvalidCapture={(event) => handleFormInvalid(event, setError)}
        onChangeCapture={() => { if (error) setError(null); }}
        onSubmit={handleSubmit}
        className="space-y-5"
      >
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger-border bg-danger-tint px-3.5 py-3 text-[13px] leading-snug text-danger-text"
            >
              <Warning className="mt-0.5 h-4 w-4 flex-shrink-0" weight="regular" />
              <span>
                Se eliminará la cuenta <strong className="font-semibold">{userEmail}</strong> y se
                cerrarán todas sus sesiones activas. No podrás volver a iniciar sesión con ella.
              </span>
            </div>

            <ErrorPopover message={error || ''} />

            <div>
              <label htmlFor="delete-account-password" className={labelClass}>
                Contraseña actual{' '}
                <RequiredMark />
              </label>
              <div className="group relative">
                <Lock className={iconClass} weight="regular" />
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
      </form>
    </Modal>
  );
}
