import { api } from './api';
import type {
  Patient,
  CreatePatientInput,
  UpdatePatientInput,
  PatientQueryParams,
  PatientSessionsResponse,
  PatientAppointment,
  PatientFile,
  QuickNote,
  CreateQuickNoteInput,
  UpdateQuickNoteInput,
  PatientSharingInfo,
  TransferPatientResult,
  SharePatientResult,
  RevokeShareResult,
} from '../types/patient';

export const patientService = {
  async getAll(params?: PatientQueryParams): Promise<Patient[]> {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.set('search', params.search);
    if (params?.limit !== undefined) searchParams.set('limit', String(params.limit));
    if (params?.offset !== undefined) searchParams.set('offset', String(params.offset));

    const queryString = searchParams.toString();
    const endpoint = queryString ? `/patients?${queryString}` : '/patients';
    const res = await api.get<Patient[] | { data: Patient[] }>(endpoint);
    if (Array.isArray(res)) return res;
    if (res && typeof res === 'object' && 'data' in res && Array.isArray((res as { data: Patient[] }).data)) {
      return (res as { data: Patient[] }).data;
    }
    return [];
  },

  async getById(id: number): Promise<Patient> {
    return api.get<Patient>(`/patients/${id}`);
  },

  async create(data: CreatePatientInput): Promise<Patient> {
    return api.post<Patient>('/patients', data);
  },

  async update(id: number, data: UpdatePatientInput): Promise<Patient> {
    return api.put<Patient>(`/patients/${id}`, data);
  },

  async delete(id: number): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(`/patients/${id}`);
  },

  async getSharingInfo(id: number): Promise<PatientSharingInfo> {
    return api.get<PatientSharingInfo>(`/patients/${id}/sharing`);
  },

  async transfer(id: number, therapistId: number): Promise<TransferPatientResult> {
    return api.post<TransferPatientResult>(`/patients/${id}/transfer`, {
      therapist_id: therapistId,
    });
  },

  async share(id: number, therapistId: number): Promise<SharePatientResult> {
    return api.post<SharePatientResult>(`/patients/${id}/share`, {
      therapist_id: therapistId,
    });
  },

  async revokeShare(id: number, therapistId: number): Promise<RevokeShareResult> {
    return api.delete<RevokeShareResult>(`/patients/${id}/share/${therapistId}`);
  },

  async getSessions(
    patientId: number,
    limit: number = 50,
    offset: number = 0,
  ): Promise<PatientSessionsResponse> {
    return api.get<PatientSessionsResponse>(
      `/patients/${patientId}/sessions?limit=${limit}&offset=${offset}`,
    );
  },

  async getAppointments(patientId: number): Promise<PatientAppointment[]> {
    return api.get<PatientAppointment[]>(`/patients/${patientId}/appointments`);
  },

  async getFiles(
    patientId: number,
    limit: number = 50,
    offset: number = 0,
  ): Promise<PatientFile[]> {
    return api.get<PatientFile[]>(
      `/patients/${patientId}/files?limit=${limit}&offset=${offset}`,
    );
  },

  async uploadFile(patientId: number, file: File): Promise<PatientFile> {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<PatientFile>(`/patients/${patientId}/files`, formData);
  },

  async getFileBlob(fileId: number): Promise<Blob> {
    const response = await fetch(`/api/files/${fileId}/download`, {
      credentials: 'include',
    });
    if (!response.ok) {
      throw new Error('Error al obtener el archivo para previsualización');
    }
    return response.blob();
  },

  async downloadFile(fileId: number, originalName: string): Promise<void> {
    const blob = await this.getFileBlob(fileId);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = originalName;
    document.body.appendChild(link);
    link.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(link);
  },

  async deleteFile(fileId: number): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(`/files/${fileId}`);
  },

  async getQuickNotes(patientId: number): Promise<QuickNote[]> {
    return api.get<QuickNote[]>(`/patients/${patientId}/quick-notes`);
  },

  async createQuickNote(
    patientId: number,
    data: CreateQuickNoteInput,
  ): Promise<QuickNote> {
    return api.post<QuickNote>(`/patients/${patientId}/quick-notes`, data);
  },

  async updateQuickNote(
    noteId: number,
    data: UpdateQuickNoteInput,
  ): Promise<QuickNote> {
    return api.put<QuickNote>(`/quick-notes/${noteId}`, data);
  },

  async deleteQuickNote(noteId: number): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(`/quick-notes/${noteId}`);
  },
};
