import { db } from '../db/connection';
import { JwtUserPayload } from '../types/auth';

export type PatientAccessScope =
  | { scope: 'all' }
  | { scope: 'therapist'; therapistId: number }
  | { scope: 'none' };

/**
 * Creates an Error instance annotated with an HTTP statusCode.
 */
export function createHttpError(message: string, statusCode: number): Error & { statusCode: number } {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

/**
 * Retrieves the current tutor_id assigned to an assistant user from the database.
 * Returns null if the user does not exist or has no tutor assigned.
 */
export function getAssistantTutorId(userId: number): number | null {
  const row = db
    .prepare('SELECT tutor_id FROM users WHERE id = ?')
    .get(userId) as { tutor_id: number | null } | undefined;
  return row?.tutor_id ?? null;
}

/**
 * Resolves the therapist scope that the authenticated user can access.
 */
export function getAccessibleTherapistScope(user: JwtUserPayload): PatientAccessScope {
  if (user.role === 'admin') {
    return { scope: 'all' };
  }

  if (user.role === 'therapist') {
    return { scope: 'therapist', therapistId: user.id };
  }

  if (user.role === 'assistant') {
    const tutorId = getAssistantTutorId(user.id);
    if (tutorId === null) {
      return { scope: 'none' };
    }
    return { scope: 'therapist', therapistId: tutorId };
  }

  return { scope: 'none' };
}

/**
 * Checks whether the authenticated user has permission to access a specific patient.
 * - admin: always true
 * - therapist: true if patient.therapist_id === user.id OR patient is shared with user.id in patient_shares
 * - assistant: true if user has a tutor_id in DB and (patient.therapist_id === tutor_id OR patient is shared with tutor_id)
 */
export function canAccessPatient(user: JwtUserPayload, patientId: number): boolean {
  if (user.role === 'admin') {
    return true;
  }

  const patient = db
    .prepare('SELECT therapist_id FROM patients WHERE id = ?')
    .get(patientId) as { therapist_id: number | null } | undefined;

  if (!patient) {
    return false;
  }

  const access = getAccessibleTherapistScope(user);
  if (access.scope === 'all') {
    return true;
  }
  if (access.scope === 'none') {
    return false;
  }

  if (patient.therapist_id === access.therapistId) {
    return true;
  }

  const shared = db
    .prepare('SELECT 1 FROM patient_shares WHERE patient_id = ? AND therapist_id = ?')
    .get(patientId, access.therapistId);

  return Boolean(shared);
}

/**
 * Checks whether the user is allowed to manage ownership/sharing of a patient
 * (only admin or the current owning therapist; assistants and shared/other therapists are denied).
 */
export function canManagePatientOwnership(
  user: JwtUserPayload,
  patientTherapistId: number | null
): boolean {
  if (user.role === 'admin') {
    return true;
  }
  if (user.role === 'therapist' && patientTherapistId !== null && patientTherapistId === user.id) {
    return true;
  }
  return false;
}
