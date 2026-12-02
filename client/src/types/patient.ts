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
}

export interface PatientQueryParams {
  search?: string;
  limit?: number;
  offset?: number;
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

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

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
