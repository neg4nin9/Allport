import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { badRequest } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../../lib/patients';
import {
  DEFAULT_QUICK_NOTE_CATEGORY,
  findQuickNoteById,
  listQuickNotes,
} from '../../../lib/quick-notes';
import {
  idParam,
  integer,
  object,
  optional,
  paginationFields,
  parseBody,
  parseParams,
  parseQuery,
  search,
  string,
} from '../../../lib/validation';

const paramsSchema = object({ patientId: idParam() });

const categoryTagField = string({ trim: true, min: 1, max: 50 });

const createQuickNoteSchema = object({
  content: string({ trim: true, min: 1, max: 10_000 }),
  category_tag: optional(categoryTagField),
  // Si se envía, debe coincidir con el paciente de la ruta.
  patient_id: optional(integer({ min: 1 })),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  // 403 si existe pero está fuera de alcance; 404 si no existe.
  await requirePatientAccess(db, actor, patientId);

  const query = parseQuery(context.request, object({
    category_tag: optional(categoryTagField),
    search: search(),
    ...paginationFields(100, 50),
  }));

  const result = await listQuickNotes(db, clinicalScope(actor), {
    patientId,
    categoryTag: query.category_tag,
    search: query.search,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, actor, patientId);

  const body = await parseBody(context.request, createQuickNoteSchema);
  if (body.patient_id !== undefined && body.patient_id !== patientId) {
    throw badRequest('El patient_id del cuerpo debe coincidir con el de la ruta.');
  }

  const result = await db.run(
    `INSERT INTO quick_notes (patient_id, created_by_id, content, category_tag)
     VALUES (?, ?, ?, ?)`,
    [
      patientId,
      actor.id,
      body.content,
      body.category_tag ?? DEFAULT_QUICK_NOTE_CATEGORY,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const note = await findQuickNoteById(db, id);
  if (!note) throw new Error('La nota rápida recién creada no se pudo leer.');

  return context.created(note);
});
