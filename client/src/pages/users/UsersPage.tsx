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
import UserModal from '../../components/users/UserModal';
import UserCard from '../../components/users/UserCard';
import ChangePasswordModal from '../../components/users/ChangePasswordModal';
import type { User } from '../../types/user';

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
          className="animate-pulse space-y-4 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-md bg-[#EDE9E0]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-[#EDE9E0]" />
              <div className="h-3 w-1/2 rounded bg-[#F2EEE6]" />
            </div>
          </div>
          <div className="space-y-2 border-t border-[#EDE9E0] pt-3">
            <div className="h-3 w-full rounded bg-[#F2EEE6]" />
            <div className="h-3 w-2/3 rounded bg-[#F2EEE6]" />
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2824]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg border border-[#DDD5C7] border-t-2 border-t-[#8E3B33] bg-[#FDFCFA] p-6">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E7C8C3] bg-[#F9ECEA] text-[#8E3B33]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="font-serif text-base font-semibold text-[#2C2824]">
            ¿Eliminar usuario?
          </h3>
        </div>
        <p className="text-sm leading-relaxed text-[#5C554E]">
          Estás a punto de eliminar la cuenta de{' '}
          <strong className="font-semibold text-[#2C2824]">{user.full_name}</strong>. Esta
          acción no se puede deshacer y el usuario perderá acceso al sistema.
        </p>
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-3 py-2 text-xs text-[#8E3B33]"
          >
            {error}
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-[#DDD5C7] bg-[#FDFCFA] px-4 py-2 text-sm font-medium text-[#5C554E] transition-colors hover:bg-[#EDE9E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/30 active:bg-[#E6E1D8] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="flex items-center gap-2 rounded-lg bg-[#8E3B33] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7A312A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/30 active:bg-[#692923] disabled:cursor-not-allowed disabled:bg-[#EDE9E0] disabled:text-[#A39B91]"
          >
            {deleting && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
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

  const { users, isLoading, error, fetchUsers, deleteUser } = useUsers();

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
      setUserToDelete(null);
      setToastMessage('Usuario eliminado correctamente.');
    } catch (err: any) {
      setDeleteError(err?.message || 'Error al eliminar el usuario. Intenta de nuevo.');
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
      <div className="rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-[#E7C8C3] bg-[#F9ECEA] text-[#8E3B33]">
          <ShieldAlert className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <h1 className="text-lg font-semibold text-[#2C2824]">Acceso restringido</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-[#7A7269]">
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
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-lg border border-[#3F5E4D]/30 bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg"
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
      <div className="flex flex-col gap-4 border-b border-[#E6E1D8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-[#2C2824]">
            <UsersRound className="h-6 w-6 text-[#3F5E4D]" strokeWidth={1.75} />
            Equipo
          </h1>
          <p className="mt-1 text-sm text-[#7A7269]">
            Administra las cuentas de administradores, terapeutas y asistentes de la clínica.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-4 py-2.5 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739]"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.75} />
          Nuevo usuario
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <UsersSkeleton />
      ) : error ? (
        <div className="rounded-lg border border-[#E7C8C3] bg-[#FDFCFA] p-8 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-[#8E3B33]" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-[#2C2824]">Error al cargar usuarios</h3>
          <p className="mt-1 text-sm text-[#8E3B33]">{error}</p>
          <button
            type="button"
            onClick={fetchUsers}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#E7C8C3] bg-[#F9ECEA] px-4 py-2 text-xs font-medium text-[#8E3B33] transition-colors hover:border-[#8E3B33]/40 hover:bg-[#F4E1DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E3B33]/40 active:bg-[#EFD6D2]"
          >
            Reintentar
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D5CEC2] bg-[#FDFCFA] p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-[#E6E1D8] bg-[#F2EEE6] text-[#3F5E4D]">
            <UsersRound className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h3 className="text-base font-semibold text-[#2C2824]">
            Aún no hay usuarios registrados
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[#7A7269]">
            Agrega la primera cuenta del equipo para comenzar a asignar terapeutas y asistentes.
          </p>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#35503F] bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F5E4D]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCFA] active:bg-[#2E4739]"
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
