import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { forbidden } from '../../lib/errors';
import {
  nullable,
  object,
  optional,
  parseBody,
  string,
} from '../../lib/validation';
import {
  createTemplate,
  listTemplates,
} from '../../lib/session-templates';

const MAX_FIELD_LENGTH = 20_000;

const createTemplateSchema = object({
  name: string({ min: 1, max: 200, trim: true }),
  subjective: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  objective: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  assessment: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  plan: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
  notes: nullable(optional(string({ min: 1, max: MAX_FIELD_LENGTH }))),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const db = getDatabase(context.env);
  const templates = await listTemplates(db, actor.id, actor.role === 'admin');
  return context.ok(templates);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  if (actor.role === 'assistant') {
    throw forbidden('Los asistentes no pueden crear plantillas de sesión.');
  }

  const body = await parseBody(context.request, createTemplateSchema);
  const db = getDatabase(context.env);

  const template = await createTemplate(db, {
    user_id: actor.id,
    name: body.name,
    subjective: body.subjective ?? null,
    objective: body.objective ?? null,
    assessment: body.assessment ?? null,
    plan: body.plan ?? null,
    notes: body.notes ?? null,
  });

  return context.created(template);
});
