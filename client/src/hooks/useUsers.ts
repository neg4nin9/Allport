import { useEffect, useState, useCallback } from 'react';
import { userService } from '../services/user.service';
import type {
  User,
  CreateUserPayload,
  UpdateUserPayload,
} from '../types/user';

export function useUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await userService.getAll();
      setUsers(data);
      return data;
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los usuarios.');
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const createUser = useCallback(
    async (payload: CreateUserPayload): Promise<User> => {
      const created = await userService.create(payload);
      setUsers((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateUser = useCallback(
    async (id: number, payload: UpdateUserPayload): Promise<User> => {
      const updated = await userService.update(id, payload);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      return updated;
    },
    []
  );

  const deleteUser = useCallback(async (id: number): Promise<void> => {
    await userService.remove(id);
    setUsers((prev) => prev.filter((u) => u.id !== id));
  }, []);

  /**
   * Refleja en la lista un usuario ya guardado por el modal, sin volver a
   * consultar el listado. Evita el parpadeo del esqueleto y conserva la
   * posición de desplazamiento y cualquier filtro activo.
   */
  const applySavedUser = useCallback((saved: User): void => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === saved.id);
      return exists
        ? prev.map((u) => (u.id === saved.id ? saved : u))
        : [saved, ...prev];
    });
  }, []);

  return {
    users,
    isLoading,
    error,
    fetchUsers,
    createUser,
    updateUser,
    deleteUser,
    applySavedUser,
  };
}
