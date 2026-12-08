/**
 * Objetivos terapéuticos de pacientes (Fase 6).
 *
 * Encapsula los tipos y operaciones CRUD sobre la tabla `therapeutic_goals`
 * en D1. La autorización por alcance clínico del paciente se aplica en los
 * endpoints mediante `requirePatientAccess`.
 */

import type { Database } from './db';

export const THERAPEUTIC_GOAL_STATUSES = ['pending', 'in_progress', 'achieved'] as const;
export type TherapeuticGoalStatus = (typeof THERAPEUTIC_GOAL_STATUSES)[number];

export interface TherapeuticGoal {
  id: number;
  patient_id: number;
  created_by_id: number | null;
  created_by_name?: string | null;
  title: string;
  description: string | null;
  status: TherapeuticGoalStatus;
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ListPatientGoalsFilters {
  status?: TherapeuticGoalStatus;
}

export interface CreatePatientGoalInput {
  patient_id: number;
  created_by_id: number | null;
  title: string;
  description?: string | null;
  status?: TherapeuticGoalStatus;
  target_date?: string | null;
}

export interface UpdatePatientGoalInput {
  title?: string;
  description?: string | null;
  status?: TherapeuticGoalStatus;
  target_date?: string | null;
}

const GOAL_SELECT = `
  SELECT g.id, g.patient_id, g.created_by_id,
         u.full_name AS created_by_name,
         g.title, g.description, g.status, g.target_date,
         g.created_at, g.updated_at
  FROM therapeutic_goals g
  LEFT JOIN users u ON u.id = g.created_by_id
`;

/** Lista los objetivos terapéuticos de un paciente, con filtro opcional por estado. */
export async function listPatientGoals(
  db: Database,
  patientId: number,
  filters: ListPatientGoalsFilters = {},
): Promise<TherapeuticGoal[]> {
  const conditions = ['g.patient_id = ?'];
  const params: Array<string | number> = [patientId];

  if (filters.status !== undefined) {
    conditions.push('g.status = ?');
    params.push(filters.status);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  return db.all<TherapeuticGoal>(
    `${GOAL_SELECT}
     ${where}
     ORDER BY g.created_at DESC, g.id DESC`,
    params,
  );
}

/** Obtiene un objetivo terapéutico verificando que pertenezca al paciente indicado. */
export async function getPatientGoal(
  db: Database,
  patientId: number,
  goalId: number,
): Promise<TherapeuticGoal | null> {
  return db.first<TherapeuticGoal>(
    `${GOAL_SELECT}
     WHERE g.id = ? AND g.patient_id = ?`,
    [goalId, patientId],
  );
}

/** Crea un objetivo terapéutico para un paciente y devuelve la fila creada. */
export async function createPatientGoal(
  db: Database,
  input: CreatePatientGoalInput,
): Promise<TherapeuticGoal> {
  const now = new Date().toISOString();
  const result = await db.run(
    `INSERT INTO therapeutic_goals
       (patient_id, created_by_id, title, description, status, target_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.patient_id,
      input.created_by_id,
      input.title,
      input.description ?? null,
      input.status ?? 'pending',
      input.target_date ?? null,
      now,
      now,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const created = await getPatientGoal(db, input.patient_id, id);
  if (!created) {
    throw new Error('El objetivo terapéutico recién creado no se pudo leer.');
  }
  return created;
}

/** Actualiza un objetivo terapéutico existente perteneciente al paciente. */
export async function updatePatientGoal(
  db: Database,
  patientId: number,
  goalId: number,
  input: UpdatePatientGoalInput,
): Promise<TherapeuticGoal | null> {
  const existing = await getPatientGoal(db, patientId, goalId);
  if (!existing) return null;

  const title = input.title ?? existing.title;
  const description = input.description === undefined ? existing.description : input.description;
  const status = input.status ?? existing.status;
  const targetDate = input.target_date === undefined ? existing.target_date : input.target_date;
  const updatedAt = new Date().toISOString();

  await db.run(
    `UPDATE therapeutic_goals
     SET title = ?, description = ?, status = ?, target_date = ?, updated_at = ?
     WHERE id = ? AND patient_id = ?`,
    [title, description, status, targetDate, updatedAt, goalId, patientId],
  );

  return getPatientGoal(db, patientId, goalId);
}

/** Elimina un objetivo terapéutico perteneciente al paciente. */
export async function deletePatientGoal(
  db: Database,
  patientId: number,
  goalId: number,
): Promise<boolean> {
  const result = await db.run(
    'DELETE FROM therapeutic_goals WHERE id = ? AND patient_id = ?',
    [goalId, patientId],
  );
  return Number(result.meta.changes ?? 0) > 0;
}
