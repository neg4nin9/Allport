import { useEffect, useState } from 'react';
import { UsersThreeIcon as UsersThree, UserPlusIcon as UserPlus, WarningCircleIcon as WarningCircle, WarningIcon as Warning, ShieldWarningIcon as ShieldWarning } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import { useUsers } from '../../hooks/useUsers';
import UserModal from '../../components/users/UserModal';
import UserCard from '../../components/users/UserCard';
import ChangePasswordModal from '../../components/users/ChangePasswordModal';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { User } from '../../types/user';
import Toast from '../../components/ui/Toast';
import { LoadingSpinner, Skeleton } from '../../components/ui/Loading';
import { usePresence } from '../../hooks/usePresence';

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
          className="space-y-4 rounded-lg border border-line bg-surface p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton tone="muted" className="h-3 w-1/2" />
            </div>
          </div>
          <div className="space-y-2 border-t border-line-soft pt-3">
            <Skeleton tone="muted" className="h-3 w-full" />
            <Skeleton tone="muted" className="h-3 w-2/3" />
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
  exiting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteUserDialog({
  user,
  deleting,
  error,
  exiting,
  onConfirm,
  onCancel,
}: DeleteUserDialogProps) {
  return (
    <div
      aria-hidden={exiting}
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px] ${
        exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-lg border border-line-strong border-t-2 border-t-danger-solid-border bg-surface p-6 ${
          exiting ? 'modal-panel-exit' : 'modal-panel-enter'
        }`}
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-danger-border bg-danger-tint text-danger-text">
            <Warning className="h-5 w-5" />
          </div>
          <h3 className="font-serif text-base font-semibold text-ink">
            ¿Eliminar usuario?
          </h3>
        </div>
        <p className="text-sm leading-relaxed text-ink-soft">
          Estás a punto de eliminar la cuenta de{' '}
          <strong className="font-semibold text-ink">{user.full_name}</strong>.
          Esta acción no se puede deshacer y el usuario perderá acceso al
          sistema.
        </p>
        {error && (
          <div
            role="alert"
            className="error-enter mt-4 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs text-danger-text"
          >
            {error}
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting || exiting}
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-chip disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting || exiting}
            className="flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 active:bg-[#692923] disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-ink-faint"
          >
            {deleting && (
              <LoadingSpinner className="text-current" />
            )}
            Sí, eliminar usuario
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

  const { users, isLoading, error, fetchUsers, deleteUser } = useUsers();

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] =
    useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedUserName, setSelectedUserName] = useState('');

  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const {
    mounted: deleteDialogMounted,
    exiting: deleteDialogExiting,
  } = usePresence(deleteDialogOpen, 140);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!deleteDialogMounted) setUserToDelete(null);
  }, [deleteDialogMounted]);

  const handleOpenCreateModal = () => {
    setUserToEdit(null);
    setIsUserModalOpen(true);
  };

  const handleOpenEditModal = (user: User) => {
    setUserToEdit(user);
    setIsUserModalOpen(true);
  };

  const handleUserSaved = () => {
    setUserToEdit(null);
    setToastMessage('Usuario guardado correctamente.');
    fetchUsers();
  };

  const handleOpenChangePassword = (user: User) => {
    setSelectedUserId(user.id);
    setSelectedUserName(user.full_name);
    setIsChangePasswordModalOpen(true);
  };

  const handleRequestDelete = (user: User) => {
    setDeleteError(null);
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const handleCloseChangePassword = () => {
    setIsChangePasswordModalOpen(false);
    setSelectedUserId(null);
    setSelectedUserName('');
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(userToDelete.id);
      setDeleteDialogOpen(false);
      setToastMessage('Usuario eliminado correctamente.');
    } catch (err: any) {
      setDeleteError(
        err?.message || 'Error al eliminar el usuario. Intenta de nuevo.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setDeleteDialogOpen(false);
    setDeleteError(null);
  };

  if (!isAdmin) {
    return (
      <div className="rounded-lg border border-line bg-surface p-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-danger-border bg-danger-tint text-danger-text">
          <ShieldWarning className="h-6 w-6" weight="regular" />
        </div>
        <h1 className="text-lg font-semibold text-ink">Acceso restringido</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
          No tienes permisos para acceder a esta sección.
        </p>
      </div>
    );
  }

  return (
    <div className="md:space-y-6 space-y-3">
      {toastMessage && (
        <Toast
          message={toastMessage}
          variant="success"
          onClose={() => setToastMessage(null)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="page-title flex items-center gap-2.5">Equipo</h1>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="primary-action hidden sm:inline-flex"
        >
          <UserPlus className="h-4 w-4" weight="regular" />
          Nuevo usuario
        </button>
      </div>

      {isLoading ? (
        <UsersSkeleton />
      ) : error ? (
        <div className="fade-enter rounded-lg border border-danger-border bg-surface p-8 text-center">
          <WarningCircle
            className="mx-auto mb-2 h-8 w-8 text-danger-text"
            weight="regular"
          />
          <h3 className="text-base font-semibold text-ink">
            Error al cargar usuarios
          </h3>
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
        <div className="fade-enter rounded-lg border border-dashed border-line-emphasis bg-surface p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
            <UsersThree className="h-6 w-6" weight="regular" />
          </div>
          <h3 className="text-base font-semibold text-ink">
            Aún no hay usuarios registrados
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            Agrega la primera cuenta del equipo para comenzar a asignar
            terapeutas y asistentes.
          </p>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="primary-action mt-4"
          >
            <UserPlus className="h-4 w-4" weight="regular" />
            Crear usuario
          </button>
        </div>
      ) : (
        <div className="stagger-list grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {users.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              onEdit={handleOpenEditModal}
              onChangePassword={handleOpenChangePassword}
              onDelete={handleRequestDelete}
            />
          ))}
        </div>
      )}

      <UserModal
        isOpen={isUserModalOpen}
        onClose={() => {
          setIsUserModalOpen(false);
          setUserToEdit(null);
        }}
        onSaved={handleUserSaved}
        userToEdit={userToEdit}
      />
      <button
        type="button"
        onClick={handleOpenCreateModal}
        aria-label="Nuevo usuario"
        data-toast-action
        title="Nuevo usuario"
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand-border bg-[#3F5E4D] text-white shadow-lg transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/50 sm:hidden"
      >
        <UserPlus className="h-6 w-6" weight="regular" />
      </button>

      {selectedUserId !== null && (
        <ChangePasswordModal
          isOpen={isChangePasswordModalOpen}
          onClose={handleCloseChangePassword}
          userId={selectedUserId}
          userName={selectedUserName}
          isAdminReset={selectedUserId !== currentUser?.id}
        />
      )}

      {deleteDialogMounted && userToDelete && (
        <DeleteUserDialog
          user={userToDelete}
          deleting={deleting}
          error={deleteError}
          exiting={deleteDialogExiting}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
        />
      )}
    </div>
  );
}
