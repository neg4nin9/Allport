/**
 * Acceso y consultas de pacientes (Fase 5).
 *
 * Concentra las reglas del contrato (`docs/api-contract.md`, secciones 2.2 y
 * 2.3) para que todas las rutas de pacientes y las rutas anidadas apliquen el
 * mismo alcance:
 *
 *   - admin: todos los pacientes;
 *   - therapist: propios y compartidos con él;
 *   - assistant con tutor: los del tutor y los compartidos con el tutor;
 *   - assistant sin tutor: 403 en cualquier dato clínico.
 *
 * La distinción entre 403 y 404 se mantiene: un paciente inexistente devuelve
 * 404; uno existente fuera del alcance devuelve 403.
 */

import type { Database } from './db';
import type { AuthUser } from './auth';
import { forbidden, notFound } from './errors';

export type PatientStatus = 'active' | 'archived';

export interface PatientRow {
  id: number;
  therapist_id: number;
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
  created_at: string;
  updated_at: string;
}

export type Patient = PatientRow;

export interface PatientShareRow {
  id: number;
  patient_id: number;
  therapist_id: number;
  therapist_name: string;
  granted_by: number | null;
  created_at: string;
}

export interface PatientTransferRow {
  id: number;
  patient_id: number;
  from_therapist_id: number | null;
  to_therapist_id: number | null;
  action: 'share' | 'revoke' | 'transfer';
  actor_id: number | null;
  handover_notes: string | null;
  created_at: string;
}

export const PATIENT_SELECT = `
  SELECT p.id, p.therapist_id, p.first_name, p.last_name, p.dob, p.phone, p.email,
         p.emergency_contact_name, p.emergency_contact_phone, p.medical_history,
         p.status, p.session_frequency_weeks, p.created_at, p.updated_at
  FROM patients p
`;

/**
 * Calcula si la última sesión del paciente supera el umbral de frecuencia.
 * Devuelve `false` si no hay frecuencia configurada o no hay sesiones.
 */
export async function isSessionOverdue(
  db: Database,
  patientId: number,
  frequencyWeeks: number | null,
): Promise<boolean> {
  if (!frequencyWeeks) return false;
  const row = await db.first<{ session_date: string }>(
    `SELECT session_date FROM sessions WHERE patient_id = ? ORDER BY session_date DESC LIMIT 1`,
    [patientId],
  );
  if (!row) return false;
  const lastSession = new Date(row.session_date);
  const thresholdMs = frequencyWeeks * 7 * 24 * 60 * 60 * 1000;
  return Date.now() - lastSession.getTime() > thresholdMs;
}

export type ClinicalScope =
  | { kind: 'admin' }
  | { kind: 'provider'; therapistId: number };

/**
 * Alcance clínico del usuario. Un asistente sin tutor no accede a datos
 * clínicos y recibe 403 antes de cualquier comprobación de existencia.
 */
export function clinicalScope(user: AuthUser): ClinicalScope {
  if (user.role === 'admin') return { kind: 'admin' };
  if (user.role === 'therapist') return { kind: 'provider', therapistId: user.id };
  if (user.tutor_id === null) {
    throw forbidden('Un asistente sin tutor no puede acceder a datos clínicos.');
  }
  return { kind: 'provider', therapistId: user.tutor_id };
}

/** Condición SQL de acceso al paciente para el alcance indicado. */
export function patientAccessCondition(scope: ClinicalScope): {
  sql: string;
  params: number[];
} {
  if (scope.kind === 'admin') return { sql: '1 = 1', params: [] };
  return {
    sql: `(p.therapist_id = ? OR EXISTS (
      SELECT 1 FROM patient_shares s
      WHERE s.patient_id = p.id AND s.therapist_id = ?
    ))`,
    params: [scope.therapistId, scope.therapistId],
  };
}

export async function findPatientById(db: Database, id: number): Promise<PatientRow | null> {
  return db.first<PatientRow>(`${PATIENT_SELECT} WHERE p.id = ?`, [id]);
}

/** Indica si un terapeuta tiene un acceso compartido al paciente. */
export async function hasPatientShare(
  db: Database,
  patientId: number,
  therapistId: number,
): Promise<boolean> {
  const row = await db.first<{ id: number }>(
    'SELECT id FROM patient_shares WHERE patient_id = ? AND therapist_id = ? LIMIT 1',
    [patientId, therapistId],
  );
  return row !== null;
}

/**
 * Exige que el actor pueda ver el paciente. Lanza 403 si es un asistente sin
 * tutor o si el paciente existe pero queda fuera de su alcance; 404 si no
 * existe.
 */
export async function requirePatientAccess(
  db: Database,
  user: AuthUser,
  patientId: number,
): Promise<PatientRow> {
  const scope = clinicalScope(user);
  const patient = await findPatientById(db, patientId);
  if (!patient) throw notFound('El paciente solicitado no existe.');
  if (scope.kind === 'admin') return patient;

  const allowed =
    patient.therapist_id === scope.therapistId ||
    (await hasPatientShare(db, patientId, scope.therapistId));
  if (!allowed) throw forbidden('No tienes permiso para acceder a este paciente.');
  return patient;
}

