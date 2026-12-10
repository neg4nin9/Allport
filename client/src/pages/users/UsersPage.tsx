import { useState } from 'react';
import {
  UsersRound,
  UserPlus,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useUsers } from '../../hooks/useUsers';
import { useModalFocus } from '../../hooks/useModalFocus';
import UserModal from '../../components/users/UserModal';
import UserCard from '../../components/users/UserCard';
import ChangePasswordModal from '../../components/users/ChangePasswordModal';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { User } from '../../types/user';
import type { UserRole } from '../../types/auth';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  therapist: 'Terapeuta',
  assistant: 'Asistente',
};

function UsersSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      role="status"
      aria-label="Cargando usuarios"
    >
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="animate-pulse space-y-4 rounded-lg border border-line bg-surface p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-md bg-surface-hover" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-surface-hover" />
              <div className="h-3 w-1/2 rounded bg-surface-muted" />
            </div>
          </div>
          <div className="space-y-2 border-t border-line-soft pt-3">
            <div className="h-3 w-full rounded bg-surface-muted" />
            <div className="h-3 w-2/3 rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface DeleteUserDialogProps {
  user: User;
  deleting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteUserDialog({
  user,
  deleting,
  error,
  onConfirm,
  onCancel,
}: DeleteUserDialogProps) {
  const dialogRef = useModalFocus<HTMLDivElement>(
    true,
    () => {
      if (!deleting) onCancel();
    },
    'delete-user-cancel',
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2824]/55 p-4 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-user-title"
        aria-describedby="delete-user-description"
        tabIndex={-1}
        className="w-full max-w-md rounded-lg border border-line-strong border-t-2 border-t-danger-solid-border bg-surface p-6 focus:outline-none"
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-danger-border bg-danger-tint text-danger-text">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3
            id="delete-user-title"
            className="font-serif text-base font-semibold text-ink"
          >
            ¿Eliminar la cuenta de {user.full_name}?
          </h3>
        </div>
        <div
          id="delete-user-description"
          className="space-y-2 text-sm leading-relaxed text-ink-soft"
        >
          <p>
            Se eliminará la cuenta{' '}
            <strong className="font-semibold text-ink">{user.email}</strong> con rol{' '}
            {ROLE_LABELS[user.role]}. Esta acción no se puede deshacer y el usuario
            perderá el acceso al sistema de inmediato.
          </p>
          <p>
            Si es responsable de pacientes, primero transfiérelos a otro terapeuta;
            de lo contrario no se podrá eliminar.
          </p>
        </div>
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs leading-relaxed text-danger-text"
          >
            {error}
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            id="delete-user-cancel"
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-chip disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 active:bg-[#692923] disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {deleting && (
              <div
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            )}
            {deleting ? 'Eliminando…' : 'Eliminar cuenta'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';

  usePageMeta(
    'Equipo',
    'Administra las cuentas de administradores, terapeutas y asistentes de la clínica.'
  );

  const { users, isLoading, error, fetchUsers, deleteUser, applySavedUser } =
    useUsers();

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedUserName, setSelectedUserName] = useState('');

  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleOpenCreateModal = () => {
    setUserToEdit(null);
    setIsUserModalOpen(true);
  };

  const handleOpenEditModal = (user: User) => {
    setUserToEdit(user);
    setIsUserModalOpen(true);
  };

  const handleUserSaved = (savedUser: User) => {
    const wasEditing = Boolean(userToEdit);

    // Actualiza solo la tarjeta afectada para conservar el desplazamiento y
    // cualquier estado del listado en lugar de recargarlo por completo.
    applySavedUser(savedUser);
    setUserToEdit(null);
    setToastMessage(
      wasEditing
        ? `Se guardaron los cambios de ${savedUser.full_name}.`
        : `Se creó la cuenta de ${savedUser.full_name}. Comparte la contraseña inicial por un canal privado.`,
    );
  };

  const handleOpenChangePassword = (user: User) => {
    setSelectedUserId(user.id);
    setSelectedUserName(user.full_name);
    setIsChangePasswordModalOpen(true);
  };

  const handleCloseChangePassword = () => {
    setIsChangePasswordModalOpen(false);
    setSelectedUserId(null);
    setSelectedUserName('');
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    const target = userToDelete;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(target.id);
      setUserToDelete(null);
      setToastMessage(
        `Se eliminó la cuenta de ${target.full_name}. Ya no podrá acceder al sistema.`,
      );
    } catch (err: any) {
      setDeleteError(
        err?.message ||
          `No se pudo eliminar la cuenta de ${target.full_name}. Inténtalo de nuevo.`,
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setUserToDelete(null);
    setDeleteError(null);
  };

  if (!isAdmin) {
    return (
      <div className="rounded-lg border border-line bg-surface p-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-danger-border bg-danger-tint text-danger-text">
          <ShieldAlert className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <h1 className="text-lg font-semibold text-ink">Acceso restringido</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
          No tienes permisos para acceder a esta sección.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-lg border border-brand-border/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg"
        >
          <div className="h-1.5 w-1.5 rounded-full bg-[#8FB59C]" />
          <span className="text-sm">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Cerrar notificación"
            className="rounded p-0.5 text-[#C9C2B8] transition-colors hover:bg-[#3A352F] hover:text-[#F7F4EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB59C]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-ink">
            <UsersRound className="h-6 w-6 text-brand-text" strokeWidth={1.75} />
            Equipo
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Administra las cuentas de administradores, terapeutas y asistentes de la clínica.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.75} />
          Nuevo usuario
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <UsersSkeleton />
      ) : error ? (
        <div className="rounded-lg border border-danger-border bg-surface p-8 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-danger-text" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-ink">Error al cargar usuarios</h3>
          <p className="mt-1 text-sm text-danger-text">{error}</p>
          <button
            type="button"
            onClick={fetchUsers}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-danger-border bg-danger-tint px-4 py-2 text-xs font-medium text-danger-text transition-colors hover:border-danger-solid-border/40 hover:bg-danger-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
          >
            Reintentar
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
            <UsersRound className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h3 className="text-base font-semibold text-ink">
            Aún no hay usuarios registrados
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            Agrega la primera cuenta del equipo para comenzar a asignar terapeutas y asistentes.
          </p>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739]"
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.75} />
            Crear usuario
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {users.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              onEdit={handleOpenEditModal}
              onChangePassword={handleOpenChangePassword}
              onDelete={setUserToDelete}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      <UserModal
        isOpen={isUserModalOpen}
        onClose={() => {
          setIsUserModalOpen(false);
          setUserToEdit(null);
        }}
        onSaved={handleUserSaved}
        userToEdit={userToEdit}
      />

      {selectedUserId !== null && (
        <ChangePasswordModal
          isOpen={isChangePasswordModalOpen}
          onClose={handleCloseChangePassword}
          userId={selectedUserId}
          userName={selectedUserName}
          isAdminReset={selectedUserId !== currentUser?.id}
        />
      )}

      {userToDelete && (
        <DeleteUserDialog
          user={userToDelete}
          deleting={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
        />
      )}
    </div>
  );
}
