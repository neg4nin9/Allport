import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest, notFound } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { requirePatientAccess } from '../../lib/patients';
import { findQuickNoteById } from '../../lib/quick-notes';
import {
  idParam,
  object,
  optional,
  parseBody,
  parseParams,
  string,
} from '../../lib/validation';

const paramsSchema = object({ id: idParam() });

const updateQuickNoteSchema = object({
  content: optional(string({ trim: true, min: 1, max: 10_000 })),
  category_tag: optional(string({ trim: true, min: 1, max: 50 })),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const note = await findQuickNoteById(db, id);
  if (!note) throw notFound('La nota rápida solicitada no existe.');

  // Distingue 403 (paciente fuera de alcance) de 404 (nota inexistente).
  await requirePatientAccess(db, actor, note.patient_id);

  return context.ok(note);
});

/** `PUT` y `PATCH` comparten semántica: actualización parcial. */
const updateQuickNote: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const note = await findQuickNoteById(db, id);
  if (!note) throw notFound('La nota rápida solicitada no existe.');

  await requirePatientAccess(db, actor, note.patient_id);

  const body = await parseBody(context.request, updateQuickNoteSchema);
  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }

  await db.run(
    `UPDATE quick_notes
     SET content = ?, category_tag = ?, updated_at = ?
     WHERE id = ?`,
    [
      body.content ?? note.content,
      body.category_tag ?? note.category_tag,
      new Date().toISOString(),
      id,
    ],
  );

  const updated = await findQuickNoteById(db, id);
  if (!updated) throw new Error('La nota rápida actualizada no se pudo leer.');

  return context.ok(updated);
});

export const onRequestPut = updateQuickNote;
export const onRequestPatch = updateQuickNote;

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const note = await findQuickNoteById(db, id);
  if (!note) throw notFound('La nota rápida solicitada no existe.');

  await requirePatientAccess(db, actor, note.patient_id);

  await db.run('DELETE FROM quick_notes WHERE id = ?', [id]);

  return context.deleted(id, 'Nota rápida eliminada correctamente');
});
