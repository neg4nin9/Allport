export type UserRole = 'admin' | 'therapist' | 'assistant';

export interface User {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  tutor_id: number | null;
  created_at: string;
}

export interface UserSafe {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  tutor_id: number | null;
  tutor_name: string | null;
  created_at: string;
}

export interface Patient {
  id: number;
  therapist_id: number | null;
  first_name: string;
  last_name: string;
  dob: string | null;
  phone: string | null;
  email: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  medical_history: string | null;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: number;
  patient_id: number;
  therapist_id: number;
  session_date: string;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  general_notes: string | null;
  created_at: string;
}

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

export interface Appointment {
  id: number;
  patient_id: number;
  therapist_id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  type_color: string | null;
  notes: string | null;
  created_at: string;
}

export interface QuickNote {
  id: number;
  patient_id: number;
  content: string;
  category_tag: string | null;
  created_at: string;
  updated_at?: string;
}

export interface PatientFile {
  id: number;
  patient_id: number;
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  path: string;
  created_at: string;
  file_name?: string;
  file_path?: string;
  file_type?: string;
  uploaded_at?: string;
}

export interface PatientShare {
  id: number;
  patient_id: number;
  therapist_id: number;
  granted_by: number | null;
  created_at: string;
}

export type PatientTransferAction = 'transfer' | 'share';

export interface PatientTransfer {
  id: number;
  patient_id: number;
  from_therapist_id: number | null;
  to_therapist_id: number;
  action: PatientTransferAction;
  actor_id: number | null;
  created_at: string;
}

export type NotificationType = 'reminder' | string;

export interface Notification {
  id: number;
  type: NotificationType;
  sender_id: number;
  recipient_id: number;
  title: string;
  message: string | null;
  remind_at: string;
  lead_days: number;
  is_read: number;
  read_at: string | null;
  created_at: string;
}