/**
 * Exige rol `admin` o ser el responsable actual del paciente. Se usa en
 * compartir, revocar y transferir; un terapeuta con acceso compartido recibe
 * 403 aunque pueda ver el paciente.
 */
export async function requirePatientOwnerOrAdmin(
  db: Database,
  user: AuthUser,
  patientId: number,
): Promise<PatientRow> {
  const patient = await requirePatientAccess(db, user, patientId);
  if (user.role !== 'admin' && patient.therapist_id !== user.id) {
    throw forbidden('Solo el responsable del paciente o un administrador puede realizar esta operación.');
  }
  return patient;
}

export type PatientStatusFilter = PatientStatus | 'all';

export interface PatientFilters {
  search?: string;
  therapistId?: number;
  status?: PatientStatusFilter;
  limit: number;
  offset: number;
}

export interface PatientListResult {
  data: Patient[];
  total: number;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** Listado ya filtrado por acceso, búsqueda y responsable (solo admin). */
export async function listPatients(
  db: Database,
  scope: ClinicalScope,
  filters: PatientFilters,
): Promise<PatientListResult> {
  const conditions: string[] = [];
  const params: Array<number | string> = [];

  const access = patientAccessCondition(scope);
  conditions.push(access.sql);
  params.push(...access.params);

  if (filters.search) {
    const pattern = `%${escapeLike(filters.search)}%`;
    conditions.push(`(p.first_name LIKE ? ESCAPE '\\'
      OR p.last_name LIKE ? ESCAPE '\\'
      OR p.email LIKE ? ESCAPE '\\'
      OR p.phone LIKE ? ESCAPE '\\')`);
    params.push(pattern, pattern, pattern, pattern);
  }

  if (filters.therapistId !== undefined) {
    conditions.push('p.therapist_id = ?');
    params.push(filters.therapistId);
  }

  if (filters.status !== undefined && filters.status !== 'all') {
    conditions.push('p.status = ?');
    params.push(filters.status);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total FROM patients p ${where}`,
    params,
  );
  const rows = await db.all<PatientRow>(
    `${PATIENT_SELECT}
     ${where}
     ORDER BY p.last_name ASC, p.first_name ASC, p.id ASC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findPatientOwnerName(
  db: Database,
  therapistId: number,
): Promise<string | null> {
  const row = await db.first<{ full_name: string }>(
    'SELECT full_name FROM users WHERE id = ?',
    [therapistId],
  );
  return row?.full_name ?? null;
}

export async function listPatientShares(
  db: Database,
  patientId: number,
): Promise<PatientShareRow[]> {
  return db.all<PatientShareRow>(
    `SELECT s.id, s.patient_id, s.therapist_id, u.full_name AS therapist_name,
            s.granted_by, s.created_at
     FROM patient_shares s
     JOIN users u ON u.id = s.therapist_id
     WHERE s.patient_id = ?
     ORDER BY s.created_at ASC, s.id ASC`,
    [patientId],
  );
}

export async function findPatientShare(
  db: Database,
  patientId: number,
  therapistId: number,
): Promise<PatientShareRow | null> {
  return db.first<PatientShareRow>(
    `SELECT s.id, s.patient_id, s.therapist_id, u.full_name AS therapist_name,
            s.granted_by, s.created_at
     FROM patient_shares s
     JOIN users u ON u.id = s.therapist_id
     WHERE s.patient_id = ? AND s.therapist_id = ?`,
    [patientId, therapistId],
  );
}

/** Terapeutas activos que aún pueden recibir acceso compartido. */
export async function listAvailableTherapists(
  db: Database,
  patientId: number,
  ownerId: number,
): Promise<Array<{ id: number; full_name: string }>> {
  return db.all<{ id: number; full_name: string }>(
    `SELECT u.id, u.full_name
     FROM users u
     WHERE u.role = 'therapist'
       AND u.is_active = 1
       AND u.id <> ?
       AND NOT EXISTS (
         SELECT 1 FROM patient_shares s
         WHERE s.patient_id = ? AND s.therapist_id = u.id
       )
     ORDER BY u.full_name ASC, u.id ASC`,
    [ownerId, patientId],
  );
}

/** Definición de una fila de auditoría para usar dentro de `transaction`. */
export function auditStatement(input: {
  patientId: number;
  fromTherapistId: number | null;
  toTherapistId: number | null;
  action: 'share' | 'revoke' | 'transfer';
  actorId: number | null;
  handoverNotes?: string | null;
  createdAt: string;
}): { sql: string; params: Array<string | number | null> } {
  return {
    sql: `INSERT INTO patient_transfers
            (patient_id, from_therapist_id, to_therapist_id, action, actor_id, handover_notes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    params: [
      input.patientId,
      input.fromTherapistId,
      input.toTherapistId,
      input.action,
      input.actorId,
      input.handoverNotes ?? null,
      input.createdAt,
    ],
  };
}

export async function findTransferById(
  db: Database,
  id: number,
): Promise<PatientTransferRow | null> {
  return db.first<PatientTransferRow>(
    `SELECT id, patient_id, from_therapist_id, to_therapist_id, action, actor_id, handover_notes, created_at
     FROM patient_transfers WHERE id = ?`,
    [id],
  );
}
