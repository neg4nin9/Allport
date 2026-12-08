import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import {
  idParam,
  nullable,
  object,
  optional,
  parseBody,
  parseParams,
  string,
} from '../../lib/validation';
import {
  deleteTemplate,
  findTemplateById,
  updateTemplate,
} from '../../lib/session-templates';

const idSchema = object({ id: idParam() });
const MAX_FIELD_LENGTH = 20_000;

const updateTemplateSchema = object({
  name: optional(string({ min: 1, max: 200, trim: true })),
  subjective: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  objective: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  assessment: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  plan: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  notes: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
});

function assertCanManage(actorId: number, actorRole: string, templateUserId: number): void {
  if (actorRole !== 'admin' && actorId !== templateUserId) {
    throw forbidden('Solo el propietario de la plantilla o un administrador puede modificarla.');
  }
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const template = await findTemplateById(db, id);
  if (!template) throw notFound('La plantilla solicitada no existe.');

  if (actor.role !== 'admin' && template.user_id !== actor.id) {
    throw notFound('La plantilla solicitada no existe.');
  }

  return context.ok(template);
});

export const onRequestPut: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const template = await findTemplateById(db, id);
  if (!template) throw notFound('La plantilla solicitada no existe.');
  assertCanManage(actor.id, actor.role, template.user_id);

  const body = await parseBody(context.request, updateTemplateSchema);
  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }

  const updated = await updateTemplate(db, id, body);
  if (!updated) throw notFound('La plantilla solicitada no existe.');

  return context.ok(updated);
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const template = await findTemplateById(db, id);
  if (!template) throw notFound('La plantilla solicitada no existe.');
  assertCanManage(actor.id, actor.role, template.user_id);

  await deleteTemplate(db, id);
  return context.deleted(id, 'Plantilla eliminada correctamente');
});
