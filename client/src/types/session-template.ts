export interface SessionTemplate {
  id: number;
  user_id: number;
  user_name?: string | null;
  name: string;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSessionTemplateData {
  name: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  notes?: string | null;
}

export interface UpdateSessionTemplateData {
  name?: string;
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  notes?: string | null;
}
