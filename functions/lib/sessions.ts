/**
 * Sesiones clínicas (Fase 6).
 *
 * Concentra el acceso a la tabla `sessions` y la autorización de escritura del
 * contrato (`docs/api-contract.md`, secciones 2.2, 2.3 y 6):
 *
 *   - leer/crear: cualquier rol con alcance clínico sobre el paciente;
 *   - editar/eliminar: autor de la sesión, responsable actual del paciente o
 *     `admin`.
 *
 * El listado aplica la condición de acceso del paciente en SQL, de modo que
 * `total` ya viene filtrado y nunca se cuentan sesiones fuera de alcance.
 */

import type { Database } from './db';
import type { AuthUser } from './auth';
import type { ClinicalScope, PatientRow } from './patients';
import { patientAccessCondition } from './patients';

/** Forma pública de sesión (contrato, sección 6). */
export interface SessionRow {
  id: number;
  patient_id: number;
  therapist_id: number | null;
  session_date: string;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  general_notes: string | null;
  created_at: string;
  patient_first_name: string;
  patient_last_name: string;
  therapist_name: string | null;
}

export const SESSION_SELECT = `
  SELECT s.id, s.patient_id, s.therapist_id, s.session_date, s.subjective,
         s.objective, s.assessment, s.plan, s.general_notes, s.created_at,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         u.full_name AS therapist_name
  FROM sessions s
  JOIN patients p ON p.id = s.patient_id
  LEFT JOIN users u ON u.id = s.therapist_id
`;

export interface SessionFilters {
  patientId?: number;
  therapistId?: number;
  /** Instante UTC ya normalizado; comparación inclusiva. */
  fromDate?: string;
  /** Instante UTC ya normalizado; comparación inclusiva. */
  toDate?: string;
  limit: number;
  offset: number;
}

export interface SessionListResult {
  data: SessionRow[];
  total: number;
}

/** Listado filtrado por acceso al paciente, paciente, terapeuta y fechas. */
export async function listSessions(
  db: Database,
  scope: ClinicalScope,
  filters: SessionFilters,
): Promise<SessionListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const access = patientAccessCondition(scope);
  conditions.push(access.sql);
  params.push(...access.params);

  if (filters.patientId !== undefined) {
    conditions.push('s.patient_id = ?');
    params.push(filters.patientId);
  }
  if (filters.therapistId !== undefined) {
    conditions.push('s.therapist_id = ?');
    params.push(filters.therapistId);
  }
  if (filters.fromDate !== undefined) {
    conditions.push('s.session_date >= ?');
    params.push(filters.fromDate);
  }
  if (filters.toDate !== undefined) {
    conditions.push('s.session_date <= ?');
    params.push(filters.toDate);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM sessions s
     JOIN patients p ON p.id = s.patient_id
     ${where}`,
    params,
  );
  const rows = await db.all<SessionRow>(
    `${SESSION_SELECT}
     ${where}
     ORDER BY s.session_date DESC, s.id DESC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findSessionById(db: Database, id: number): Promise<SessionRow | null> {
  return db.first<SessionRow>(`${SESSION_SELECT} WHERE s.id = ?`, [id]);
}

/**
 * Autorización de edición/borrado: autor de la sesión, responsable actual del
 * paciente o `admin`. El acceso al paciente se comprueba antes, por separado.
 */
export function canManageSession(
  user: AuthUser,
  session: SessionRow,
  patient: PatientRow,
): boolean {
  if (user.role === 'admin') return true;
  if (session.therapist_id !== null && session.therapist_id === user.id) return true;
  return patient.therapist_id === user.id;
}
