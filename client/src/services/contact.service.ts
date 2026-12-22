import { api } from './api';
import type { UserRole } from '../types/auth';

export interface Contact {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
}

export const contactService = {
  list: () => api.get<Contact[]>('/contacts'),
  available: () => api.get<Contact[]>('/contacts?mode=available'),
  add: (id: number) => api.post<{ contact_id: number }>('/contacts', { contact_id: id }),
  remove: (id: number) => api.delete<{ id: number }>(`/contacts/${id}`),
};
