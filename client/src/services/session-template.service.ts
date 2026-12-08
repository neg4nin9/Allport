import { api } from './api';
import type {
  SessionTemplate,
  CreateSessionTemplateData,
  UpdateSessionTemplateData,
} from '../types/session-template';

export const sessionTemplateService = {
  async getAll(): Promise<SessionTemplate[]> {
    return api.get<SessionTemplate[]>('/session-templates');
  },

  async getById(id: number): Promise<SessionTemplate> {
    return api.get<SessionTemplate>(`/session-templates/${id}`);
  },

  async create(data: CreateSessionTemplateData): Promise<SessionTemplate> {
    return api.post<SessionTemplate>('/session-templates', data);
  },

  async update(id: number, data: UpdateSessionTemplateData): Promise<SessionTemplate> {
    return api.put<SessionTemplate>(`/session-templates/${id}`, data);
  },

  async delete(id: number): Promise<{ message: string; id: number }> {
    return api.delete<{ message: string; id: number }>(`/session-templates/${id}`);
  },
};
