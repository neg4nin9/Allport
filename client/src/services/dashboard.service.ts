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

export interface TherapistWorkload {
  therapist_id: number;
  therapist_name: string;
  active_patients: number;
  sessions_this_month: number;
  overdue_patients: number;
}

export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    return api.get<DashboardStats>('/dashboard/stats');
  },

  async getTodayAppointments(): Promise<{ appointments: TodayAppointment[] }> {
    return api.get<{ appointments: TodayAppointment[] }>('/dashboard/today-appointments');
  },

  async getWorkload(): Promise<{ workload: TherapistWorkload[] }> {
    return api.get<{ workload: TherapistWorkload[] }>('/dashboard/workload');
  },
};
