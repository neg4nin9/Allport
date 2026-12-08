import { withApi } from '../../../../lib/http';
import { getDatabase } from '../../../../lib/db';
import { badRequest, notFound } from '../../../../lib/errors';
import { requireAuth } from '../../../../lib/auth';
import { requirePatientAccess } from '../../../../lib/patients';
import {
  deletePatientGoal,
  getPatientGoal,
  THERAPEUTIC_GOAL_STATUSES,
  updatePatientGoal,
} from '../../../../lib/goals';
import {
  dateOnly,
  idParam,
  nullable,
  object,
  oneOf,
  optional,
  parseBody,
  parseParams,
  string,
} from '../../../../lib/validation';

const paramsSchema = object({
  id: idParam(),
  goalId: idParam(),
});

const updateGoalSchema = object({
  title: optional(string({ trim: true, min: 1, max: 255 })),
  description: nullable(optional(string({ trim: true, min: 1, max: 5000 }))),
  status: optional(oneOf(THERAPEUTIC_GOAL_STATUSES)),
  target_date: nullable(optional(dateOnly())),
});

export const onRequestPut: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const { id: patientId, goalId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, user, patientId);

  const existing = await getPatientGoal(db, patientId, goalId);
  if (!existing) {
    throw notFound('El objetivo terapéutico solicitado no existe.');
  }

  const body = await parseBody(context.request, updateGoalSchema);
  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }

  const updated = await updatePatientGoal(db, patientId, goalId, {
    title: body.title,
    description: body.description,
    status: body.status,
    target_date: body.target_date,
  });
  if (!updated) {
    throw notFound('El objetivo terapéutico solicitado no existe.');
  }

  return context.ok(updated);
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const { id: patientId, goalId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, user, patientId);

  const existing = await getPatientGoal(db, patientId, goalId);
  if (!existing) {
    throw notFound('El objetivo terapéutico solicitado no existe.');
  }

  await deletePatientGoal(db, patientId, goalId);

  return context.deleted(goalId, 'Objetivo terapéutico eliminado correctamente');
});
