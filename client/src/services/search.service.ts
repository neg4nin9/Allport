import { api } from './api';

export interface SearchPatientResult {
  id: number;
  first_name: string;
  last_name: string;
  email: string | null;
}

export interface SearchSessionResult {
  id: number;
  patient_id: number;
  patient_first_name: string;
  patient_last_name: string;
  session_date: string;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  general_notes: string | null;
}

export interface SearchQuickNoteResult {
  id: number;
  patient_id: number;
  patient_first_name: string;
  patient_last_name: string;
  content: string;
  category_tag: string;
  created_at: string;
}

export interface GlobalSearchResults {
  patients: SearchPatientResult[];
  sessions: SearchSessionResult[];
  quick_notes: SearchQuickNoteResult[];
}

export const searchService = {
  search(q: string): Promise<GlobalSearchResults> {
    const params = new URLSearchParams({ q });
    return api.get<GlobalSearchResults>(`/search?${params.toString()}`);
  },
};
