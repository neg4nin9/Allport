import React, { useState, useEffect } from 'react';
import { X, User, Mail, Lock, ShieldCheck, AlertCircle, UserRound } from 'lucide-react';
import { userService } from '../../services/user.service';
import type { User as AppUser } from '../../types/user';
import type { UserRole } from '../../types/auth';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (user: AppUser) => void;
  userToEdit?: AppUser | null;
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
}: UserModalProps) {
  const isEditing = Boolean(userToEdit);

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

  // Load therapist candidates for the tutor selector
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
      setError('El nombre completo es obligatorio.');
      return;
    }

    if (!formData.email.trim()) {
      setError('El correo electrónico es obligatorio.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError('El formato del correo electrónico no es válido.');
      return;
    }

    if (!isEditing && !formData.password) {
      setError('La contraseña es obligatoria.');
      return;
    }

    if (!isEditing && formData.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setLoading(true);

    try {
      let savedUser: AppUser;

      if (isEditing && userToEdit) {
        savedUser = await userService.update(userToEdit.id, {
          full_name: formData.full_name.trim(),
          email: formData.email.trim(),
          role: formData.role,
          ...(formData.role === 'assistant'
            ? { tutor_id: formData.tutor_id ? Number(formData.tutor_id) : null }
            : {}),
        });
      } else {
        savedUser = await userService.create({
          full_name: formData.full_name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          role: formData.role,
          tutor_id:
            formData.role === 'assistant' && formData.tutor_id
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
        aria-labelledby="user-modal-title"
        className="relative flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Filete de margen superior */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#3F5E4D]/70" />

        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E1D8] px-6 pb-4 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
              <User className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A39B91]">
                Administración de cuentas
              </p>
              <h3
                id="user-modal-title"
                className="mt-1 font-serif text-xl leading-snug tracking-tight text-[#2C2824]"
              >
                {isEditing ? 'Editar Usuario' : 'Nuevo Usuario'}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#7A7269]">
                {isEditing
                  ? 'Modifica los datos de acceso del usuario'
                  : 'Ingresa los datos para registrar una nueva cuenta'}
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

            {/* 01 · Identidad */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  01
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Identidad</h4>
              </div>
              <div>
                <label htmlFor="user-full-name" className={labelClass}>
                  Nombre Completo <span className="text-[#8E3B33]">*</span>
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

            {/* 02 · Acceso */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  02
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={sectionLabel}>Acceso</h4>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="user-email" className={labelClass}>
                    Correo Electrónico <span className="text-[#8E3B33]">*</span>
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
                      Contraseña <span className="text-[#8E3B33]">*</span>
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
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#A39B91]">
                      Mínimo 8 caracteres, al menos 1 mayúscula y 1 número.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* 03 · Rol */}
            <section>
              <div className={sectionRule}>
                <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#C9C2B8]">
                  03
                </span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#3F5E4D]/60" />
                <h4 className={`${sectionLabel} flex items-center gap-1.5`}>
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3F5E4D]" strokeWidth={1.75} />
                  Rol y Permisos
                </h4>
              </div>
              <div>
                <label htmlFor="user-role" className={labelClass}>
                  Rol <span className="text-[#8E3B33]">*</span>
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
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A39B91]"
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
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A39B91]"
                    >
                      ▾
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#A39B91]">
                    El asistente solo podrá acceder a los pacientes de su terapeuta tutor.
                  </p>
                </div>
              )}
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
                {isEditing ? 'Guardar Cambios' : 'Crear Usuario'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
