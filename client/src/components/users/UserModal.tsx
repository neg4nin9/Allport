import { useFormDialogFocus } from '../ui/useFormDialogFocus';
import { ErrorPopover, SubmitAction, handleFormInvalid, focusFormField } from '../ui/FormFeedback';
import React, { useState, useEffect } from 'react';
import { X, User, Mail, Lock, ShieldCheck, UserRound } from 'lucide-react';
import { userService } from '../../services/user.service';
import { useAuth } from '../../contexts/AuthContext';
import type { User as AppUser } from '../../types/user';
import type { UserRole } from '../../types/auth';
import { createPortal } from 'react-dom';
import { LoadingSpinner } from '../ui/Loading';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (user: AppUser) => void;
  userToEdit?: AppUser | null;
  profileMode?: boolean;
}

const EMPTY_FORM = {
  full_name: '',
  email: '',
  password: '',
  role: 'therapist' as UserRole,
  tutor_id: '',
};

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'admin', label: 'Administrador' },
  { value: 'therapist', label: 'Terapeuta' },
  { value: 'assistant', label: 'Asistente' },
];

export default function UserModal({
  isOpen,
  onClose,
  onSaved,
  userToEdit,
  profileMode = false,
}: UserModalProps) {
  const isEditing = Boolean(userToEdit);
  const { user: currentUser } = useAuth();
  const canManagePermissions = currentUser?.role === 'admin';
  const showRoleSection = !profileMode || canManagePermissions;

  const [formData, setFormData] = useState(EMPTY_FORM);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [therapists, setTherapists] = useState<AppUser[]>([]);
  const [therapistsLoading, setTherapistsLoading] = useState(false);

  useEffect(() => {
    if (userToEdit) {
      setFormData({
        full_name: userToEdit.full_name || '',
        email: userToEdit.email || '',
        password: '',
        role: userToEdit.role,
        tutor_id:
          userToEdit.tutor_id !== null && userToEdit.tutor_id !== undefined
            ? String(userToEdit.tutor_id)
            : '',
      });
    } else {
      setFormData(EMPTY_FORM);
    }
    setError(null);
  }, [userToEdit, isOpen]);

  useEffect(() => {
    if (!isOpen || !showRoleSection) return;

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
  }, [isOpen, userToEdit, showRoleSection]);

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

  useFormDialogFocus(isOpen, 'user-modal-title');

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) =>
      name === 'role' && value !== 'assistant'
        ? { ...prev, role: value as UserRole, tutor_id: '' }
        : { ...prev, [name]: value },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.full_name.trim()) {
      focusFormField('user-full-name', 'El nombre completo es obligatorio.', setError);
      return;
    }

    if (!formData.email.trim()) {
      focusFormField('user-email', 'El correo electrónico es obligatorio.', setError);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      focusFormField('user-email', 'El formato del correo electrónico no es válido.', setError);
      return;
    }

    if (!isEditing && !formData.password) {
      focusFormField('user-password', 'La contraseña es obligatoria.', setError);
      return;
    }

    if (!isEditing && formData.password.length < 8) {
      focusFormField('user-password', 'La contraseña debe tener al menos 8 caracteres.', setError);
      return;
    }

    setLoading(true);

    try {
      let savedUser: AppUser;

      if (isEditing && userToEdit) {
        savedUser = await userService.update(userToEdit.id, {
          full_name: formData.full_name.trim(),
          email: formData.email.trim(),
          ...(showRoleSection ? { role: formData.role } : {}),
          ...(showRoleSection && formData.role === 'assistant'
            ? { tutor_id: formData.tutor_id ? Number(formData.tutor_id) : null }
            : {}),
        });
      } else {
        savedUser = await userService.create({
          full_name: formData.full_name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          role: showRoleSection ? formData.role : 'therapist',
          tutor_id:
            showRoleSection && formData.role === 'assistant' && formData.tutor_id
              ? Number(formData.tutor_id)
            : null,
        });
      }

      onSaved(savedUser);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al guardar el usuario. Por favor intenta de nuevo.');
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

  return createPortal((
    <div className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
        className="modal-panel-enter relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
              <User className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h3
                id="user-modal-title"
                className="font-serif text-xl leading-snug tracking-tight text-ink"
              >
                {isEditing ? 'Editar usuario' : 'Nuevo usuario'}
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
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
            <ErrorPopover message={error || ''} />

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Identidad</h4>
              </div>
              <div>
                <label htmlFor="user-full-name" className={labelClass}>
                  Nombre Completo <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                </label>
                <div className="group relative">
                  <User className={iconClass} strokeWidth={1.75} />
                  <input
                    id="user-full-name"
                    type="text"
                    name="full_name"
                    required
                    placeholder="Ej. Ana García López"
                    value={formData.full_name}
                    onChange={handleChange}
                    className={`${fieldClass} pl-10 pr-3.5`}
                  />
                </div>
              </div>
            </section>

            <section>
              <div className={sectionRule}>
                <h4 className={sectionLabel}>Acceso</h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="user-email" className={labelClass}>
                    Correo Electrónico <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                  </label>
                  <div className="group relative">
                    <Mail className={iconClass} strokeWidth={1.75} />
                    <input
                      id="user-email"
                      type="email"
                      name="email"
                      required
                      autoComplete="email"
                      placeholder="usuario@allport.com"
                      value={formData.email}
                      onChange={handleChange}
                      className={`${fieldClass} pl-10 pr-3.5`}
                    />
                  </div>
                </div>

                {!isEditing && (
                  <div>
                    <label htmlFor="user-password" className={labelClass}>
                      Contraseña <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                    </label>
                    <div className="group relative">
                      <Lock className={iconClass} strokeWidth={1.75} />
                      <input
                        id="user-password"
                        type="password"
                        name="password"
                        required
                        autoComplete="new-password"
                        placeholder="Mínimo 8 caracteres"
                        value={formData.password}
                        onChange={handleChange}
                        className={`${fieldClass} pl-10 pr-3.5`}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                      Mínimo 8 caracteres, al menos 1 mayúscula y 1 número.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {showRoleSection && (
            <section>
              <div className={sectionRule}>
                <h4 className={`${sectionLabel} flex items-center gap-1.5`}>
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-text" strokeWidth={1.75} />
                  Rol y Permisos
                </h4>
              </div>
              <div>
                <label htmlFor="user-role" className={labelClass}>
                  Rol <span aria-hidden="true" className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
                </label>
                <div className="group relative">
                  <ShieldCheck className={iconClass} strokeWidth={1.75} />
                  <select
                    id="user-role"
                    name="role"
                    required
                    value={formData.role}
                    onChange={handleChange}
                    className={`${fieldClass} cursor-pointer appearance-none pl-10 pr-9`}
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
              </div>

              {formData.role === 'assistant' && (
                <div className="mt-4">
                  <label htmlFor="user-tutor" className={labelClass}>
                    Terapeuta tutor
                  </label>
                  <div className="group relative">
                    <UserRound className={iconClass} strokeWidth={1.75} />
                    <select
                      id="user-tutor"
                      name="tutor_id"
                      value={formData.tutor_id}
                      onChange={handleChange}
                      disabled={therapistsLoading}
                      className={`${fieldClass} cursor-pointer appearance-none pl-10 pr-9 disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <option value="">
                        {therapistsLoading ? 'Cargando terapeutas…' : 'Sin tutor asignado'}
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
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
                    El asistente solo podrá acceder a los pacientes de su terapeuta tutor.
                  </p>
                </div>
              )}
            </section>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:order-1">
              Obligatorio <span className="text-xs font-semibold leading-none text-danger-bright-text">*</span>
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
              <SubmitAction
                reason={!formData.full_name.trim()
                  ? 'Completa el nombre.'
                  : !formData.email.trim()
                  ? 'Completa el correo electrónico.'
                  : !isEditing && !formData.password
                  ? 'Introduce la contraseña.'
                  : !isEditing && formData.password.length < 8
                  ? 'La contraseña debe tener al menos 8 caracteres.'
                  : ''}
                type="submit"
                disabled={loading}
                className="primary-action disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
              >
                {loading && (
                  <LoadingSpinner size="sm" className="text-white" />
                )}
                {isEditing ? 'Guardar Cambios' : 'Crear Usuario'}
              </SubmitAction>
            </div>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
}
