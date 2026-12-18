import type { AppointmentStatus } from './appointment';

export type { AppointmentStatus } from './appointment';

export type PatientStatus = 'active' | 'archived';

export interface Patient {
  id: number;
  therapist_id?: number | null;
  first_name: string;
  last_name: string;
  dob: string | null;
  phone: string | null;
  email: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  medical_history: string | null;
  status: PatientStatus;
  session_frequency_weeks: number | null;
  overdue_session?: boolean;
  last_session_date?: string | null;
  next_appointment_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePatientInput {
  first_name: string;
  last_name: string;
  dob?: string | null;
  phone?: string | null;
  email?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  medical_history?: string | null;
}

export interface UpdatePatientInput {
  first_name?: string;
  last_name?: string;
  dob?: string | null;
  phone?: string | null;
  email?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  medical_history?: string | null;
  session_frequency_weeks?: number | null;
}

export interface PatientQueryParams {
  search?: string;
  status?: PatientStatus | 'all';
  limit?: number;
  offset?: number;
}

export interface ArchivePatientResult {
  message: string;
  id: number;
  patient: Patient;
}

export interface RestorePatientResult {
  message: string;
  patient: Patient;
}

export interface SharingTherapistOption {
  id: number;
  full_name: string;
}

export interface PatientShareEntry {
  id: number;
  patient_id: number;
  therapist_id: number;
  therapist_name: string | null;
  granted_by: number | null;
  created_at: string;
}

export interface PatientSharingInfo {
  patient_id: number;
  therapist_id: number | null;
  therapist_name: string | null;
  shares: PatientShareEntry[];
  therapists: SharingTherapistOption[];
}

export interface TransferPatientResult {
  message: string;
  patient: Patient;
  transfer: {
    id: number;
    patient_id: number;
    from_therapist_id: number | null;
    to_therapist_id: number;
    action: 'transfer' | 'share';
    actor_id: number | null;
    handover_notes: string | null;
    created_at: string;
  };
}

export interface SharePatientResult {
  message: string;
  share: PatientShareEntry;
  transfer: TransferPatientResult['transfer'];
}

export interface RevokeShareResult {
  message: string;
  patient_id: number;
  therapist_id: number;
}

export interface PatientSession {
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

export interface PatientSessionsResponse {
  data: PatientSession[];
  total: number;
  limit: number;
  offset: number;
}

export interface PatientAppointment {
  id: number;
  patient_id: number;
  therapist_id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  type_color: string | null;
  notes: string | null;
  series_id?: number | null;
  occurrence_index?: number | null;
  is_exception?: number;
  created_at: string;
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
}

export interface QuickNote {
  id: number;
  patient_id: number;
  content: string;
  category_tag: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreateQuickNoteInput {
  content: string;
  category_tag?: string | null;
}

export interface UpdateQuickNoteInput {
  content?: string;
  category_tag?: string | null;
}

export type PatientAuditAction = 'created' | 'updated' | 'archived' | 'restored' | 'transfer';
export type PatientAuditFilterAction = 'all' | PatientAuditAction;

export interface PatientAuditEntry {
  id: number;
  patient_id: number;
  user_id: number | null;
  user_name: string | null;
  user_email: string | null;
  action: PatientAuditAction | string;
  field: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface PatientAuditResponse {
  data: PatientAuditEntry[];
  total: number;
  limit: number;
  offset: number;
}

export type TherapeuticGoalStatus = 'pending' | 'in_progress' | 'achieved';

export interface TherapeuticGoal {
  id: number;
  patient_id: number;
  created_by_id?: number | null;
  title: string;
  description: string | null;
  status: TherapeuticGoalStatus;
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateTherapeuticGoalInput {
  title: string;
  description?: string | null;
  status?: TherapeuticGoalStatus;
  target_date?: string | null;
}

export interface UpdateTherapeuticGoalInput {
  title?: string;
  description?: string | null;
  status?: TherapeuticGoalStatus;
  target_date?: string | null;
}
