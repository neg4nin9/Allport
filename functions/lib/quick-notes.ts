/**
 * Notas rápidas (Fase 8).
 *
 * Concentra el acceso a la tabla `quick_notes` y las reglas del contrato
 * (`docs/api-contract.md`, secciones 2.3 y 8):
 *
 *   - leer, crear, editar y borrar: cualquier rol con alcance clínico sobre el
 *     paciente vinculado;
 *   - un asistente sin tutor recibe 403 antes de cualquier lectura clínica;
 *   - el listado aplica la condición de acceso del paciente en SQL, de modo que
 *     `total` ya viene filtrado.
 *
 * La forma pública no incluye `created_by_id` ni otros metadatos internos.
 */

import type { Database } from './db';
import type { ClinicalScope } from './patients';
import { patientAccessCondition } from './patients';

export const DEFAULT_QUICK_NOTE_CATEGORY = 'general';

/** Forma pública de nota rápida (contrato, sección 8). */
export interface QuickNoteRow {
  id: number;
  patient_id: number;
  content: string;
  category_tag: string;
  created_at: string;
  updated_at: string;
}

export const QUICK_NOTE_SELECT = `
  SELECT q.id, q.patient_id, q.content, q.category_tag, q.created_at, q.updated_at
  FROM quick_notes q
  JOIN patients p ON p.id = q.patient_id
`;

export interface QuickNoteFilters {
  patientId?: number;
  categoryTag?: string;
  /** Texto libre: coincide con contenido o categoría. */
  search?: string;
  limit: number;
  offset: number;
}

export interface QuickNoteListResult {
  data: QuickNoteRow[];
  total: number;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** Listado filtrado por acceso al paciente, paciente, categoría y texto. */
export async function listQuickNotes(
  db: Database,
  scope: ClinicalScope,
  filters: QuickNoteFilters,
): Promise<QuickNoteListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const access = patientAccessCondition(scope);
  conditions.push(access.sql);
  params.push(...access.params);

  if (filters.patientId !== undefined) {
    conditions.push('q.patient_id = ?');
    params.push(filters.patientId);
  }
  if (filters.categoryTag !== undefined) {
    conditions.push('q.category_tag = ?');
    params.push(filters.categoryTag);
  }
  if (filters.search) {
    const pattern = `%${escapeLike(filters.search)}%`;
    conditions.push(`(q.content LIKE ? ESCAPE '\\' OR q.category_tag LIKE ? ESCAPE '\\')`);
    params.push(pattern, pattern);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM quick_notes q
     JOIN patients p ON p.id = q.patient_id
     ${where}`,
    params,
  );
  const rows = await db.all<QuickNoteRow>(
    `${QUICK_NOTE_SELECT}
     ${where}
     ORDER BY q.created_at DESC, q.id DESC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findQuickNoteById(
  db: Database,
  id: number,
): Promise<QuickNoteRow | null> {
  return db.first<QuickNoteRow>(`${QUICK_NOTE_SELECT} WHERE q.id = ?`, [id]);
}
