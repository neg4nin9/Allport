import { api } from './api';
import type {
  SessionItem,
  CreateSessionData,
  UpdateSessionData,
  SessionListResponse,
} from '../types/session';

export const sessionService = {
  async getAll(params?: {
    patient_id?: number;
    therapist_id?: number;
    from_date?: string;
    to_date?: string;
    limit?: number;
    offset?: number;
  }): Promise<SessionListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.patient_id !== undefined) searchParams.set('patient_id', String(params.patient_id));
    if (params?.therapist_id !== undefined) searchParams.set('therapist_id', String(params.therapist_id));
    if (params?.from_date) searchParams.set('from_date', params.from_date);
    if (params?.to_date) searchParams.set('to_date', params.to_date);
    if (params?.limit !== undefined) searchParams.set('limit', String(params.limit));
    if (params?.offset !== undefined) searchParams.set('offset', String(params.offset));

    const query = searchParams.toString();
    return api.get<SessionListResponse>(query ? `/sessions?${query}` : '/sessions');
  },

  async getById(id: number): Promise<SessionItem> {
    return api.get<SessionItem>(`/sessions/${id}`);
  },

  async create(data: CreateSessionData): Promise<SessionItem> {
    return api.post<SessionItem>('/sessions', data);
  },

  async update(id: number, data: UpdateSessionData): Promise<SessionItem> {
    return api.put<SessionItem>(`/sessions/${id}`, data);
  },

  async delete(id: number): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(`/sessions/${id}`);
  },
};
