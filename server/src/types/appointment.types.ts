import { Appointment, AppointmentStatus } from './database';

export type { Appointment, AppointmentStatus };

export interface CreateAppointmentInput {
  patient_id: number;
  therapist_id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status?: AppointmentStatus;
  type_color?: string | null;
  notes?: string | null;
}

export interface UpdateAppointmentInput {
  patient_id?: number;
  therapist_id?: number;
  title?: string;
  start_datetime?: string;
  end_datetime?: string;
  status?: AppointmentStatus;
  type_color?: string | null;
  notes?: string | null;
}

export interface AppointmentQueryParams {
  patient_id?: number;
  therapist_id?: number;
  status?: AppointmentStatus;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}

/**
 * Appointment joined with patient and therapist details for calendar rendering.
 */
export interface AppointmentWithDetails extends Appointment {
  patient_first_name: string;
  patient_last_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  therapist_name: string;
}
