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
import {
  changedFieldNames,
  recordActivityAudit,
  requestIpAddress,
  requestUserAgent,
} from '../../../../lib/activity-audit';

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
  const fields = changedFieldNames(
    existing as unknown as Record<string, unknown>,
    updated as unknown as Record<string, unknown>,
    ['title', 'description', 'status', 'target_date'],
  );
  await recordActivityAudit(db, {
    actorId: user.id,
    actorRole: user.role,
    entityType: 'goal',
    entityId: goalId,
    patientId: patientId,
    action: 'updated',
    summary: 'Objetivo terapéutico actualizado',
    metadata: { fields },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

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
  await recordActivityAudit(db, {
    actorId: user.id,
    actorRole: user.role,
    entityType: 'goal',
    entityId: goalId,
    patientId: patientId,
    action: 'deleted',
    summary: 'Objetivo terapéutico eliminado',
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.deleted(goalId, 'Objetivo terapéutico eliminado correctamente');
});
