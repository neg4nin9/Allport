import { api } from './api';

export interface DashboardStats {
  totalPatients: number;
  todayAppointments: number;
  pendingAppointments: number;
  totalSessions: number;
  recentPatients: number;
}

export interface TodayAppointment {
  id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: string;
  type_color: string | null;
  patient_name: string;
  patient_id: number;
}

export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    return api.get<DashboardStats>('/dashboard/stats');
  },

  async getTodayAppointments(): Promise<{ appointments: TodayAppointment[] }> {
    return api.get<{ appointments: TodayAppointment[] }>('/dashboard/today-appointments');
  },
};
