export { QuickNote } from './database';
import { QuickNote } from './database';

export interface CreateQuickNoteInput {
  patient_id: number;
  content: string;
  category_tag?: string | null;
}

export interface UpdateQuickNoteInput {
  content?: string;
  category_tag?: string | null;
}

export interface QuickNoteWithDetails extends QuickNote {
  patient_first_name?: string;
  patient_last_name?: string;
}

export interface QuickNoteFilters {
  patient_id?: number;
  category_tag?: string;
  search?: string;
  limit?: number;
  offset?: number;
}
