export interface SessionItem {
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
  patient_first_name?: string;
  patient_last_name?: string;
  therapist_name?: string;
}

export interface CreateSessionData {
  patient_id: number;
  session_date?: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  general_notes?: string | null;
}

export interface UpdateSessionData {
  session_date?: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  general_notes?: string | null;
}

export interface SessionListResponse {
  data: SessionItem[];
  total: number;
  limit: number;
  offset: number;
}
