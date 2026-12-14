import { api } from './api';
import type { Paginated } from './api';
import type {
  Appointment,
  AppointmentScope,
  CreateAppointmentInput,
  CreateSeriesInput,
  CreateSeriesResponse,
  UpdateAppointmentInput,
  AppointmentQueryParams,
  AppointmentStatus,
} from '../types/appointment';

export const appointmentService = {
  async getAll(params?: AppointmentQueryParams): Promise<Appointment[]> {
    const searchParams = new URLSearchParams();
    if (params?.patient_id !== undefined) searchParams.set('patient_id', String(params.patient_id));
    if (params?.therapist_id !== undefined) searchParams.set('therapist_id', String(params.therapist_id));
    if (params?.status) searchParams.set('status', params.status);
    if (params?.startDate) searchParams.set('startDate', params.startDate);
    if (params?.endDate) searchParams.set('endDate', params.endDate);
    if (params?.limit !== undefined) searchParams.set('limit', String(params.limit));
    if (params?.offset !== undefined) searchParams.set('offset', String(params.offset));

    const queryString = searchParams.toString();
    const endpoint = queryString ? `/appointments?${queryString}` : '/appointments';
    const result = await api.get<Paginated<Appointment>>(endpoint);
    return result.data;
  },

  async getById(id: number): Promise<Appointment> {
    return api.get<Appointment>(`/appointments/${id}`);
  },

  async create(data: CreateAppointmentInput): Promise<Appointment> {
    return api.post<Appointment>('/appointments', data);
  },

  async createSeries(data: CreateSeriesInput): Promise<CreateSeriesResponse> {
    return api.post<CreateSeriesResponse>('/appointments/series', data);
  },

  async update(
    id: number,
    data: UpdateAppointmentInput,
    scope?: AppointmentScope,
  ): Promise<Appointment> {
    const query = scope ? `?scope=${encodeURIComponent(scope)}` : '';
    return api.put<Appointment>(`/appointments/${id}${query}`, data);
  },

  async updateStatus(id: number, status: AppointmentStatus): Promise<Appointment> {
    return api.patch<Appointment>(`/appointments/${id}/status`, { status });
  },

  async delete(
    id: number,
    scope?: AppointmentScope,
  ): Promise<{ message: string; id: number; deleted_count?: number }> {
    const query = scope ? `?scope=${encodeURIComponent(scope)}` : '';
    return api.delete<{ message: string; id: number; deleted_count?: number }>(
      `/appointments/${id}${query}`,
    );
  },
};
