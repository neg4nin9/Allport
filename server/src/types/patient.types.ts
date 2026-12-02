import { Patient, PatientShare, PatientTransfer } from './database';

export type { Patient, PatientShare, PatientTransfer };

export interface CreatePatientInput {
  therapist_id?: number | null;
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
  therapist_id?: number | null;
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

export interface TransferPatientResult {
  patient: Patient;
  transfer: PatientTransfer;
}

export interface SharePatientResult {
  share: PatientShare;
  transfer: PatientTransfer;
}

export interface PatientShareWithTherapist extends PatientShare {
  therapist_name: string | null;
}

export interface SharingTherapistOption {
  id: number;
  full_name: string;
}

export interface PatientSharingInfo {
  patient_id: number;
  therapist_id: number | null;
  therapist_name: string | null;
  shares: PatientShareWithTherapist[];
  therapists: SharingTherapistOption[];
}
