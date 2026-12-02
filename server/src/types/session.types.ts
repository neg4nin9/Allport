import { Session } from './database';

export type { Session };

export interface CreateSessionInput {
  patient_id: number;
  therapist_id: number;
  session_date?: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  general_notes?: string | null;
}

export interface UpdateSessionInput {
  session_date?: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  general_notes?: string | null;
}

export interface SessionQueryParams {
  patient_id?: number;
  therapist_id?: number;
  from_date?: string;
  to_date?: string;
  limit?: number;
  offset?: number;
}

/** Session joined with patient and therapist display names */
export interface SessionWithDetails extends Session {
  patient_first_name: string;
  patient_last_name: string;
  therapist_name: string;
}
