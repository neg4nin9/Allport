export { PatientFile } from './database';
import { PatientFile } from './database';

export interface CreatePatientFileInput {
  patient_id: number;
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  path: string;
}

export interface PatientFileWithDetails extends PatientFile {
  patient_first_name?: string;
  patient_last_name?: string;
}

export interface FileFilters {
  patient_id?: number;
  search?: string;
  limit?: number;
  offset?: number;
}
