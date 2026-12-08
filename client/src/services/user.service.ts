import { api } from './api';
import type {
  User,
  CreateUserPayload,
  UpdateUserPayload,
  ChangePasswordPayload,
  DeleteAccountPayload,
} from '../types/user';

export const userService = {
  async getAll(): Promise<User[]> {
    const res = await api.get<User[] | { data: User[] }>('/users');
    if (Array.isArray(res)) return res;
    if (res && typeof res === 'object' && 'data' in res && Array.isArray((res as { data: User[] }).data)) {
      return (res as { data: User[] }).data;
    }
    return [];
  },

  async getById(id: number): Promise<User> {
    return api.get<User>(`/users/${id}`);
  },

  async create(payload: CreateUserPayload): Promise<User> {
    return api.post<User>('/users', payload);
  },

  async update(id: number, payload: UpdateUserPayload): Promise<User> {
    return api.put<User>(`/users/${id}`, payload);
  },

  async changePassword(id: number, payload: ChangePasswordPayload): Promise<void> {
    await api.put<{ message: string }>(`/users/${id}/password`, payload);
  },

  async remove(id: number): Promise<void> {
    await api.delete<{ message: string; id: number }>(`/users/${id}`);
  },

  /** Elimina la propia cuenta confirmando con la contraseña actual. */
  async removeSelf(id: number, payload: DeleteAccountPayload): Promise<void> {
    await api.delete<{ message: string; id: number }>(`/users/${id}`, payload);
  },
};
