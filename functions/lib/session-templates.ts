/**
 * Plantillas de sesión SOAP (Fase 8).
 *
 * Las plantillas son privadas por usuario; el admin puede ver todas.
 */

import type { Database } from './db';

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

const TEMPLATE_SELECT = `
  SELECT t.id, t.user_id, u.full_name AS user_name,
         t.name, t.subjective, t.objective, t.assessment, t.plan, t.notes,
         t.created_at, t.updated_at
  FROM session_templates t
  JOIN users u ON u.id = t.user_id
`;

export async function listTemplates(
  db: Database,
  userId: number,
  isAdmin: boolean,
): Promise<SessionTemplate[]> {
  if (isAdmin) {
    return db.all<SessionTemplate>(
      `${TEMPLATE_SELECT} ORDER BY t.name ASC, t.id ASC`,
      [],
    );
  }
  return db.all<SessionTemplate>(
    `${TEMPLATE_SELECT} WHERE t.user_id = ? ORDER BY t.name ASC, t.id ASC`,
    [userId],
  );
}

export async function findTemplateById(
  db: Database,
  id: number,
): Promise<SessionTemplate | null> {
  return db.first<SessionTemplate>(`${TEMPLATE_SELECT} WHERE t.id = ?`, [id]);
}

export async function createTemplate(
  db: Database,
  input: {
    user_id: number;
    name: string;
    subjective?: string | null;
    objective?: string | null;
    assessment?: string | null;
    plan?: string | null;
    notes?: string | null;
  },
): Promise<SessionTemplate> {
  const now = new Date().toISOString();
  const result = await db.run(
    `INSERT INTO session_templates
       (user_id, name, subjective, objective, assessment, plan, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.user_id,
      input.name,
      input.subjective ?? null,
      input.objective ?? null,
      input.assessment ?? null,
      input.plan ?? null,
      input.notes ?? null,
      now,
      now,
    ],
  );
  const id = Number(result.meta.last_row_id);
  const created = await findTemplateById(db, id);
  if (!created) throw new Error('La plantilla recién creada no se pudo leer.');
  return created;
}

export async function updateTemplate(
  db: Database,
  id: number,
  input: {
    name?: string;
    subjective?: string | null;
    objective?: string | null;
    assessment?: string | null;
    plan?: string | null;
    notes?: string | null;
  },
): Promise<SessionTemplate | null> {
  const existing = await findTemplateById(db, id);
  if (!existing) return null;

  await db.run(
    `UPDATE session_templates
     SET name = ?, subjective = ?, objective = ?, assessment = ?, plan = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.name ?? existing.name,
      input.subjective === undefined ? existing.subjective : input.subjective,
      input.objective === undefined ? existing.objective : input.objective,
      input.assessment === undefined ? existing.assessment : input.assessment,
      input.plan === undefined ? existing.plan : input.plan,
      input.notes === undefined ? existing.notes : input.notes,
      new Date().toISOString(),
      id,
    ],
  );
  return findTemplateById(db, id);
}

export async function deleteTemplate(db: Database, id: number): Promise<boolean> {
  const result = await db.run('DELETE FROM session_templates WHERE id = ?', [id]);
  return Number(result.meta.changes ?? 0) > 0;
}
