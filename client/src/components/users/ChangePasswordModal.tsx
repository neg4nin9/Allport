import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import React, { useState, useEffect } from 'react';
import { LockIcon as Lock, KeyIcon as Key } from '@phosphor-icons/react';
import { userService } from '../../services/user.service';
import RequiredMark from '../ui/RequiredMark';
import { LoadingSpinner } from '../ui/Loading';
import Modal from '../ui/Modal';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  userName: string;
  isAdminReset?: boolean;
  onSuccess?: () => void;
}

const EMPTY_FORM = {
  current_password: '',
  new_password: '',
  confirm_password: '',
};

export default function ChangePasswordModal({
  isOpen,
  onClose,
  userId,
  userName,
  isAdminReset = false,
  onSuccess,
}: ChangePasswordModalProps) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData(EMPTY_FORM);
      setError(null);
      setLoading(false);
    }
  }, [isOpen, userId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAdminReset && !formData.current_password) {
      focusFormField('change-password-current', 'La contraseña actual es obligatoria.', setError);
      return;
    }

    if (!formData.new_password) {
      focusFormField('change-password-new', 'La nueva contraseña es obligatoria.', setError);
      return;
    }

    if (formData.new_password.length < 8) {
      focusFormField('change-password-new', 'La nueva contraseña debe tener al menos 8 caracteres.', setError);
      return;
    }

    if (!/[A-Z]/.test(formData.new_password)) {
      focusFormField('change-password-new', 'La nueva contraseña debe contener al menos una letra mayúscula.', setError);
      return;
    }

    if (!/[0-9]/.test(formData.new_password)) {
      focusFormField('change-password-new', 'La nueva contraseña debe contener al menos un número.', setError);
      return;
    }

    if (!formData.confirm_password) {
      focusFormField('change-password-confirm', 'Confirma la nueva contraseña.', setError);
      return;
    }

    if (formData.new_password !== formData.confirm_password) {
      focusFormField('change-password-confirm', 'Las contraseñas no coinciden.', setError);
      return;
    }

    setLoading(true);

    try {
      await userService.changePassword(userId, {
        ...(isAdminReset ? {} : { current_password: formData.current_password }),
        new_password: formData.new_password,
        confirm_password: formData.confirm_password,
      });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al cambiar la contraseña. Por favor intenta de nuevo.');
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
      <Modal
        open={isOpen}
        onClose={onClose}
        titleId="change-password-modal-title"
        title={isAdminReset ? 'Restablecer contraseña' : 'Cambiar contraseña'}
        description={userName ? `Actualiza la contraseña de ${userName}` : 'Actualiza la contraseña del usuario'}
        icon={<Key className="h-4 w-4" />}
        maxWidth="max-w-lg"
        closeDisabled={loading}
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <button type="button" onClick={onClose} disabled={loading} className="secondary-action disabled:cursor-not-allowed disabled:opacity-60">
              Cancelar
            </button>
            <SubmitAction
              reason={!isAdminReset && !formData.current_password
                ? 'Introduce la contraseña actual.'
                : !formData.new_password
                ? 'Introduce la nueva contraseña.'
                : formData.new_password.length < 8
                ? 'Usa al menos 8 caracteres.'
                : !/[A-Z]/.test(formData.new_password)
                ? 'Incluye una letra mayúscula.'
                : !/[0-9]/.test(formData.new_password)
                ? 'Incluye un número.'
                : !formData.confirm_password
                ? 'Confirma la nueva contraseña.'
                : formData.new_password !== formData.confirm_password
                ? 'Las contraseñas no coinciden.'
                : ''}
              type="submit"
              form="change-password-form"
              disabled={loading}
              className="primary-action disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
            >
              {loading && <LoadingSpinner size="sm" className="text-white" />}
              {isAdminReset ? 'Restablecer contraseña' : 'Guardar contraseña'}
            </SubmitAction>
          </div>
        }
      >
        <form
          id="change-password-form"
          onInvalidCapture={(event) => handleFormInvalid(event, setError)}
          onChangeCapture={() => { if (error) setError(null); }}
          onSubmit={handleSubmit} className="space-y-5">
            <ErrorPopover message={error || ''} />

            {!isAdminReset && (
              <section>
                <div className={sectionRule}>
                  <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                    01
                  </span>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                  <h4 className={sectionLabel}>Contraseña Actual</h4>
                </div>
                <div>
                  <label htmlFor="change-password-current" className={labelClass}>
                    Contraseña Actual <RequiredMark />
                  </label>
                  <div className="group relative">
                    <Lock className={iconClass} weight="regular" />
                    <input
                      id="change-password-current"
                      type="password"
                      name="current_password"
                      required
                      autoComplete="current-password"
                      placeholder="Introduce tu contraseña actual"
                      value={formData.current_password}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>
              </section>
            )}

            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  {isAdminReset ? '01' : '02'}
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Nueva Contraseña</h4>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="change-password-new" className={labelClass}>
                    Nueva Contraseña <RequiredMark />
                  </label>
                  <div className="group relative">
                    <Key className={iconClass} weight="regular" />
                    <input
                      id="change-password-new"
                      type="password"
                      name="new_password"
                      required
                      autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                      value={formData.new_password}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                    Mínimo 8 caracteres, al menos 1 mayúscula y 1 número.
                  </p>
                </div>

                <div>
                  <label htmlFor="change-password-confirm" className={labelClass}>
                    Confirmar Nueva Contraseña <RequiredMark />
                  </label>
                  <div className="group relative">
                    <Key className={iconClass} weight="regular" />
                    <input
                      id="change-password-confirm"
                      type="password"
                      name="confirm_password"
                      required
                      autoComplete="new-password"
                      placeholder="Repite la nueva contraseña"
                      value={formData.confirm_password}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                  {formData.confirm_password &&
                    formData.new_password !== formData.confirm_password && (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-danger-text">
                        Las contraseñas no coinciden.
                      </p>
                    )}
                </div>
              </div>
            </section>
        </form>
      </Modal>
  );
}
