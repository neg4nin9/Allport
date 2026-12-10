import { api, ApiError } from './api';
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
  ArchivePatientResult,
  RestorePatientResult,
  PatientAuditFilterAction,
  PatientAuditResponse,
  TherapeuticGoal,
  TherapeuticGoalStatus,
  CreateTherapeuticGoalInput,
  UpdateTherapeuticGoalInput,
} from '../types/patient';

export const patientService = {
  async getAll(params?: PatientQueryParams): Promise<Patient[]> {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.set('search', params.search);
    if (params?.status) searchParams.set('status', params.status);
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

  /** Archiva el paciente; deja de aparecer en el listado principal. */
  async archive(id: number): Promise<ArchivePatientResult> {
    return api.delete<ArchivePatientResult>(`/patients/${id}`);
  },

  /** Elimina físicamente un paciente archivado (solo admin, desde la papelera). */
  async purge(id: number): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(`/patients/${id}?permanent=true`);
  },

  async restore(id: number): Promise<RestorePatientResult> {
    return api.post<RestorePatientResult>(`/patients/${id}/restore`);
  },

  async getSharingInfo(id: number): Promise<PatientSharingInfo> {
    return api.get<PatientSharingInfo>(`/patients/${id}/sharing`);
  },

  async transfer(
    id: number,
    therapistId: number,
    handoverNotes?: string,
  ): Promise<TransferPatientResult> {
    return api.post<TransferPatientResult>(`/patients/${id}/transfer`, {
      therapist_id: therapistId,
      handover_notes: handoverNotes?.trim() || undefined,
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

  async uploadFile(
    patientId: number,
    file: File,
    onProgress?: (progress: number) => void,
  ): Promise<PatientFile> {
    const formData = new FormData();
    formData.append('file', file);

    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('POST', `/api/patients/${patientId}/files`);
      request.withCredentials = true;
      request.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      });
      request.addEventListener('load', () => {
        let response: unknown = null;
        try {
          response = JSON.parse(request.responseText);
        } catch {
          response = null;
        }

        if (request.status < 200 || request.status >= 300) {
          const body =
            response && typeof response === 'object'
              ? (response as { message?: string; details?: unknown; request_id?: string })
              : null;
          reject(
            new ApiError(
              request.status,
              body?.message || `HTTP ${request.status}`,
              body?.details,
              body?.request_id,
            ),
          );
          return;
        }

        if (!response || typeof response !== 'object') {
          reject(new ApiError(request.status, 'El servidor devolvió una respuesta inválida al subir el archivo.'));
          return;
        }
        resolve(response as PatientFile);
      });
      request.addEventListener('error', () => {
        reject(new ApiError(0, 'No se pudo completar la subida. Comprueba tu conexión e inténtalo de nuevo.'));
      });
      request.addEventListener('abort', () => {
        reject(new ApiError(0, 'La subida se interrumpió antes de completarse.'));
      });
      request.send(formData);
    });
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

  async getAuditLog(
    patientId: number,
    params?: { page?: number; limit?: number; action?: PatientAuditFilterAction },
  ): Promise<PatientAuditResponse> {
    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params?.page ?? 1));
    searchParams.set('limit', String(params?.limit ?? 20));
    // `all` significa "sin filtro": el backend rechaza ese valor y basta con
    // omitir el parámetro para listar todas las acciones.
    if (params?.action && params.action !== 'all') {
      searchParams.set('action', params.action);
    }

    return api.get<PatientAuditResponse>(
      `/patients/${patientId}/audit?${searchParams.toString()}`,
    );
  },

  async getGoals(
    patientId: number,
    status?: TherapeuticGoalStatus,
  ): Promise<TherapeuticGoal[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await api.get<TherapeuticGoal[] | { data: TherapeuticGoal[] }>(
      `/patients/${patientId}/goals${query}`,
    );
    if (Array.isArray(res)) return res;
    if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    return [];
  },

  async createGoal(
    patientId: number,
    data: CreateTherapeuticGoalInput,
  ): Promise<TherapeuticGoal> {
    const res = await api.post<TherapeuticGoal | { goal: TherapeuticGoal }>(
      `/patients/${patientId}/goals`,
      data,
    );
    return res && typeof res === 'object' && 'goal' in res ? res.goal : res;
  },

  async updateGoal(
    patientId: number,
    goalId: number,
    data: UpdateTherapeuticGoalInput,
  ): Promise<TherapeuticGoal> {
    const res = await api.put<TherapeuticGoal | { goal: TherapeuticGoal }>(
      `/patients/${patientId}/goals/${goalId}`,
      data,
    );
    return res && typeof res === 'object' && 'goal' in res ? res.goal : res;
  },

  async deleteGoal(
    patientId: number,
    goalId: number,
  ): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(
      `/patients/${patientId}/goals/${goalId}`,
    );
  },
};
