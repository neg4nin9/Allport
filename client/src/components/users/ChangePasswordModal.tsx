import React, { useState, useEffect } from 'react';
import { X, Lock, KeyRound, AlertCircle } from 'lucide-react';
import { userService } from '../../services/user.service';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  userName: string;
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Limpia el error del servidor al corregir los campos
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.current_password) {
      setError('La contraseña actual es obligatoria.');
      return;
    }

    if (!formData.new_password) {
      setError('La nueva contraseña es obligatoria.');
      return;
    }

    if (formData.new_password.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (!/[A-Z]/.test(formData.new_password)) {
      setError('La nueva contraseña debe contener al menos una letra mayúscula.');
      return;
    }

    if (!/[0-9]/.test(formData.new_password)) {
      setError('La nueva contraseña debe contener al menos un número.');
      return;
    }

    if (!formData.confirm_password) {
      setError('Confirma la nueva contraseña.');
      return;
    }

    if (formData.new_password !== formData.confirm_password) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);

    try {
      await userService.changePassword(userId, {
        current_password: formData.current_password,
        new_password: formData.new_password,
        confirm_password: formData.confirm_password,
      });
      onClose();
    } catch (err: any) {
      setError(
        err?.message ||
          'Error al cambiar la contraseña. Por favor intenta de nuevo.',
      );
    } finally {
      setLoading(false);
    }
  };

  const labelClass =
    'mb-1.5 block text-[10px] font-medium uppercase tracking-[0.14em] text-[#7A7269]';
  const fieldClass =
    'w-full rounded-md border border-[#DDD5C7] bg-[#FDFCFA] py-2.5 text-sm text-[#2C2824] placeholder:text-[#A39B91] transition-colors hover:border-[#C9C0B1] focus:border-[#3F5E4D] focus:outline-none focus:ring-2 focus:ring-[#3F5E4D]/20';
  const iconClass =
    'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39B91] transition-colors group-focus-within:text-[#3F5E4D]';
  const sectionRule =
    'mb-3 flex items-center gap-2 border-b border-[#EDE9E0] pb-2';
  const sectionLabel =
    'font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#7A7269]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Filete de margen superior */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E1D8] px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A39B91]">
                Seguridad de la cuenta
              </p>
              <h3
                id="change-password-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-[#2C2824]"
              >
                Cambiar Contraseña
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#7A7269]">
                {userName
                  ? `Actualiza la contraseña de ${userName}`
                  : 'Actualiza la contraseña del usuario'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-md p-1.5 text-[#8A8278] transition-colors hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E6E1D8]"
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
                className="flex items-start gap-2.5 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3.5 py-3 text-[13px] leading-snug text-[#8E3B33]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            {/* 01 · Contraseña actual */}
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
                  Contraseña Actual <span className="text-[#8E3B33]">*</span>
                </label>
                <div className="group relative">
                  <Lock className={iconClass} strokeWidth={1.75} />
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

            {/* 02 · Nueva contraseña */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  02
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Nueva Contraseña</h4>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="change-password-new" className={labelClass}>
                    Nueva Contraseña <span className="text-[#8E3B33]">*</span>
                  </label>
                  <div className="group relative">
                    <KeyRound className={iconClass} strokeWidth={1.75} />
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
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#A39B91]">
                    Mínimo 8 caracteres, al menos 1 mayúscula y 1 número.
                  </p>
                </div>

                <div>
                  <label htmlFor="change-password-confirm" className={labelClass}>
                    Confirmar Nueva Contraseña <span className="text-[#8E3B33]">*</span>
                  </label>
                  <div className="group relative">
                    <KeyRound className={iconClass} strokeWidth={1.75} />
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
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E3B33]">
                        Las contraseñas no coinciden.
                      </p>
                    )}
                </div>
              </div>
            </section>
          </div>

          {/* Modal Footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-[#E6E1D8] bg-[#F7F4EE]/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-[#A39B91] sm:order-1">
              Los campos con <span className="text-[#8E3B33]">*</span> son obligatorios
            </p>
            <div className="order-1 flex items-center justify-end gap-2.5 sm:order-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-md border border-[#E6E1D8] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#5C554E] transition-colors hover:border-[#D5CEC2] hover:bg-[#F2EEE6] hover:text-[#2C2824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 active:bg-[#E9E4D9] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-5 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-[#E3DCD0] disabled:bg-[#EDE9E0] disabled:text-[#A39B91]"
              >
                {loading && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FDFCFA]/70 border-t-transparent" />
                )}
                Guardar Contraseña
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
