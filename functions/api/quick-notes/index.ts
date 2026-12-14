import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../lib/patients';
import {
  DEFAULT_QUICK_NOTE_CATEGORY,
  findQuickNoteById,
  listQuickNotes,
} from '../../lib/quick-notes';
import {
  integer,
  object,
  optional,
  paginationFields,
  parseBody,
  parseQuery,
  search,
  string,
} from '../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../lib/activity-audit';

const categoryTagField = string({ trim: true, min: 1, max: 50 });

const createQuickNoteSchema = object({
  patient_id: integer({ min: 1 }),
  content: string({ trim: true, min: 1, max: 10_000 }),
  category_tag: optional(categoryTagField),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);

  const query = parseQuery(context.request, object({
    patient_id: integer({ min: 1, coerce: true }).optional(),
    category_tag: optional(categoryTagField),
    search: search(),
    ...paginationFields(100, 50),
  }));

  const db = getDatabase(context.env);

  // Un filtro por paciente fuera de alcance responde 403/404 en lugar de un
  // listado vacío, igual que las rutas anidadas.
  if (query.patient_id !== undefined) {
    await requirePatientAccess(db, actor, query.patient_id);
  }

  const result = await listQuickNotes(db, scope, {
    patientId: query.patient_id,
    categoryTag: query.category_tag,
    search: query.search,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  // 403 inmediato para asistentes sin tutor, antes de leer datos clínicos.
  clinicalScope(actor);

  const body = await parseBody(context.request, createQuickNoteSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, actor, body.patient_id);

  const result = await db.run(
    `INSERT INTO quick_notes (patient_id, created_by_id, content, category_tag)
     VALUES (?, ?, ?, ?)`,
    [
      body.patient_id,
      actor.id,
      body.content,
      body.category_tag ?? DEFAULT_QUICK_NOTE_CATEGORY,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const note = await findQuickNoteById(db, id);
  if (!note) throw new Error('La nota rápida recién creada no se pudo leer.');
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'quick_note',
    entityId: id,
    patientId: body.patient_id,
    action: 'created',
    summary: 'Nota rápida creada',
    metadata: { category_tag: body.category_tag ?? DEFAULT_QUICK_NOTE_CATEGORY },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.created(note);
});
