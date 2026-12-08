/**
 * Bitácora de auditoría por paciente (Fase 5).
 *
 * Centraliza:
 *   - la generación de `D1PreparedStatement[]` para `patient_audit_log` de modo
 *     que se ejecuten dentro de `env.DB.batch([...])` junto con la operación
 *     sobre `patients`;
 *   - el cálculo de diferencias campo a campo en ediciones (`PUT`);
 *   - el listado paginado con `LEFT JOIN users` para incluir el nombre y correo
 *     del autor sin perder filas si el usuario se elimina posteriormente.
 */

import type { Database } from './db';
import type { PatientRow } from './patients';

export const PATIENT_AUDIT_ACTIONS = ['created', 'updated', 'archived', 'restored', 'transfer'] as const;
export type PatientAuditAction = (typeof PATIENT_AUDIT_ACTIONS)[number];

export const AUDITED_PATIENT_FIELDS = [
  'first_name',
  'last_name',
  'dob',
  'phone',
  'email',
  'emergency_contact_name',
  'emergency_contact_phone',
  'medical_history',
] as const;
export type AuditedPatientField = (typeof AUDITED_PATIENT_FIELDS)[number];

export type PatientEditableSnapshot = Pick<PatientRow, AuditedPatientField>;

export interface PatientAuditEntryInput {
  patientId: number;
  userId: number | null;
  action: PatientAuditAction;
  field?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt?: string;
}

export interface PatientAuditLogRow {
  id: number;
  patient_id: number;
  user_id: number | null;
  user_name: string | null;
  user_email: string | null;
  action: PatientAuditAction;
  field: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface PatientAuditFilters {
  action?: PatientAuditAction;
  page?: number;
  limit?: number;
  offset?: number;
}

export interface PatientAuditListResult {
  items: PatientAuditLogRow[];
  total: number;
  page: number;
  limit: number;
  offset: number;
}

const INSERT_AUDIT_SQL = `
  INSERT INTO patient_audit_log
    (patient_id, user_id, action, field, old_value, new_value, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`;

function resolveD1(db: D1Database | Database): D1Database {
  return 'raw' in db ? db.raw : db;
}

/**
 * Compara el estado actual del paciente contra los valores nuevos del PUT y
 * genera una entrada `updated` por cada campo modificado.
 */
export function buildPatientDiffAuditEntries(
  existing: PatientRow,
  nextValues: PatientEditableSnapshot,
  userId: number | null,
  createdAt = new Date().toISOString(),
): PatientAuditEntryInput[] {
  const entries: PatientAuditEntryInput[] = [];

  for (const field of AUDITED_PATIENT_FIELDS) {
    const oldValue = existing[field];
    const newValue = nextValues[field];
    if (oldValue === newValue) continue;

    entries.push({
      patientId: existing.id,
      userId,
      action: 'updated',
      field,
      oldValue,
      newValue,
      createdAt,
    });
  }

  return entries;
}

/**
 * Genera sentencias preparadas `D1PreparedStatement[]` para insertar en
 * `patient_audit_log` dentro de `env.DB.batch([...])`.
 */
export function buildPatientAuditStatements(
  db: D1Database | Database,
  entries: readonly PatientAuditEntryInput[],
): D1PreparedStatement[] {
  if (entries.length === 0) return [];
  const d1 = resolveD1(db);
  const defaultCreatedAt = new Date().toISOString();

  return entries.map((entry) =>
    d1
      .prepare(INSERT_AUDIT_SQL)
      .bind(
        entry.patientId,
        entry.userId,
        entry.action,
        entry.field ?? null,
        entry.oldValue ?? null,
        entry.newValue ?? null,
        entry.createdAt ?? defaultCreatedAt,
      ),
  );
}

/**
 * Sentencia de auditoría `created` para ejecutarse inmediatamente después de
 * `INSERT INTO patients` dentro del mismo `env.DB.batch([...])`.
 */
export function buildPatientCreatedAuditStatement(
  db: D1Database | Database,
  userId: number | null,
  createdAt = new Date().toISOString(),
): D1PreparedStatement {
  return resolveD1(db)
    .prepare(
      `INSERT INTO patient_audit_log
         (patient_id, user_id, action, field, old_value, new_value, created_at)
       VALUES (last_insert_rowid(), ?, 'created', NULL, NULL, NULL, ?)`,
    )
    .bind(userId, createdAt);
}

/** Listado paginado del historial de cambios de un paciente. */
export async function listPatientAuditLog(
  db: Database,
  patientId: number,
  filters: PatientAuditFilters = {},
): Promise<PatientAuditListResult> {
  const limit = filters.limit ?? 20;
  const offset =
    filters.offset !== undefined
      ? Math.max(0, filters.offset)
      : (Math.max(1, filters.page ?? 1) - 1) * limit;
  const page = Math.floor(offset / limit) + 1;

  const conditions = ['l.patient_id = ?'];
  const params: Array<number | string> = [patientId];

  if (filters.action !== undefined) {
    conditions.push('l.action = ?');
    params.push(filters.action);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total FROM patient_audit_log l ${where}`,
    params,
  );

  const items = await db.all<PatientAuditLogRow>(
    `SELECT l.id, l.patient_id, l.user_id,
            u.full_name AS user_name,
            u.email AS user_email,
            l.action, l.field, l.old_value, l.new_value, l.created_at
     FROM patient_audit_log l
     LEFT JOIN users u ON u.id = l.user_id
     ${where}
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    items,
    total: Number(count?.total ?? 0),
    page,
    limit,
    offset,
  };
}
